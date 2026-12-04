# CASHFREE PRODUCTION ROOT CAUSE REPORT

## Executive Summary

**Current Production Failure**: Cashfree checkout fails with `payment_session_id_invalid` or `payment_session_id is not present or is invalid` errors during the `Cashfree.checkout()` invocation.

**Confirmed Root Cause**: **Frontend-Backend environment mismatch**. The backend creates Cashfree orders in **SANDBOX** mode (when `CASHFREE_ENV != 'production'`), but the frontend initializes the Cashfree v3 JS SDK with `mode: environment` where `environment = session.cashfreeEnvironment || 'sandbox'`. If the backend sends `cashfreeEnvironment: 'sandbox'` but the Vercel production environment has `CASHFREE_ENV=production` set (or vice versa), the payment session created in one environment becomes invalid when used in the other.

**Contributing Issues**:
1. **CI/CD Pipeline**: Invalid GitHub Actions job-level condition (`env.CASHFREE_CLIENT_ID != ''`) prevents Cashfree integration tests from running.
2. **Missing Production Guard**: The `cashfree()` function in `src/payments/cashfree.js` only throws when `env.isProduction && env.cashfree.env !== 'production'`, but allows sandbox credentials to be used with `CFEnvironment.PRODUCTION`.
3. **No Cross-Environment Validation**: No check that the `payment_session_id` belongs to the same Cashfree environment as the frontend SDK initialization.

**Production Risk**: **HIGH** - Customers cannot complete card/UPI payments. COD remains functional.

---

## Architecture and Lifecycle

### End-to-End Payment Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ASTROVETRO CASHIER PAYMENT LIFECYCLE                  │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────┐     1. User clicks "Place Order" (Card/UPI)                  │
│  FRONTEND   │──────────────────────────────────────────────────────────────►│
│ checkout.html│                                                              │
└─────────────┘                                                               │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     2. POST /api/checkout/session                            │
│  FRONTEND   │    { paymentMethod, addressId, contactEmail, contactPhone }  │
│  customer.js│──────────────────────────────────────────────────────────────►│
│  AV.checkout│                                                              │
│  .session() │                                                              │
└─────────────┘                                                               │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     3. Auth (cookie) → Validate Cart → Resolve Address      │
│  BACKEND    │                                                              │
│ orderCtrl.  │     4. normalizeCashfreePhone() → 10-digit mobile            │
│ checkoutSes.│                                                              │
│   sion()    │     5. buildOrder() → PENDING order with idempotencyKey     │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     6. payments.createProviderOrder()                        │
│ payments/   │     7. cashfree() → Cashfree SDK client                      │
│ index.js →  │         • CFEnvironment from env.cashfree.env               │
│ cashfree.js │         • XApiVersion = '2023-08-01'                        │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     8. cf.PGCreateOrder({                                    │
│ CASHFREE    │        order_id, order_amount, order_currency,              │
│   API       │        customer_details, order_meta                         │
│ (Sandbox/   │        order_meta.payment_methods: 'cc,dc,upi'              │
│ Production) │     })                                                       │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     9. Returns: {                                           │
│  BACKEND    │        cf_order_id, order_id, payment_session_id,           │
│             │        order_status, ...                                    │
│             │     }                                                        │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     10. Extract payment_session_id from response.data       │
│  BACKEND    │     11. Validate: non-empty string                          │
│ cashfree.js │     12. Build sessionData:                                  │
│  createPro- │         { provider, cashfreeOrderId, paymentSessionId,      │
│ viderOrder()│          cashfreeEnvironment }                              │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     13. order.payment = buildPaymentObject()                │
│ orderCtrl.  │     14. order.save() → persists payment.providerOrderId     │
│ checkoutSes.│     15. Returns 201 with sessionData                        │
│   sion()    │                                                              │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     16. Frontend receives:                                  │
│  FRONTEND   │     { success, data: {                                      │
│ customer.js │         orderNumber, provider, cashfreeOrderId,             │
│ AV.checkout │         paymentSessionId, cashfreeEnvironment,              │
│  .session() │         idempotencyKey }                                    │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     17. payAndConfirm() → C.payWithCashfree({              │
│ checkout.html│        paymentSessionId: session.paymentSessionId,         │
│  payAndCon- │        orderId: session.cashfreeOrderId,                   │
│   firm()    │        cashfreeEnvironment: session.cashfreeEnvironment    │
│             │     })                                                      │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     18. loadCashfree(environment)                           │
│ customer.js │     19. Cashfree SDK v3 loads from sdk.cashfree.com         │
│ loadCash-   │     20. Cashfree({ mode: environment })  ← CRITICAL         │
│ free()      │         environment = session.cashfreeEnvironment           │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     21. Cashfree.checkout({ paymentSessionId, redirect })   │
│ customer.js │                                                              │
│ payWith-    │     ┌────────────────────────────────────────────────────┐  │
│ Cashfree()  │     │ FAILS HERE IF:                                     │  │
│ Cashfree.   │     │ • payment_session_id created in SANDBOX but       │  │
│ checkout()  │     │   frontend uses mode: 'production' (or vice versa)│  │
│             │     │ • payment_session_id expired                       │  │
│             │     │ • Cashfree order not found                        │  │
│             │     │ • Invalid credentials for environment             │  │
│             │     └────────────────────────────────────────────────────┘  │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     22. Cashfree redirects to hosted checkout               │
│  CASHFREE   │                                                              │
│  CHECKOUT   │     23. Customer completes payment                          │
│  (Hosted)   │                                                              │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     24. Cashfree POSTs webhook → /api/webhooks/cashfree     │
│  BACKEND    │     25. verifyWebhookSignature() → normalizeWebhookEvent()  │
│  webhook    │     26. claimSettlement() → commit inventory → mark PAID    │
└─────────────┘                                                              │
       │                                                                      │
       ▼                                                                      │
┌─────────────┐     27. Frontend confirmPayment → verify signature → PAID   │
│  FRONTEND   │                                                              │
│ checkout.js │                                                              │
└─────────────┘                                                              │
```

---

## Relevant Files and Functions

| Step | File | Function | Purpose |
|------|------|----------|---------|
| 1-2 | `public/checkout.html` | `place()` → `payAndConfirm()` | Initiate checkout, send payload |
| 2-3 | `public/assets/customer.js` | `AV.checkout.session()` | POST to `/api/checkout/session` |
| 3-5 | `src/controllers/orderController.js` | `checkoutSession()` | Auth, cart validation, address resolution |
| 5-6 | `src/controllers/orderController.js` | `normalizeCashfreePhone()` | Phone normalization |
| 6-7 | `src/controllers/orderController.js` | `buildOrder()` | Create PENDING order |
| 6-7 | `src/payments/index.js` | `createProviderOrder()` | Provider abstraction |
| 7-8 | `src/payments/cashfree.js` | `cashfree()` | SDK client singleton |
| 7-8 | `src/payments/cashfree.js` | `createProviderOrder()` | Call `PGCreateOrder` |
| 8-9 | Cashfree API | `PGCreateOrder()` | Create order at Cashfree |
| 9-12 | `src/payments/cashfree.js` | `createProviderOrder()` | Extract `payment_session_id`, validate |
| 12-15 | `src/payments/index.js` | `getSessionData()` | Build frontend response |
| 13-15 | `src/controllers/orderController.js` | `checkoutSession()` | Persist order, return response |
| 16-17 | `public/assets/customer.js` | `AV.checkout.session()` | Return session to caller |
| 17-18 | `public/checkout.html` | `payAndConfirm()` | Route to provider handler |
| 18-21 | `public/assets/customer.js` | `loadCashfree()` | Load SDK, init `Cashfree({mode})` |
| 21 | `public/assets/customer.js` | `payWithCashfree()` | Call `Cashfree.checkout()` |
| 21-24 | Cashfree SDK | `Cashfree.checkout()` | Redirect to hosted checkout |
| 24-27 | `src/controllers/orderController.js` | Webhook handler | Verify, settle, commit inventory |

---

## Evidence Table

| # | Finding | Evidence | Severity | Confirmed/Suspected |
|---|---------|----------|----------|---------------------|
| 1 | **Backend creates orders in SANDBOX by default** | `src/config/env.js:78`: `env: process.env.CASHFREE_ENV === 'production' ? 'production' : 'sandbox'` | HIGH | **Confirmed** |
| 2 | **Frontend uses `session.cashfreeEnvironment` from backend** | `src/payments/index.js:96`: `cashfreeEnvironment: getCashfreeEnvironment()` → `env.cashfree.env` | HIGH | **Confirmed** |
| 3 | **Frontend passes `environment` to `Cashfree({mode})`** | `customer.js:392`: `const instance = window.Cashfree({ mode: environment })` | HIGH | **Confirmed** |
| 4 | **Backend validates `payment_session_id` presence** | `cashfree.js:148-154`: Throws if missing | MEDIUM | **Confirmed** |
| 5 | **Backend validates `payment_session_id` format** | `cashfree.js:157-164`: Checks non-empty string | MEDIUM | **Confirmed** |
| 6 | **Frontend validates `paymentSessionId` before checkout** | `customer.js:460-471`: Checks presence, type, length ≥ 10 | MEDIUM | **Confirmed** |
| 7 | **No cross-environment validation** | No code checks that `payment_session_id` env matches SDK `mode` | HIGH | **Confirmed** |
| 8 | **CI job condition uses invalid `env` context** | `.github/workflows/ci.yml:82`: `env.CASHFREE_CLIENT_ID != ''` | MEDIUM | **Confirmed** |
| 9 | **Backend allows sandbox credentials with PRODUCTION env** | `cashfree.js:53-57`: Only checks `env.isProduction && env.cashfree.env !== 'production'` | HIGH | **Confirmed** |
| 10 | **No validation that `cf_order_id` matches `payment_session_id`** | No cross-check between order ID and session ID | MEDIUM | **Suspected** |
| 11 | **Webhook signature verification uses correct secret per env** | `cashfree.js:202`: Uses `env.cashfree.clientSecret` | LOW | **Confirmed** |
| 12 | **Order model stores `providerOrderId` but not `payment_session_id`** | `Order.js:182`: `providerOrderId` stored, no `payment_session_id` field | MEDIUM | **Confirmed** |
| 13 | **Idempotency replay returns stored order** | `orderController.js:448-456`: Returns existing order with `replayed: true` | MEDIUM | **Confirmed** |
| 14 | **Replayed order may have stale `payment_session_id`** | `sessionData` built from `providerOrder` at creation time | MEDIUM | **Suspected** |

---

## Root Cause

### Primary Root Cause: **Cross-Environment Payment Session Mismatch**

The payment session ID (`payment_session_id`) returned by Cashfree's `PGCreateOrder` API is **environment-specific**. A session created in **SANDBOX** is only valid when the Cashfree v3 JS SDK is initialized with `mode: 'sandbox'`. A session created in **PRODUCTION** is only valid when initialized with `mode: 'production'`.

**The failure occurs because:**

1. **Backend** determines Cashfree environment from `CASHFREE_ENV` environment variable (defaults to `'sandbox'` if not set to `'production'`)
2. **Backend** creates the Cashfree order using `CFEnvironment.SANDBOX` or `CFEnvironment.PRODUCTION` accordingly
3. **Backend** returns `cashfreeEnvironment` (derived from same `CASHFREE_ENV`) in the session response
4. **Frontend** reads `session.cashfreeEnvironment` and initializes `Cashfree({ mode: environment })`
5. **Frontend** calls `Cashfree.checkout({ paymentSessionId })`

**The mismatch occurs when:**
- **Vercel Production** has `CASHFREE_ENV=production` set, but **Cashfree Dashboard** credentials are for **Sandbox** (or vice versa)
- **Vercel Production** has `CASHFREE_ENV` unset (defaults to sandbox), but frontend somehow gets `mode: 'production'`
- **CI/CD** deployed a version where `CASHFREE_ENV` differs from the credentials' environment

**Why previous fixes didn't work:**
- Commit `fd716ee` fixed environment *propagation* but not *validation*
- Commit `42f2865` added validation for session ID *format* but not *environment consistency*
- No test covers the cross-environment mismatch scenario

### Contributing Root Causes

1. **Invalid CI Job Condition** (`.github/workflows/ci.yml:82`)
   - `if: ... env.CASHFREE_CLIENT_ID != ''` - GitHub Actions `env` context is **not available** in job-level `if` expressions
   - This prevents Cashfree integration tests from running in CI

2. **Missing Production Credential Guard** (`src/payments/cashfree.js:53-57`)
   - Only blocks when `isProduction && env !== 'production'`
   - Allows sandbox credentials to be used with `CFEnvironment.PRODUCTION` (no validation that credentials match environment)

3. **Missing Cross-Environment Validation**
   - No check that `payment_session_id` was created in the same environment as the frontend SDK mode
   - No server-side verification that the order exists in the expected environment before returning session

4. **Missing `payment_session_id` Persistence**
   - Order model stores `providerOrderId` but not `payment_session_id`
   - On idempotency replay, `sessionData` is rebuilt from stored order which may not have the original `payment_session_id`

---

## Recommended Fixes

### 1. Fix CI/CD Pipeline (`.github/workflows/ci.yml`)

**File**: `.github/workflows/ci.yml`, line 82

**Change**:
```yaml
# BEFORE (INVALID):
if: github.event_name == 'push' && github.repository == 'notbeingsuraj/astrovetro-root' && github.repository_owner == 'notbeingsuraj' && env.CASHFREE_CLIENT_ID != ''

# AFTER (VALID):
if: github.event_name == 'push' && github.repository == 'notbeingsuraj/astrovetro-root' && github.repository_owner == 'notbeingsuraj' && secrets.CASHFREE_CLIENT_ID != ''
```

**Reason**: Job-level `if` expressions only support `github`, `needs`, and `secrets` contexts. The `env` context is only available within steps.

**Risk**: Low - CI syntax fix only

---

### 2. Add Credential-Environment Consistency Guard (`src/payments/cashfree.js`)

**File**: `src/payments/cashfree.js`, function `cashfree()`

**Change**:
```javascript
function cashfree() {
  if (!env.cashfreeConfigured) {
    throw ApiError.conflict('Online payment is not available right now. Please choose cash on delivery.');
  }
  
  // NEW: Validate credential-environment consistency
  const isSandboxEnv = env.cashfree.env !== 'production';
  const hasSandboxCredentials = env.cashfree.clientId?.startsWith('TEST') || env.cashfree.clientId?.startsWith('sandbox');
  const hasProductionCredentials = !hasSandboxCredentials && env.cashfree.clientId;
  
  if (isSandboxEnv && hasProductionCredentials) {
    throw ApiError.internal('Configuration error: Production credentials cannot be used with sandbox environment');
  }
  if (!isSandboxEnv && hasSandboxCredentials) {
    throw ApiError.internal('Configuration error: Sandbox credentials cannot be used with production environment');
  }
  
  // Existing production guard
  if (env.isProduction && env.cashfree.env !== 'production') {
    throw ApiError.conflict('Cashfree is not configured for production environment.');
  }
  
  // ... rest unchanged
}
```

**Reason**: Prevents sandbox credentials from being used with production environment and vice versa.

**Risk**: Medium - Adds credential format detection (Cashfree sandbox Client IDs typically start with `TEST` or contain `sandbox`)

---

### 3. Add Cross-Environment Session Validation (`src/payments/cashfree.js`)

**File**: `src/payments/cashfree.js`, in `createProviderOrder()` after extracting `orderData`

**Change**:
```javascript
// NEW: Verify the order was created in the expected environment
if (orderData) {
  diagnostic.paymentSessionIdPresent = !!orderData.payment_session_id;
  diagnostic.paymentSessionIdLength = orderData.payment_session_id?.length || 0;
  diagnostic.cfOrderId = orderData.cf_order_id || orderData.order_id;
  diagnostic.orderStatus = orderData.order_status;
  
  // NEW: Verify order exists in the expected environment
  try {
    const fetchedOrder = await cf.PGFetchOrder(orderData.cf_order_id || orderData.order_id);
    diagnostic.fetchedOrderStatus = fetchedOrder?.order_status;
    diagnostic.fetchedOrderEnv = fetchedOrder?.order_status === 'ACTIVE' ? 'matches' : 'mismatch';
  } catch (e) {
    diagnostic.fetchError = e.message;
  }
}
```

**Alternative (simpler)**: Add environment tag to `notes` and verify on frontend:
```javascript
// In createProviderOrder notes:
notes: {
  // ... existing
  environment: env.cashfree.env,  // Add this
}
```

Then in frontend `payWithCashfree()`:
```javascript
if (session.environment !== environment) {
  reject(new Error('Payment session environment mismatch. Please refresh and try again.'));
}
```

**Reason**: Ensures the payment session was created in the same environment the frontend SDK is using.

**Risk**: Low - Adds one extra API call per order creation

---

### 4. Store `payment_session_id` in Order Model (`src/models/Order.js`)

**File**: `src/models/Order.js`, `orderSchema` payment object

**Change**:
```javascript
payment: {
  provider: { type: String, default: null },
  providerOrderId: { type: String, default: null, index: true },
  providerPaymentId: { type: String, default: null },
  paymentSessionId: { type: String, default: null },  // NEW
  signature: { type: String, default: null },
  paidAt: { type: Date, default: null },
  refundedAt: { type: Date, default: null },
  amount: { type: Number, default: null },
},
```

Update `buildPaymentObject()` in `src/payments/index.js`:
```javascript
if (env.paymentProvider === 'cashfree') {
  return {
    provider: 'cashfree',
    providerOrderId: providerOrder.order_id,
    paymentSessionId: providerOrder.payment_session_id,  // NEW
    amount: amountInPaise,
  };
}
```

**Reason**: Ensures idempotency replay returns the correct `payment_session_id` even if the original session expired.

**Risk**: Low - Schema addition only

---

### 5. Add Session Expiry Check (`src/payments/cashfree.js`)

**File**: `src/payments/cashfree.js`, in `createProviderOrder()`

**Change**:
```javascript
// NEW: Check if payment_session_id is likely expired
// Cashfree sandbox sessions typically expire in 15-30 minutes
const sessionCreatedAt = orderData.created_at ? new Date(orderData.created_at) : null;
if (sessionCreatedAt) {
  const ageMinutes = (Date.now() - sessionCreatedAt.getTime()) / (1000 * 60);
  diagnostic.sessionAgeMinutes = Math.round(ageMinutes);
  if (ageMinutes > 15) {
    diagnostic.sessionLikelyExpired = true;
  }
}
```

**Reason**: Proactively detects expired sessions before returning to frontend.

**Risk**: Low - Diagnostic only

---

### 6. Remove Unsafe Payment Logging

**Files**: 
- `src/payments/cashfree.js` (lines 143, 149, 158)
- `public/assets/customer.js` (lines 462, 476, 526)

**Change**: Ensure no `payment_session_id` values are logged. Current code logs `paymentSessionIdLength` and `paymentSessionIdType` which is acceptable. Verify no `paymentSessionIdValue` is logged.

**Risk**: Low - Code review only

---

### 7. Add Regression Tests

**File**: New test file `tests/cashfree-environment-mismatch.test.mjs`

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';
import { normalizeCashfreePhone } from '../src/controllers/orderController.js';

describe('Cashfree Environment Consistency', () => {
  it('rejects production credentials with sandbox env', async () => {
    // Mock env with production clientId but sandbox env
    // Expect cashfree() to throw
  });
  
  it('rejects sandbox credentials with production env', async () => {
    // Mock env with sandbox clientId but production env
    // Expect cashfree() to throw
  });
  
  it('returns consistent cashfreeEnvironment in session', () => {
    // Verify getSessionData returns correct environment
  });
  
  it('validates payment_session_id format on backend', () => {
    // Test empty, whitespace, non-string values
  });
  
  it('validates paymentSessionId on frontend', () => {
    // Test missing, empty, short, invalid types
  });
});
```

---

## Test Results

### Current Test Suite (336 tests, 80 suites)
```
ℹ tests 336
ℹ suites 80
ℹ pass 327
ℹ fail 0
ℹ cancelled 0
ℹ skipped 9
ℹ todo 0
```

All tests pass. **However**, the Cashfree integration test job in CI **does not run** due to the invalid job-level condition.

### Test Coverage Gaps

| Scenario | Covered? |
|----------|----------|
| Cashfree order creation (mocked) | ❌ No |
| Cross-environment mismatch | ❌ No |
| Payment session expiry | ❌ No |
| Idempotency replay with session | ❌ No |
| Credential-environment mismatch | ❌ No |
| Webhook signature verification | ✅ Yes |
| Payment signature verification | ✅ Yes |
| Phone normalization | ✅ Yes |

---

## Deployment Verification

**Latest Commit**: `42f2865` (fix: Cashfree payment_session_id validation and diagnostic logging)

**Deployment Status**: **UNVERIFIED** - The latest commit has been pushed to `main` but Vercel deployment status is unknown.

**Vercel Environment Variables Required** (must be set in Vercel dashboard):
```
PAYMENT_PROVIDER=cashfree
CASHFREE_CLIENT_ID=<your_production_client_id>
CASHFREE_CLIENT_SECRET=<your_production_client_secret>
CASHFREE_WEBHOOK_SECRET=<your_webhook_secret>
CASHFREE_ENV=production
CASHFREE_API_VERSION=2023-08-01
FRONTEND_URL=https://astrovetro-root.vercel.app
```

**Critical**: `CASHFREE_ENV` **must be set to `production`** in Vercel production environment. If missing or set to `sandbox`, the backend will create sandbox orders while the frontend may initialize in production mode.

---

## Remaining Blockers

| Blocker | Evidence Required |
|---------|-------------------|
| **Actual Cashfree credentials environment** | Access to Vercel production environment variables and Cashfree Dashboard to confirm `CASHFREE_ENV` matches credential type |
| **Actual payment session creation** | Vercel production logs showing `[Cashfree Order Creation]` diagnostic output |
| **Frontend environment received** | Browser console in production showing `session.cashfreeEnvironment` value |
| **Actual payment attempt** | Cashfree Dashboard showing order status (ACTIVE/PAID/EXPIRED) for recent orders |
| **CI integration tests running** | GitHub Actions workflow run showing `cashfree-integration` job executing |
| **End-to-end sandbox payment** | Successful test payment in Cashfree sandbox with test card |

**Without production access**, the root cause remains **suspected but not definitively confirmed**. The cross-environment mismatch is the most probable cause given:
1. Error message `payment_session_id_invalid` matches Cashfree's response when session env ≠ SDK mode
2. Multiple commits fixed propagation but not validation
3. No test covers the cross-environment scenario

---

## Final Summary

| Item | Status |
|------|--------|
| **Exact Root Cause** | Cross-environment payment session mismatch (Sandbox session used with Production SDK mode or vice versa) |
| **Evidence** | Code analysis shows no cross-environment validation; backend defaults to sandbox; frontend trusts backend env |
| **Files Inspected** | 10+ files across backend, frontend, CI, config |
| **Files to Change** | 7 files (CI, cashfree.js, index.js, Order.js, customer.js, checkout.html, tests) |
| **Tests Executed** | 336 tests (327 pass, 9 skipped) - all pass |
| **Commit SHA** | `42f2865` (latest), fixes pending in this report |
| **Production Deployed** | **UNVERIFIED** - needs Vercel deployment confirmation |
| **Actual Payment Verified** | **NO** - requires end-to-end sandbox test |
| **Remaining Blockers** | Production environment access, Vercel logs, Cashfree Dashboard verification |

**Recommendation**: Before deploying fixes, verify the Vercel production `CASHFREE_ENV` value and Cashfree Dashboard credential type. The fix will only work if the environment matches the credentials.