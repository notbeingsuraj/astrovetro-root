/* -------------------------------------------------------------------------
   Cashfree Phone Validation Regression Tests
   -------------------------------------------------------------------------
   Tests for the normalizeCashfreePhone function and checkout phone validation.
   These tests verify that valid Indian mobile numbers are accepted and
   invalid ones are rejected with clear error messages.
   ------------------------------------------------------------------------- */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import {
  startServer,
  api,
  login,
  dropDatabase,
  tcpUp,
} from './helpers/server.mjs';
import { normalizeCashfreePhone } from '../src/controllers/orderController.js';

/** Extract session cookie from response headers. */
function sessionCookie(res, name = 'av_token') {
  const all = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const hit = all.find((c) => c.startsWith(`${name}=`));
  return hit ? hit.split(';')[0] : null;
}

const PORT = 5501;
const TEST_DB = 'mongodb://127.0.0.1:27017/astrovetro_phone_test';
const CUSTOMER_EMAIL = 'phone-test-customer@astrovetro.test';
const CUSTOMER_PASSWORD = 'customer-pass-12345';

const mongoUp = await tcpUp('127.0.0.1', 27017);

describe('Cashfree Phone Validation — Unit Tests', () => {
  // Test the normalizeCashfreePhone function directly
  const testCases = [
    // Valid formats that should be accepted and normalized to 10 digits
    { input: '9053812086', expected: '9053812086', desc: 'Plain 10-digit number starting with 9' },
    { input: '8055123456', expected: '8055123456', desc: 'Plain 10-digit number starting with 8' },
    { input: '7055123456', expected: '7055123456', desc: 'Plain 10-digit number starting with 7' },
    { input: '6055123456', expected: '6055123456', desc: 'Plain 10-digit number starting with 6' },
    { input: '+919053812086', expected: '9053812086', desc: 'International format with +91' },
    { input: '+91 90538 12086', expected: '9053812086', desc: 'International format with spaces' },
    { input: '+91-90538-12086', expected: '9053812086', desc: 'International format with hyphens' },
    { input: '919053812086', expected: '9053812086', desc: '91 prefix without +' },
    { input: '09053812086', expected: '9053812086', desc: 'Domestic format with leading 0' },
    { input: '0 90538 12086', expected: '9053812086', desc: 'Domestic format with spaces' },

    // Invalid formats that should be rejected (return empty string)
    { input: '1234567890', expected: '', desc: 'Starts with 1 (not 6-9)' },
    { input: '2234567890', expected: '', desc: 'Starts with 2 (not 6-9)' },
    { input: '3234567890', expected: '', desc: 'Starts with 3 (not 6-9)' },
    { input: '4234567890', expected: '', desc: 'Starts with 4 (not 6-9)' },
    { input: '5234567890', expected: '', desc: 'Starts with 5 (not 6-9)' },
    { input: '12345', expected: '', desc: 'Too short (5 digits)' },
    { input: '123456789', expected: '', desc: 'Too short (9 digits)' },
    { input: '12345678901', expected: '', desc: 'Too long (11 digits, no valid prefix)' },
    { input: 'abcdefghij', expected: '', desc: 'Non-numeric characters' },
    { input: '+911234567890', expected: '', desc: '+91 prefix but starts with 1 after normalization' },
    { input: '', expected: '', desc: 'Empty string' },
    { input: ' ', expected: '', desc: 'Whitespace only' },
    { input: '905381208a', expected: '', desc: 'Contains letter' },
    { input: '90-538-12086', expected: '9053812086', desc: 'With hyphens (valid)' },
    { input: '90 538 12086', expected: '9053812086', desc: 'With spaces (valid)' },
    { input: '(905) 381-2086', expected: '9053812086', desc: 'With parentheses and hyphens (valid)' },
  ];

  for (const tc of testCases) {
    it(`normalizeCashfreePhone: ${tc.desc}`, () => {
      const result = normalizeCashfreePhone(tc.input);
      assert.strictEqual(result, tc.expected, `Failed for input "${tc.input}": expected "${tc.expected}", got "${result}"`);
    });
  }

  // Test undefined/null handling
  it('normalizeCashfreePhone: undefined returns empty string', () => {
    assert.strictEqual(normalizeCashfreePhone(undefined), '');
  });

  it('normalizeCashfreePhone: null returns empty string', () => {
    assert.strictEqual(normalizeCashfreePhone(null), '');
  });
});

describe('Cashfree Phone Validation — Integration Tests', { skip: mongoUp ? false : 'mongod is not reachable on 127.0.0.1:27017' }, () => {
  let server;
  let base;
  let customerCookie;
  let productId;

  const callCustomer = (path, opts = {}) => api(base, path, { cookie: customerCookie, ...opts });

  before(async () => {
    server = await startServer({ port: PORT, db: TEST_DB, quiet: true });
    base = `http://localhost:${PORT}`;

    // Create and login test customer
    await api(base, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Phone Test Customer', email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD }
    });
    const loginRes = await api(base, '/api/auth/login', {
      method: 'POST',
      body: { email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD }
    });
    customerCookie = sessionCookie(loginRes.res);
    assert.ok(customerCookie, 'Failed to get customer cookie');

    // Create a test product with stock
    const adminRes = await api(base, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Admin', email: 'phone-admin@test.com', password: 'adminpass123', role: 'admin' }
    });
    const adminCookie = sessionCookie(adminRes.res);
    const productRes = await api(base, '/api/products', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Phone Test Product',
        slug: 'phone-test-product',
        description: 'Test product for phone validation',
        price: 1000,
        compareAtPrice: 1200,
        category: 'Test',
        images: ['/assets/img/products/test.jpg'],
        stock: 10,
        isActive: true
      }
    });
    assert.strictEqual(productRes.status, 201);
    productId = productRes.json.data.product.id;

    // Add product to cart for customer
    await callCustomer('/api/cart/items', {
      method: 'POST',
      body: { productId, quantity: 1 }
    });
  });

  after(async () => {
    if (server) await server.close();
    await dropDatabase(TEST_DB);
  });

  // Helper to attempt checkout/session with a given phone
  async function attemptCheckoutSession(contactPhone, paymentMethod = 'card') {
    return callCustomer('/api/checkout/session', {
      method: 'POST',
      body: {
        paymentMethod,
        contactPhone,
        addressId: undefined // Will use account phone if no address
      }
    });
  }

  // Test cases for valid phone numbers (should succeed if Cashfree is configured)
  const validPhones = [
    { phone: '9053812086', desc: 'Plain 10-digit starting with 9' },
    { phone: '8055123456', desc: 'Plain 10-digit starting with 8' },
    { phone: '+919053812086', desc: 'International +91 format' },
    { phone: '919053812086', desc: '91 prefix without +' },
    { phone: '09053812086', desc: 'Leading zero format' },
    { phone: '+91 90538 12086', desc: 'With spaces' },
    { phone: '+91-90538-12086', desc: 'With hyphens' },
    { phone: '(905) 381-2086', desc: 'With parentheses' },
  ];

  // Test cases for invalid phone numbers (should return 400)
  const invalidPhones = [
    { phone: '1234567890', desc: 'Starts with 1' },
    { phone: '5234567890', desc: 'Starts with 5' },
    { phone: '12345', desc: 'Too short' },
    { phone: 'abcdefghij', desc: 'Non-numeric' },
    { phone: '', desc: 'Empty string' },
    { phone: '+911234567890', desc: '+91 but invalid after normalization' },
  ];

  for (const tc of validPhones) {
    it(`POST /api/checkout/session accepts valid phone: ${tc.desc}`, async () => {
      const res = await attemptCheckoutSession(tc.phone);
      // Should either succeed (201) or fail with payment provider error (400/409/503)
      // but NOT fail with "Enter a valid 10-digit Indian mobile number" (400 with that specific message)
      if (res.status === 400) {
        const message = res.json?.message || '';
        assert.ok(
          !message.includes('10-digit Indian mobile number'),
          `Valid phone "${tc.phone}" was rejected with: ${message}`
        );
      }
      // Acceptable statuses: 201 (success), 409 (payment not configured), 503 (provider error)
      // 400 is only acceptable if it's a different error (e.g., payment provider auth failure)
      assert.ok(
        [201, 400, 409, 503].includes(res.status),
        `Unexpected status ${res.status} for valid phone "${tc.phone}": ${JSON.stringify(res.json)}`
      );
    });
  }

  for (const tc of invalidPhones) {
    it(`POST /api/checkout/session rejects invalid phone: ${tc.desc}`, async () => {
      const res = await attemptCheckoutSession(tc.phone);
      // Should return 400 with the specific validation error message
      assert.strictEqual(res.status, 400, `Expected 400 for invalid phone "${tc.phone}", got ${res.status}: ${JSON.stringify(res.json)}`);
      const message = res.json?.message || '';
      assert.ok(
        message.includes('10-digit Indian mobile number'),
        `Expected validation error message for "${tc.phone}", got: ${message}`
      );
    });
  }

  // Test that COD checkout is unaffected by phone validation
  it('POST /api/checkout/cod works without phone validation', async () => {
    const res = await callCustomer('/api/checkout/cod', {
      method: 'POST',
      body: {
        paymentMethod: 'cod',
        address: {
          name: 'Test Customer',
          phone: '1234567890', // Invalid for Cashfree but should work for COD
          line1: '123 Test Street',
          city: 'Test City',
          state: 'Test State',
          pincode: '110001',
          country: 'India'
        }
      }
    });
    // COD should succeed (201) regardless of phone format
    assert.strictEqual(res.status, 201, `COD checkout failed: ${JSON.stringify(res.json)}`);
    assert.ok(res.json.data.order);
    assert.strictEqual(res.json.data.order.paymentMethod, 'cod');
  });

  // Test that explicit contactPhone takes priority over address phone
  it('Explicit contactPhone takes priority over address phone', async () => {
    // First create an address with an invalid phone
    const addrRes = await callCustomer('/api/me/addresses', {
      method: 'POST',
      body: {
        name: 'Test Address',
        phone: '1234567890', // Invalid for Cashfree
        line1: '123 Test Street',
        city: 'Test City',
        state: 'Test State',
        pincode: '110001',
        country: 'India',
        isDefault: true
      }
    });
    assert.strictEqual(addrRes.status, 201);
    const addressId = addrRes.json.data.address.id;

    // Now attempt checkout with a valid explicit contactPhone
    const res = await callCustomer('/api/checkout/session', {
      method: 'POST',
      body: {
        paymentMethod: 'card',
        contactPhone: '9053812086', // Valid - should take priority
        addressId
      }
    });
    // Should not fail with phone validation error
    if (res.status === 400) {
      const message = res.json?.message || '';
      assert.ok(
        !message.includes('10-digit Indian mobile number'),
        `Valid explicit contactPhone was rejected: ${message}`
      );
    }
  });

  // Test that address phone works as fallback when contactPhone not provided
  it('Address phone works as fallback when contactPhone not provided', async () => {
    // Create an address with a valid phone
    const addrRes = await callCustomer('/api/me/addresses', {
      method: 'POST',
      body: {
        name: 'Test Address Valid Phone',
        phone: '9053812086', // Valid for Cashfree
        line1: '123 Test Street',
        city: 'Test City',
        state: 'Test State',
        pincode: '110001',
        country: 'India',
        isDefault: true
      }
    });
    assert.strictEqual(addrRes.status, 201);
    const addressId = addrRes.json.data.address.id;

    // Attempt checkout without explicit contactPhone
    const res = await callCustomer('/api/checkout/session', {
      method: 'POST',
      body: {
        paymentMethod: 'card',
        addressId
        // No contactPhone provided - should use address phone
      }
    });
    // Should not fail with phone validation error
    if (res.status === 400) {
      const message = res.json?.message || '';
      assert.ok(
        !message.includes('10-digit Indian mobile number'),
        `Valid address phone fallback was rejected: ${message}`
      );
    }
  });

  // Test that account phone works as final fallback
  it('Account phone works as final fallback', async () => {
    // Update user's account phone to a valid number
    await callCustomer('/api/me', {
      method: 'PATCH',
      body: { phone: '9053812086' }
    });

    // Attempt checkout without contactPhone and without addressId
    const res = await callCustomer('/api/checkout/session', {
      method: 'POST',
      body: {
        paymentMethod: 'card'
        // No contactPhone, no addressId - should use account phone
      }
    });
    // Should not fail with phone validation error
    if (res.status === 400) {
      const message = res.json?.message || '';
      assert.ok(
        !message.includes('10-digit Indian mobile number'),
        `Valid account phone fallback was rejected: ${message}`
      );
    }
  });

  // Test missing phone across all sources produces proper 400
  it('Missing phone across all sources produces proper 400', async () => {
    // Ensure user has no phone
    await callCustomer('/api/me', {
      method: 'PATCH',
      body: { phone: '' }
    });

    // Attempt checkout without contactPhone, without addressId
    const res = await callCustomer('/api/checkout/session', {
      method: 'POST',
      body: {
        paymentMethod: 'card'
      }
    });
    // Should return 400 with validation error
    assert.strictEqual(res.status, 400);
    const message = res.json?.message || '';
    assert.ok(
      message.includes('10-digit Indian mobile number'),
      `Expected validation error for missing phone, got: ${message}`
    );
  });
});