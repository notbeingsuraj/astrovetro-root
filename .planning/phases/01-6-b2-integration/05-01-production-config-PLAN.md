# PLAN.md — Plan 05-01: Production Configuration Verification

## Plan Identity
- **Plan Number**: 05-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 5 (Production Verification & Final Report)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Inspect the code and document the required Vercel Production environment variables. Create a safe verification checklist for the user.

## Tasks

### Task 1: Document Required Vercel Production Environment Variables
- [ ] `STORAGE_ADAPTER=b2` (lowercase, exact)
- [ ] `B2_BUCKET_NAME` — exact bucket name (no whitespace)
- [ ] `B2_KEY_ID` — application key ID from Backblaze
- [ ] `B2_APPLICATION_KEY` — application key from Backblaze
- [ ] `B2_ENDPOINT` — format: `https://s3.{region}.backblazeb2.com` (e.g., `https://s3.us-west-004.backblazeb2.com`)
- [ ] `B2_REGION` — bucket region (e.g., `us-west-004`)
- [ ] `STORAGE_PUBLIC_URL` (optional) — if using custom domain/CDN
- [ ] `FRONTEND_URL` — production origins (comma-separated, no localhost)
- [ ] `DATABASE_URL` — MongoDB Atlas connection string
- [ ] `JWT_SECRET` — ≥32 characters
- [ ] `JWT_EXPIRES_IN` — e.g., `7d`
- [ ] `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`
- [ ] `CASHFREE_CLIENT_ID` / `CASHFREE_CLIENT_SECRET` / `CASHFREE_WEBHOOK_SECRET`
- [ ] `CASHFREE_ENV=production`
- [ ] `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`
- [ ] `TRUST_PROXY=1` (for Vercel)

### Task 2: Verify Code Reads These Variables Correctly
- [ ] Check `src/config/env.js` — all getters read correct env vars
- [ ] Check `src/utils/storage.js` — B2 adapter reads correct vars
- [ ] Check `src/config/env.js` — `storageAdapter` getter
- [ ] Check `server.js` — any hardcoded values
- [ ] Check `src/config/env.js` — `assertProductionSecrets()` validates all

### Task 3: Identify Common Configuration Errors
- [ ] Whitespace in bucket name (leading/trailing)
- [ ] Wrong region in endpoint vs B2_REGION
- [ ] Missing `STORAGE_ADAPTER=b2` (defaults to local)
- [ ] Missing `STORAGE_PUBLIC_URL` (falls back to `/assets/img`)
- [ ] `B2_ENDPOINT` not HTTPS
- [ ] Region mismatch between bucket and `B2_REGION`
- [ ] `STORAGE_ADAPTER` case sensitivity (must be lowercase `b2`)

### Task 4: Create Safe Verification Checklist
- [ ] Create checklist user can verify without exposing secrets
- [ ] Include: exact bucket name, region, endpoint, key ID (last 4 chars only)
- [ ] Include: bucket permissions (public/private, CORS if needed)
- [ ] Include: verify Production env scope (not preview/development)
- [ ] Include: `STORAGE_ADAPTER=b2` in lowercase

### Task 5: Document Required Bucket Configuration
- [ ] Bucket exists in Backblaze
- [ ] Bucket region matches `B2_REGION`
- [ ] Application key has correct permissions (read/write/delete/list)
- [ ] CORS configuration if serving images directly
- [ ] Bucket not public (uses application streaming)

### Task 6: Document Configuration Validation Logic
- [ ] Document `validateB2Config()` behavior
- [ ] Document startup validation in `setStorageAdapter('b2')`
- [ ] Document health check behavior
- [ ] Document error messages for common misconfigurations

### Task 7: Create Verification Checklist Document
- [ ] Create `PRODUCTION_VERIFICATION_CHECKLIST.md`
- [ ] User can verify without sharing secrets
- [ ] Clear pass/fail criteria for each item

## Files to Read
- `src/config/env.js` — all env getters, `assertProductionSecrets()`
- `src/utils/storage.js` — `validateB2Config()`, `getB2Client()`, `setStorageAdapter()`
- `server.js` — any hardcoded config
- `.env.example` — documented variables

## Files to Create
- `.planning/phases/01-6-b2-integration/PRODUCTION_VERIFICATION_CHECKLIST.md`

## Success Criteria
- [ ] All required Vercel env vars documented
- [ ] Code reads variables correctly verified
- [ ] Common config errors identified
- [ ] Safe verification checklist created
- [ ] Bucket configuration requirements documented
- [ ] Validation logic documented
- [ ] Checklist user can use without exposing secrets

## Dependencies
- Requires config validation (Plan 01-02)
- Requires B2 adapter review (Plan 02-01)