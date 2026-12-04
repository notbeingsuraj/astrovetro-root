/* -------------------------------------------------------------------------
   Razorpay
   -------------------------------------------------------------------------

   Card and UPI payment, without ever touching card data.

   What this project never does, by design:

     - No card number, expiry, CVV or cardholder name is accepted by any
       endpoint. There is no field to put one in.
     - No such value is written to the database, a log, or an order.
     - Card entry happens inside Razorpay's own secure iframe, loaded from
       Razorpay's origin. Astro Vetro's servers and pages never see it.

   What the server is trusted with is only: an amount it computed itself, an
   order id it created, and a signature it can verify. That is enough to know a
   payment genuinely happened without the browser being able to assert it.

   ── Signature verification ───────────────────────────────────────────────
   Two different checks, and both are required:

   1. CHECKOUT: the browser returns razorpay_order_id and razorpay_payment_id
      after Razorpay's dialog closes. The signature is
      HMAC_SHA256(order_id + "|" + payment_id, key_secret). Recomputing it here
      with our own secret proves the pair came from a payment against an order
      *we* created — a browser cannot forge it without the secret, and cannot
      reuse it for a different order.

   2. WEBHOOK: Razorpay POSTs server-to-server on state changes. The signature
      is HMAC_SHA256(raw_request_body, webhook_secret). This requires the raw
      bytes, which is why server.js mounts the webhook route with express.raw()
      ahead of express.json() — re-serialising the body would change the bytes
      and the signature would never match.

   The webhook is the authoritative signal. The checkout callback is a
   convenience for the customer waiting on the page; if it never arrives
   (closed tab, dropped connection) the webhook still settles the order.
   ------------------------------------------------------------------------- */

import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

let client = null;

/** Lazily constructed, and only when both credentials exist. */
function razorpay() {
  if (env.isProduction && env.paymentProvider === 'cashfree') {
    throw ApiError.conflict(
      'Razorpay is not the active payment provider in production. Cashfree is the configured provider.'
    );
  }
  
  if (!env.paymentLive) {
    throw ApiError.conflict(
      'Card and UPI payment are not available right now. Please choose cash on delivery.'
    );
  }
  if (!client) {
    client = new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret });
  }
  return client;
}

export const isPaymentConfigured = () => env.paymentLive;

/**
 * Create a provider-side order for an amount the SERVER decided.
 */
export async function createProviderOrder({ amountInPaise, receipt, notes = {} }) {
  return razorpay().orders.create({
    amount: amountInPaise,
    currency: 'INR',
    receipt,
    notes,
    payment_capture: 1,
  });
}

/** Verify the signature the browser returns after Razorpay's dialog. */
export function verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpay.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(razorpaySignature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Verify a webhook delivery. Requires the exact bytes Razorpay sent. */
export function verifyWebhookSignature(rawBody, signature) {
  if (!env.razorpay.webhookSecret || !signature) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpay.webhookSecret)
    .update(rawBody)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Ask the provider what actually happened to a payment. Used to settle an
 * order whose webhook has not arrived, rather than trusting the browser.
 * 
 * Accepts an object with providerOrderId and providerPaymentId.
 * For Razorpay, we only need the paymentId (providerPaymentId) to fetch the payment.
 * We verify that the payment belongs to the expected provider order.
 */
export async function fetchPayment({ providerOrderId, providerPaymentId }) {
  try {
    const payment = await razorpay().payments.fetch(providerPaymentId);
    if (!payment) return null;
    
    // Verify the payment belongs to the expected order
    if (payment.order_id !== providerOrderId) {
      console.warn('[Razorpay] Payment order_id mismatch', { expected: providerOrderId, actual: payment.order_id });
      return null;
    }
    return payment;
  } catch {
    return null;
  }
}

/**
 * Fetch order details from Razorpay to verify status, amount, etc.
 */
export async function fetchProviderOrder(providerOrderId) {
  try {
    return await razorpay().orders.fetch(providerOrderId);
  } catch {
    return null;
  }
}

/**
 * Decide whether a provider payment actually represents a successful payment.
 */
export function isPaymentSuccessful(payment, expectedAmountInPaise) {
  if (!payment) return false;
  if (payment.status !== 'captured' && payment.status !== 'authorized') return false;
  if (payment.currency !== 'INR') return false;
  if (typeof expectedAmountInPaise === 'number' && payment.amount !== expectedAmountInPaise) return false;
  return true;
}

export const toPaise = (rupees) => Math.round(Number(rupees) * 100);

export const publicKeyId = () => env.razorpay.keyId || null;