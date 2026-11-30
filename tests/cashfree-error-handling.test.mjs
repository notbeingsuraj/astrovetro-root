/* -------------------------------------------------------------------------
   Cashfree Error Handling Tests
   -------------------------------------------------------------------------
   Tests for the error handling in payWithCashfree function.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const customerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/public/assets/customer.js'), 'utf-8');

describe('Cashfree Error Handling', () => {
  it('handles Cashfree SDK structured errors with type and code', () => {
    assert.ok(
      customerJs.includes('err?.type') && customerJs.includes('err?.code'),
      'Should extract type and code from error'
    );
  });

  it('maps specific error codes to user-friendly messages', () => {
    const errorMappings = [
      { code: 'user_aborted', message: 'Payment was not completed' },
      { code: 'payment_failed', message: 'Payment was not completed' },
      { code: 'payment_timeout', message: 'Payment timed out' },
      { type: 'timeout_request_error', message: 'Payment timed out' },
      { code: 'invalid_request_error', message: 'Payment request was invalid' },
      { type: 'validation_error', message: 'Payment request was invalid' },
      { code: 'missing_data', message: 'Payment session expired' },
      { code: 'paymentSessionId is missing in options', message: 'Payment session expired' },
      { code: 'api_error', message: 'Payment service is temporarily unavailable' },
      { type: 'api_error', message: 'Payment service is temporarily unavailable' },
      { code: 'internal_server_error', message: 'Payment service error' },
      { type: 'internal_server_error', message: 'Payment service error' },
    ];

    for (const { code, type, message } of errorMappings) {
      assert.ok(
        customerJs.includes(message),
        `Should have user-friendly message for ${code || type}`
      );
    }
  });

  it('falls back to SDK message when available', () => {
    assert.ok(
      customerJs.includes('err?.message'),
      'Should fall back to SDK message'
    );
  });

  it('has fallback for completely unknown errors', () => {
    assert.ok(
      customerJs.includes('Payment could not be started. Please try again.'),
      'Should have fallback message'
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
    const errorHandlerStart = customerJs.indexOf('[Cashfree Checkout Error]');
    const errorHandlerSection = customerJs.substring(
      errorHandlerStart,
      errorHandlerStart + 300
    );
    assert.ok(
      !errorHandlerSection.includes('paymentSessionId'),
      'Should not log paymentSessionId in error handler'
    );
    assert.ok(
      !errorHandlerSection.includes('payment_session_id'),
      'Should not log payment_session_id in error handler'
    );
  });

  it('handles errors without type/code gracefully (CSP violations, network errors)', () => {
    // The diagnostic category should default to 'unknown_error' when type/code are missing
    assert.ok(
      customerJs.includes('unknown_error'),
      'Should handle errors without type/code gracefully'
    );
    assert.ok(
      customerJs.includes('err?.type || (err?.code ?'),
      'Should default category when type/code missing'
    );
  });

  it('validates paymentSessionId before checkout', () => {
    assert.ok(
      customerJs.includes('Payment session ID is missing or invalid'),
      'Should validate paymentSessionId before checkout'
    );
  });
});

describe('Cashfree Integration - Security', () => {
  const customerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/public/assets/customer.js'), 'utf-8');
  const cashfreeJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/payments/cashfree.js'), 'utf-8');
  const paymentsIndexJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/payments/index.js'), 'utf-8');
  const orderControllerJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/src/controllers/orderController.js'), 'utf-8');

  it('never exposes Cashfree client secrets in frontend', () => {
    assert.ok(
      !customerJs.includes('CASHFREE_CLIENT_SECRET') && !customerJs.includes('clientSecret'),
      'Frontend should not contain Cashfree client secret'
    );
  });

  it('verifies payment server-side, not via frontend callback', () => {
    assert.ok(
      orderControllerJs.includes('payments.verifyCheckoutSignature') || orderControllerJs.includes('payments.fetchPayment'),
      'Should verify payment server-side'
    );
  });

  it('uses Cashfree SDK v3 with correct environment', () => {
    assert.ok(
      customerJs.includes('window.Cashfree({ mode: environment })'),
      'Should initialize Cashfree v3 SDK with mode'
    );
    assert.ok(
      customerJs.includes('session.cashfreeEnvironment') || customerJs.includes('environment = session.cashfreeEnvironment'),
      'Should use environment from session'
    );
  });

  it('correctly extracts payment_session_id from Axios response', () => {
    assert.ok(
      cashfreeJs.includes('const orderData = response?.data'),
      'Should extract order data from Axios response'
    );
    assert.ok(
      cashfreeJs.includes('orderData.payment_session_id'),
      'Should validate payment_session_id exists'
    );
  });

  it('returns paymentSessionId in session response', () => {
    assert.ok(
      paymentsIndexJs.includes('paymentSessionId: providerOrder.payment_session_id'),
      'Backend should map payment_session_id to paymentSessionId'
    );
  });

  it('passes environment from backend to frontend', () => {
    assert.ok(
      paymentsIndexJs.includes('cashfreeEnvironment: getCashfreeEnvironment()'),
      'Backend should provide cashfreeEnvironment'
    );
    assert.ok(
      customerJs.includes('session.cashfreeEnvironment') && customerJs.includes('loadCashfree(environment)'),
      'Frontend should use environment from session'
    );
  });

  it('uses valid payment methods without unsupported wallet', () => {
    assert.ok(
      cashfreeJs.includes("payment_methods: 'cc,dc,upi'"),
      'Should use valid payment methods'
    );
    assert.ok(
      !cashfreeJs.includes('wallet'),
      'Should not include unsupported wallet payment method'
    );
  });

  it('payment verification is idempotent', () => {
    assert.ok(
      orderControllerJs.includes('idempotencyKey'),
      'Should use idempotency key for payment confirmation'
    );
  });
});