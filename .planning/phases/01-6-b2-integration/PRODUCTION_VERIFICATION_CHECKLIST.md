# PRODUCTION_VERIFICATION_CHECKLIST.md

## Astrovetro — Backblaze B2 Production Configuration Verification

**Instructions**: Verify each item below in your Vercel Production environment settings. **Do not share secret values** — only confirm they are set correctly.

---

### ✅ Storage Configuration (Backblaze B2)

| # | Variable | Expected Value | Verified |
|---|----------|----------------|----------|
| 1 | `STORAGE_ADAPTER` | `b2` (lowercase, exact) | ☐ |
| 2 | `B2_BUCKET_NAME` | Exact bucket name, **no leading/trailing spaces** | ☐ |
| 3 | `B2_KEY_ID` | Valid Application Key ID from Backblaze | ☐ |
| 4 | `B2_APPLICATION_KEY` | Valid Application Key from Backblaze | ☐ |
| 5 | `B2_ENDPOINT` | `https://s3.{region}.backblazeb2.com` (e.g., `https://s3.us-west-004.backblazeb2.com`) | ☐ |
| 6 | `B2_REGION` | One of: `us-west-004`, `us-east-005`, `eu-central-003` | ☐ |
| 7 | `STORAGE_PUBLIC_URL` | (Optional) Custom CDN domain, e.g., `https://cdn.astrovetro.com` | ☐ |

**Critical Checks:**
- [ ] `B2_BUCKET_NAME` has **no leading/trailing whitespace** (caused `NoSuchBucket` errors)
- [ ] `B2_ENDPOINT` region matches `B2_REGION` (e.g., both `us-west-004`)
- [ ] `B2_REGION` is exactly one of: `us-west-004`, `us-east-005`, `eu-central-003`
- [ ] `STORAGE_ADAPTER` is exactly `b2` (lowercase)

---

### ✅ Application Core

| # | Variable | Expected | Verified |
|---|----------|----------|----------|
| 8 | `FRONTEND_URL` | Production origin(s), comma-separated (e.g., `https://astrovetro.com,https://www.astrovetro.com`) | ☐ |
| 9 | `DATABASE_URL` | MongoDB Atlas connection string | ☐ |
| 10 | `JWT_SECRET` | ≥32 characters, random | ☐ |
| 11 | `JWT_EXPIRES_IN` | `7d` (or as needed) | ☐ |
| 12 | `TRUST_PROXY` | `1` (for Vercel) | ☐ |
| 13 | `NODE_ENV` | `production` | ☐ |
| 14 | `PORT` | (Vercel sets automatically) | ☐ |

---

### ✅ Payment Providers (At Least One Required)

#### Cashfree (Primary)
| # | Variable | Verified |
|---|----------|----------|
| 15 | `CASHFREE_CLIENT_ID` | ☐ |
| 16 | `CASHFREE_CLIENT_SECRET` | ☐ |
| 17 | `CASHFREE_WEBHOOK_SECRET` | ☐ |
| 18 | `CASHFREE_ENV` | `production` | ☐ |
| 19 | `CASHFREE_API_VERSION` | `2023-08-01` | ☐ |

#### Razorpay (Fallback/Alternative)
| # | Variable | Verified |
|---|----------|----------|
| 20 | `RAZORPAY_KEY_ID` | ☐ |
| 21 | `RAZORPAY_KEY_SECRET` | ☐ |
| 22 | `RAZORPAY_WEBHOOK_SECRET` | ☐ |

**Payment Provider Selection:**
- [ ] `PAYMENT_PROVIDER` set to `cashfree` or `razorpay` (or unset for auto-detect)

---

### ✅ Redis / Rate Limiting

| # | Variable | Verified |
|---|----------|----------|
| 23 | `UPSTASH_REDIS_REST_URL` | ☐ |
| 24 | `UPSTASH_REDIS_REST_TOKEN` | ☐ |
| 25 | `DISABLE_RATE_LIMIT` | `false` (or unset) | ☐ |

---

### ✅ Security Verification

| # | Check | Verified |
|---|-------|----------|
| 26 | No `localhost` or `127.0.0.1` in `FRONTEND_URL` | ☐ |
| 27 | `JWT_SECRET` ≥ 32 characters | ☐ |
| 28 | `JWT_SECRET` not in version control | ☐ |
| 29 | `B2_APPLICATION_KEY` not in version control | ☐ |
| 30 | `CASHFREE_CLIENT_SECRET` not in version control | ☐ |
| 31 | `RAZORPAY_KEY_SECRET` not in version control | ☐ |
| 32 | `UPSTASH_REDIS_REST_TOKEN` not in version control | ☐ |

---

### ✅ Backblaze B2 Bucket Configuration

| # | Setting | Verified |
|---|---------|----------|
| 33 | Bucket exists in Backblaze console | ☐ |
| 34 | Bucket region matches `B2_REGION` | ☐ |
| 35 | Application Key has: `read`, `write`, `delete`, `list` permissions | ☐ |
| 36 | Application Key ID matches `B2_KEY_ID` | ☐ |
| 37 | CORS configured if serving images directly (optional) | ☐ |
| 38 | Bucket is **private** (not public) — images served via app streaming | ☐ |

---

### ✅ Post-Deployment Verification

After deployment, verify these endpoints return healthy:

| # | Endpoint | Expected | Verified |
|---|----------|----------|----------|
| 39 | `GET /health` | `{ "status": "ok", "storage": { "provider": "b2", "configured": true, "available": true } }` | ☐ |
| 40 | `GET /assets/img/library/{valid-image}` | Image streams correctly (200) | ☐ |
| 41 | `GET /assets/img/library/missing.png` | 404 Not Found | ☐ |
| 42 | `POST /api/admin/images/upload` (admin) | 201 Created with image URLs | ☐ |
| 43 | `GET /api/admin/images/library` (admin) | Lists images with assigned flags | ☐ |

---

### ✅ Sign-off

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Developer | | | |
| DevOps/Reviewer | | | |

---

## Notes

- **Do not share secret values** in this checklist — only confirm they are set
- If any item fails, **do not deploy** until resolved
- Run `B2_INTEGRATION_TESTS=true npm test -- tests/storage-b2-integration.test.mjs` locally with credentials to verify real B2 connectivity
- Monitor Vercel function logs for `[storage]` messages after deployment

---

*Generated: 2026-11-29 | Phase 1.6 B2 Integration Verification*