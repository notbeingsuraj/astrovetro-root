/* -------------------------------------------------------------------------
   Cashfree Checkout Error Handling Tests
   -------------------------------------------------------------------------
   Tests for the error handling paths in payWithCashfree function.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const customerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/public/assets/customer.js'), 'utf-8');

describe('Cashfree Checkout Error Handling', () => {
  // Extract the payWithCashfree function for testing
  // We'll test the error handling logic by examining the source code

  it('has structured error handling for Cashfree checkout errors', () => {
    // Verify the catch handler extracts diagnostic info
    assert.ok(
      customerJs.includes('err?.type') && customerJs.includes('err?.code'),
      'Should extract type and code from error'
    );
  });

  it('has user-friendly error messages for common error codes', () => {
    const errorMessages = [
      'user_aborted',
      'payment_failed',
      'payment_timeout',
      'timeout_request_error',
      'invalid_request_error',
      'validation_error',
      'missing_data',
      'paymentSessionId is missing in options',
      'api_error',
      'internal_server_error',
    ];

    for (const code of errorMessages) {
      assert.ok(
        customerJs.includes(code),
        `Should handle error code: ${code}`
      );
    }
  });

  it('maps error codes to user-friendly messages', () => {
    // Verify specific mappings exist
    assert.ok(
      customerJs.includes('Payment was not completed'),
      'Should have user message for user_aborted/payment_failed'
    );
    assert.ok(
      customerJs.includes('Payment timed out'),
      'Should have user message for payment_timeout'
    );
    assert.ok(
      customerJs.includes('Payment request was invalid'),
      'Should have user message for validation_error'
    );
    assert.ok(
      customerJs.includes('Payment session expired'),
      'Should have user message for missing paymentSessionId'
    );
    assert.ok(
      customerJs.includes('Payment service is temporarily unavailable'),
      'Should have user message for api_error'
    );
    assert.ok(
      customerJs.includes('Payment service error'),
      'Should have user message for internal_server_error'
    );
  });

  it('logs diagnostic information without sensitive data', () => {
    assert.ok(
      customerJs.includes('console.error') && customerJs.includes('[Cashfree Checkout Error]'),
      'Should log diagnostic info to console'
    );
    assert.ok(
      customerJs.includes('category:') && customerJs.includes('code:') && customerJs.includes('type:'),
      'Should log error category, code, and type'
    );
    assert.ok(
      customerJs.includes('orderId:') && customerJs.includes('session.cashfreeOrderId'),
      'Should include orderId for correlation'
    );
    // Verify no sensitive data is logged - paymentSessionId should not appear in the error handler console.error call
    // Find the error handler console.error (the one with [Cashfree Checkout Error])
    const errorHandlerStart = customerJs.indexOf('[Cashfree Checkout Error]');
    const errorHandlerSection = customerJs.substring(
      errorHandlerStart,
      errorHandlerStart + 300
    );
    assert.ok(
      !errorHandlerSection.includes('paymentSessionId'),
      'Should not log paymentSessionId in error handler'
    );
    // Also verify the validation logging doesn't log the full paymentSessionId value
    const validationLogStart = customerJs.indexOf('Missing or invalid paymentSessionId');
    if (validationLogStart !== -1) {
      const validationSection = customerJs.substring(validationLogStart, validationLogStart + 300);
      // Should log length but not the actual value
      assert.ok(
        validationSection.includes('paymentSessionIdLength') || validationSection.includes('length'),
        'Validation should log length but not the actual paymentSessionId value'
      );
    }
  });

  it('has fallback for unknown errors', () => {
    assert.ok(
      customerJs.includes('Payment could not be started. Please try again.'),
      'Should have fallback message'
    );
  });

  it('uses err?.message as fallback', () => {
    assert.ok(
      customerJs.includes('err?.message'),
      'Should fall back to SDK message'
    );
  });
});

describe('Cashfree Checkout Flow - Integration Points', () => {
  const customerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/public/assets/customer.js'), 'utf-8');
  const orderControllerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/controllers/orderController.js'), 'utf-8');
  const paymentsIndexJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/payments/index.js'), 'utf-8');
  const cashfreeJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/payments/cashfree.js'), 'utf-8');

  it('backend returns paymentSessionId in session response', () => {
    assert.ok(
      paymentsIndexJs.includes('paymentSessionId: providerOrder.payment_session_id'),
      'Backend should map payment_session_id to paymentSessionId'
    );
  });

  it('frontend validates paymentSessionId before checkout', () => {
    assert.ok(
      customerJs.includes('Payment session ID is missing or invalid'),
      'Frontend should validate paymentSessionId'
    );
  });

  it('backend extracts order data from Axios response', () => {
    assert.ok(
      cashfreeJs.includes('const orderData = response?.data'),
      'Backend should extract order data from Axios response'
    );
    assert.ok(
      cashfreeJs.includes('orderData.payment_session_id'),
      'Backend should validate payment_session_id exists'
    );
  });

  it('SDK environment matches backend configuration', () => {
    assert.ok(
      paymentsIndexJs.includes('getCashfreeEnvironment') && paymentsIndexJs.includes('cashfreeEnvironment'),
      'Backend should provide cashfreeEnvironment'
    );
    assert.ok(
      customerJs.includes('session.cashfreeEnvironment') && customerJs.includes('loadCashfree(environment)'),
      'Frontend should use environment from session'
    );
  });

  it('payment methods do not include unsupported wallet', () => {
    assert.ok(
      cashfreeJs.includes("payment_methods: 'cc,dc,upi'"),
      'Should use valid payment methods without wallet'
    );
    assert.ok(
      !cashfreeJs.includes('wallet'),
      'Should not include unsupported wallet payment method'
    );
  });

  it('CSP headers allow required Cashfree domains', () => {
    const serverJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/server.js'), 'utf-8');
    assert.ok(
      serverJs.includes('https://sdk.cashfree.com') &&
      serverJs.includes('https://sandbox.cashfree.com') &&
      serverJs.includes('https://api.cashfree.com'),
      'CSP should allow Cashfree SDK and API domains'
    );
  });

  it('CSP allows Cashfree checkout frames', () => {
    const serverJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/server.js'), 'utf-8');
    assert.ok(
      serverJs.includes('frameSrc') &&
      (serverJs.includes('https://checkout.razorpay.com') || serverJs.includes('https://sandbox.cashfree.com') || serverJs.includes('https://api.cashfree.com')),
      'CSP should allow payment frames'
    );
  });

  it('backend validates required payment_session_id', () => {
    assert.ok(
      cashfreeJs.includes('Cashfree did not return a payment_session_id'),
      'Backend should throw error if payment_session_id is missing'
    );
  });

  it('order creation fails fast if Cashfree order creation fails', () => {
    assert.ok(
      orderControllerJs.includes('const providerOrder = await payments.createProviderOrder'),
      'Order creation waits for provider order'
    );
    assert.ok(
      orderControllerJs.includes('order.payment = payments.buildPaymentObject(providerOrder'),
      'Order payment object built from provider order'
    );
  });
});