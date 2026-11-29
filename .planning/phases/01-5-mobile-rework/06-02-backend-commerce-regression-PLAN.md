# PLAN.md — Plan 06-02: Backend & Commerce Regression

## Plan Identity
- **Plan Number**: 06-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 6 (Functional Audit & Regression)
- **Status**: 🟡 Planned
- **Autonomous**: true
- [ ] **Created**: 2026-11-29

## Objective
Although the primary focus is mobile, verify that frontend changes do not break existing backend behavior. Test database, authentication, payments, inventory, storage, rate limiting. Preserve security controls. Never introduce fail-open behavior merely to make tests pass.

## Tasks

### Database
- [ ] Connection status: `/health` endpoint reports DB reachable
- [ ] Account persistence: register → sign out → sign in → account data intact
- [ ] Product retrieval: `/api/products` returns all products with correct fields
- [ ] Cart persistence: add to cart → sign out → sign in → cart preserved
- [ ] Wishlist persistence: save product → sign out → sign in → wishlist preserved
- [ ] Order persistence: place order → view order history → order present with correct data

### Authentication
- [ ] Registration: valid data → 201, user created, session cookie set
- [ ] Login: valid credentials → 200, session cookie set, user returned
- [ ] Invalid credentials: 401, clear error message, no session
- [ ] Token refresh: automatic on API calls, transparent to user
- [ ] Unauthorized access: protected routes return 401, redirect to sign in
- [ ] Session expiration: expired cookie → 401 on next request, handled gracefully

### Payments
- [ ] Cashfree provider selection: available when `paymentsLive` true
- [ ] Razorpay provider selection: available when configured and `paymentsLive` true
- [ ] Order creation: `POST /api/checkout/session` returns provider order details
- [ ] Signature verification: webhook validates signature, rejects tampered
- [ ] Webhook route isolation: Cashfree webhook only accepts Cashfree signatures
- [ ] Duplicate webhook delivery: idempotent, doesn't double-fulfill
- [ ] Payment failure: order marked `PAYMENT_FAILED`, stock released, bag intact
- [ ] Retry behavior: same idempotency key, same order, not new order
- [ ] Inventory commitment: stock reserved on order create, released on failure/cancel

**Test Environment**: Use sandbox/test credentials only. Never initiate real customer payments.

### Inventory
- [ ] Quantity updates: `PATCH /api/cart/items/:id` updates quantity, validates stock
- [ ] Concurrent order attempts: guarded `$inc` prevents oversell
- [ ] Out-of-stock behavior: cart shows unavailable, checkout blocked
- [ ] Cancellation: `POST /api/orders/:id/cancel` releases stock, creates StockMovement
- [ ] Refund-related inventory: refund triggers stock restoration (if implemented)

### Storage
- [ ] Provider selection: local/S3/B2 via env config
- [ ] Upload: `POST /api/upload` returns public URLs
- [ ] Retrieval: images served via adapter (local filesystem, B2, S3)
- [ ] Deletion: `DELETE /api/images/:id` removes object and derivatives
- [ ] Missing image behavior: fallback art shown, no broken image icons

**B2 Status**: Document as blocker if credentials unavailable. Do not claim verified without actual upload/retrieval evidence.

### Rate Limiting
- [ ] Redis configuration: `REDIS_URL` connected, health check passes
- [ ] Rate-limit headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`
- [ ] HTTP 429 behavior: returns 429 with `Retry-After` when limit exceeded
- [ ] Failure behavior when Redis unavailable: fail-closed (block requests) in production, allow in development
- [ ] No fail-open behavior introduced

### Security Controls
- [ ] CSP headers: present, Razorpay allowances only
- [ ] CORS: credentialed, explicit origins only
- [ ] Trust proxy: configured for Vercel
- [ ] Helmet: XSS protection, frame options, content type nosniff
- [ ] Auth cookies: httpOnly, secure, sameSite
- [ ] CSRF: double-submit cookie (if implemented)
- [ ] Audit logging: admin actions logged (if implemented)

### API Contract Verification
- [ ] All endpoints return envelope: `{ success, message, data, meta }`
- [ ] Error responses: `{ success: false, error: { code, message, details } }`
- [ ] Pagination: `meta: { page, totalPages, hasMore, total }`
- [ ] No breaking changes to existing API contracts

## Test Methodology
1. Run existing test suite (`npm test`) — verify no new failures
2. Manual API testing via UI for critical paths
3. Check `/health` endpoint for all subsystem status
4. Verify MongoDB connection (if available) or static mode behavior

## Files to Read
- `server.js` (health endpoint, middleware stack)
- `src/config/env.js` (configuration)
- `src/db/connect.js` (MongoDB connection)
- `src/api/staticApi.js`, `src/api/commerceApi.js` (API modes)
- `src/routes/auth.js`, `src/routes/cart.js`, `src/routes/orders.js`, `src/routes/wishlist.js`, `src/routes/checkout.js`, `src/routes/addresses.js`
- `src/controllers/authController.js`, `src/controllers/cartController.js`, `src/controllers/orderController.js`, `src/controllers/wishlistController.js`, `src/controllers/addressController.js`
- `src/services/inventoryService.js` (guarded $inc)
- `src/services/auditService.js` (audit logging)
- `src/utils/storage.js` (storage adapters)
- `src/middleware/rateLimitStore.js` (rate limiting)
- `src/middleware/auth.js` (auth middleware)
- `src/payments/cashfree.js`, `src/payments/razorpay.js` (payment providers)
- `tests/` (existing test suite)

## Success Criteria
- [ ] All existing tests pass (except pre-existing 4 Razorpay webhook failures)
- [ ] No new test failures introduced by frontend changes
- [ ] Database operations work (or correctly skipped in static mode)
- [ ] Auth flows work end-to-end
- [ ] Payment flows work in sandbox (COD always, Card when live)
- [ ] Inventory guarded $inc prevents oversell
- [ ] Storage adapter works (local for dev)
- [ ] Rate limiting returns 429 correctly
- [ ] Security headers present
- [ ] No fail-open behavior
- [ ] API contracts unchanged

## Dependencies
- Requires Functional Audit (Plan 06-01) complete
- MongoDB may be unavailable (tests skipped — document)
- B2 credentials unavailable (document as blocker)
- Sandbox payment credentials required for payment tests