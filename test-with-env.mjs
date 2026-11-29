// Test wrapper that sets required environment variables before running tests
process.env.RAZORPAY_KEY_ID = 'test_key';
process.env.RAZORPAY_KEY_SECRET = 'test_key_secret_12345';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_12345';
process.env.NODE_ENV = 'test';

// Import and run the test file
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Run the test file
import './tests/razorpay-webhook-security.test.mjs';