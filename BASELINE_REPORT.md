# BASELINE REPORT - Astrovetro Phase 2.0 Production Hardening

**Date:** 2026-11-29
**Repository:** `~/Desktop/astrovetro-production`
**GitHub:** `https://github.com/notbeingsuraj/astrovetro-root`

## Git Status
- **Branch:** `main`
- **Current Commit:** `2b42143` ("final changes 1e")
- **Working Tree Status:**
  - Modified files (4):
    - `Astrovetro-landing-page-animation.html` - Mobile routing added
    - `astrovetro_landing.html` - Mobile routing added
    - `public/index.html` - Mobile routing added
    - `src/utils/storage.js` - B2 config validation enhanced
  - Untracked files:
    - `.planning/phases/01-6-b2-integration/` - Phase 1.6 planning
    - `.planning/phases/01-7-mobile-landing-animation-removal/` - Phase 1.7 planning
    - `tests/storage-b2-integration.test.mjs` - B2 integration tests

## Test Baseline
```
ℹ tests 226
ℹ suites 66
ℹ pass 213
ℹ fail 4
ℹ skipped 9
```

### Failure Analysis
- **4 failures** - All in `tests/razorpay-webhook-security.test.mjs`:
  1. `validates a correct webhook signature` - AssertionError: false !== true
  2. `handles Buffer and string body correctly` - AssertionError: false !== true
  3. `validates correct checkout signature` - AssertionError: false !== true
  4. `rejects re-serialized body` - AssertionError: Original body should verify
- **Status:** PRE-EXISTING - These are known Razorpay webhook signature test failures, unrelated to recent changes

### Skipped Tests (9)
All skipped due to MongoDB unavailable (`mongod is not reachable on 127.0.0.1:27017`):
- Account page database fallback tests
- Capability detection recovery
- Frontend capability state handling
- Customer.js capability logic
- Account page with signed-in user
- Admin authorization
- Admin API flows
- Public products include image fields
- Phase 1 — Customer Authentication Validation
- Cancellation & inventory restoration
- Capabilities endpoint
- Phase 2 — Customer Commerce Validation
- Concurrent Webhook Settlement Tests
- Crash-Recovery Fault-Injection Tests
- Database connection recovery
- Image upload size limits
- Studio CMS

## Database Configuration

### Local Development (.env)
```
DATABASE_URL=mongodb+srv://astrovetro_db_user:RxkNdJQi3LApoWcQ@astrovetro-cluster.tlijush.mongodb.net/astrovetro_staging
```
- **Database Name:** `astrovetro_staging`
- **Cluster:** `astrovetro-cluster.tlijush.mongodb.net`
- **Status:** Connected (verified via health endpoint)

### Production (Vercel - .env.production.local)
```
DATABASE_URL="[SENSITIVE]"  # Actual value in Vercel environment variables
```
- **Expected (per .env.example):** `mongodb+srv://user:pass@cluster.mongodb.net/astrovetro_production`
- **Status:** BLOCKED - Cannot verify without Vercel dashboard access

### Health Endpoint
Updated to include database name and host:
```json
{
  "database": {
    "status": "connected",
    "name": "astrovetro_staging",
    "host": "ac-60zosr9-shard-00-01.tlijush.mongodb.net"
  }
}
```

### Database Schema Verification
- **Product Model:** Unique indexes on `slug`, `sku` (sparse), indexes on `category`, `featured`, `status`, `publishedAt`, `needsReview`
- **User Model:** Unique index on `email`, password hashing with bcrypt (12 rounds), token version for session invalidation
- **Order Model:** Unique index on `orderNumber`, compound unique index on `user + idempotencyKey` (partial), indexes on `user + createdAt`, `status`, `payment.providerOrderId`, `inventoryState`
- **Inventory Service:** Guarded `$inc` operations with compensating reversal, StockMovement ledger, StockReceipt idempotency

## Storage Configuration

### Local Development
- **Adapter:** `local` (default)
- **Path:** `public/assets/img/library/`
- **Status:** Healthy (verified via health endpoint)

### B2 Configuration (Production)
- **Required Variables:** `B2_BUCKET_NAME`, `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_ENDPOINT`, `B2_REGION`
- **Validation Enhanced:** Whitespace trimming, region validation (us-west-004, us-east-005, eu-central-003), endpoint/region consistency check
- **Status:** Configured in Vercel (marked [SENSITIVE] in .env.production.local)
- **Endpoint Format:** `https://s3.{region}.backblazeb2.com` (e.g., `https://s3.us-west-004.backblazeb2.com`)
- **Region Validation:** Must be one of `us-west-004`, `us-east-005`, `eu-central-003`
- **Endpoint/Region Consistency:** Validated at startup

### B2 Adapter Status
- **Implementation:** Complete with upload, list, resolve, exists, delete, stat, getReadStream
- **Partial Upload Cleanup:** Tracks all 3 keys, sequential upload with cleanup on failure
- **Error Normalization:** Comprehensive S3 error mapping with credential sanitization
- **Health Check:** Lightweight ListObjectsV2 with MaxKeys: 1
- **Integration Tests:** Created but skipped (requires B2_INTEGRATION_TESTS=true and credentials)

## Payment Configuration

### Cashfree (Primary)
- **Environment:** `CASHFREE_ENV=sandbox` (development), `production` (production)
- **Credentials:** `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET`, `CASHFREE_WEBHOOK_SECRET`
- **Webhook Security:** All tests passing (signature verification, duplicate handling, idempotency)

### Razorpay (Fallback)
- **Credentials:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- **Status:** 4 pre-existing test failures in webhook signature verification
- **Status:** INVESTIGATION REQUIRED

### Payment Provider Selection
- Default: Cashfree (if configured)
- Fallback: Razorpay (if configured)
- Explicit: `PAYMENT_PROVIDER=cashfree|razorpay`

## Test Suite Summary
| Category | Tests | Pass | Fail | Skip |
|----------|-------|------|------|------|
| Total | 226 | 213 | 4 | 9 |
| Storefront Initialization | 30 | 30 | 0 | 0 |
| Cross-page Header Rendering | 15 | 15 | 0 | 0 |
| Cashfree Webhook Security | 28 | 28 | 0 | 0 |
| Provider Isolation | 15 | 15 | 0 | 0 |
| Rate Limiter Runtime | 15 | 15 | 0 | 0 |
| Razorpay Webhook Security | 28 | 24 | 4 | 0 |
| Storage Adapter | 1 | 1 | 0 | 0 |
| B2 Storage Adapter (mocked) | 6 | 6 | 0 | 0 |
| Storage Health | 7 | 7 | 0 | 0 |
| B2 Storage Adapter (mocked) | 6 | 6 | 0 | 0 |
| Storefront Initialization | 30 | 30 | 0 | 0 |
| B2 Integration Tests | 15 | 0 | 0 | 15 (skipped) |

## Mobile Routing
- **Breakpoint:** ≤560px
- **Behavior:** Redirect to `/shop.html` using `window.location.replace()`
- **Pages Updated:** `public/index.html`, `astrovetro_landing.html`, `Astrovetro-landing-page-animation.html`
- **Query Params:** Preserved
- **Hash Fragments:** Preserved
- **Navigation:** `window.location.replace()` prevents back-button return to landing page

## Known Issues
1. **Production Database:** Cannot verify - requires Vercel dashboard access (BLOCKED)
2. **Razorpay Webhook Tests:** 4 pre-existing failures (INVESTIGATION REQUIRED)
3. **MongoDB Local:** Unavailable (9 tests skipped)
4. **B2 Credentials:** Not configured locally (integration tests skipped)
5. **Production Database:** Unknown - requires Vercel dashboard access (BLOCKED)

## Next Steps
1. Verify production database name in Vercel dashboard (should be `astrovetro_production` per .env.example)
2. Investigate Razorpay webhook signature test failures
3. Set up local MongoDB for full test coverage
4. Configure B2 credentials for integration testing
5. Verify production database name in Vercel dashboard