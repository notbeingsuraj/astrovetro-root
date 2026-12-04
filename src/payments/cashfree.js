/* -------------------------------------------------------------------------
   Cashfree Payments
   -------------------------------------------------------------------------

   Card, UPI, Netbanking and Wallet payments via Cashfree.

   What this project never does, by design:

     - No card number, expiry, CVV or cardholder name is accepted by any
       endpoint. There is no field to put one in.
     - No such value is written to the database, a log, or an order.
     - Card entry happens inside Cashfree's own secure checkout, loaded from
       Cashfree's origin. Astro Vetro's servers and pages never see it.

   What the server is trusted with is only: an amount it computed itself, an
   order id it created, and a signature it can verify. That is enough to know a
   payment genuinely happened without the browser being able to assert it.

   ── Signature verification ───────────────────────────────────────────────
   Two different checks, and both are required:

   1. CHECKOUT: the browser returns order_id, payment_id and signature
      after Cashfree's checkout completes. The signature is verified using
      the client secret and the response data.

   2. WEBHOOK: Cashfree POSTs server-to-server on state changes. The signature
      is HMAC_SHA256(raw_request_body + timestamp, client_secret). This requires
      the raw bytes and the timestamp header, which is why the webhook route is
      mounted with express.raw() ahead of express.json() — re-serialising the
      body would change the bytes and the signature would never match.

   The webhook is the authoritative signal. The checkout callback is a
   convenience for the customer waiting on the page; if it never arrives
   (closed tab, dropped connection) the webhook still settles the order.
   ------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import { Cashfree, CFEnvironment } from 'cashfree-pg';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

let client = null;

/** Lazily constructed, and only when credentials exist. */
function cashfree() {
  if (!env.cashfreeConfigured) {
    throw ApiError.conflict(
      'Online payment is not available right now. Please choose cash on delivery.'
    );
  }
  
  if (env.isProduction && env.cashfree.env !== 'production') {
    throw ApiError.conflict(
      'Cashfree is not configured for production environment.'
    );
  }
  
  if (!client) {
    const environment = env.cashfree.env === 'production' 
      ? CFEnvironment.PRODUCTION 
      : CFEnvironment.SANDBOX;
    client = new Cashfree(
      environment,
      env.cashfree.clientId,
      env.cashfree.clientSecret
    );
    client.XApiVersion = env.cashfree.apiVersion || '2023-08-01';
  }
  return client;
}

export const isPaymentConfigured = () => env.cashfreeConfigured;

/**
 * Create a provider-side order for an amount the SERVER decided.
 */
export async function createProviderOrder({ amountInPaise, receipt, notes = {}, customerDetails }) {
  const cf = cashfree();
  const orderAmount = amountInPaise / 100;

  const customerName = notes.customerName || notes.name || 'Customer';
  const customerPhone = customerDetails?.customer_phone || notes.phone || '';
  if (!customerPhone) {
    throw ApiError.badRequest('Customer phone number is required for Cashfree payment. Please provide a valid phone number.');
  }

  const response = await cf.PGCreateOrder({
    order_id: receipt,
    order_amount: orderAmount,
    order_currency: 'INR',
    order_note: notes.orderNote || 'Astro Vetro order',
    customer_details: customerDetails || {
      customer_id: notes.userId || 'guest',
      customer_name: customerName,
      customer_email: notes.email || '',
      customer_phone: customerPhone,
    },
    order_meta: {
      return_url: notes.returnUrl || `${env.frontendUrl}/orders/${receipt}?payment=done`,
      notify_url: notes.notifyUrl || `${env.frontendUrl}/api/webhooks/cashfree`,
      payment_methods: 'cc,dc,upi',
    },
  });

  const orderData = response?.data;
  
  if (!orderData) {
    throw ApiError.internal('Cashfree returned an empty response');
  }
  if (!orderData.payment_session_id) {
    throw ApiError.internal('Cashfree did not return a payment_session_id');
  }
  
  if (typeof orderData.payment_session_id !== 'string' || !orderData.payment_session_id.trim()) {
    throw ApiError.internal('Cashfree returned an invalid payment_session_id');
  }
  
  return orderData;
}

/**
 * Verify the signature the browser returns after Cashfree's checkout.
 * Cashfree returns order_id, payment_id and signature in the response.
 */
export function verifyCheckoutSignature({ orderId, paymentId, signature, paymentStatus }) {
  if (!orderId || !paymentId || !signature) return false;
  if (paymentStatus !== 'SUCCESS') return false;

  const expected = crypto
    .createHmac('sha256', env.cashfree.clientSecret)
    .update(`${orderId}${paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Verify a webhook delivery. Requires the exact bytes Cashfree sent.
 * Cashfree webhook signature: HMAC_SHA256(timestamp + raw_body, client_secret) in base64
 */
export function verifyWebhookSignature(rawBody, signature, timestamp) {
  if (!env.cashfree.clientSecret || !signature || !timestamp) return false;

  const expected = crypto
    .createHmac('sha256', env.cashfree.clientSecret)
    .update(`${timestamp}${rawBody.toString('utf8')}`)
    .digest('base64');

  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Ask the provider what actually happened to a payment. Used to settle an
 * order whose webhook has not arrived, rather than trusting the browser.
 * 
 * Accepts an object with providerOrderId and providerPaymentId.
 * Uses PGOrderFetchPayments to get all payments for the order, then finds
 * the specific payment by payment_id.
 */
export async function fetchPayment({ providerOrderId, providerPaymentId }) {
  try {
    const cf = cashfree();
    const response = await cf.PGOrderFetchPayments(providerOrderId);
    
    // Cashfree SDK returns Axios response; actual payment list is in response.data
    const paymentsList = response?.data;
    if (!paymentsList || !Array.isArray(paymentsList)) return null;
    
    const payment = paymentsList.find(p => p.cf_payment_id === providerPaymentId || p.payment_id === providerPaymentId);
    return payment || null;
  } catch {
    return null;
  }
}

/**
 * Fetch order details from Cashfree to verify status, amount, etc.
 */
export async function fetchProviderOrder(providerOrderId) {
  try {
    const cf = cashfree();
    return await cf.PGFetchOrder(providerOrderId);
  } catch {
    return null;
  }
}

/**
 * Decide whether a provider payment actually represents a successful payment.
 */
export function isPaymentSuccessful(payment, expectedAmountInPaise) {
  if (!payment) return false;
  if (payment.payment_status !== 'SUCCESS') return false;
  if (payment.payment_currency !== 'INR') return false;
  if (typeof expectedAmountInPaise === 'number') {
    const paymentAmountInPaise = Math.round(Number(payment.payment_amount) * 100);
    if (paymentAmountInPaise !== expectedAmountInPaise) return false;
  }
  return true;
}

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);

export const publicClientId = () => env.cashfree.clientId || null;

export const getEnvironment = () => env.cashfree.env;

export const cashfreeConfigured = () => env.cashfreeConfigured;