---
phase: 09-indefinite-loading-elimination-performance-engineering
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - server.js
  - src/middleware/rateLimitStore.js
  - src/middleware/healthEndpoints.js
  - public/assets/api.js
  - public/assets/store.js
  - public/assets/admin.js
  - src/db/connect.js
  - src/db/seed.js
  - tests/unit/apiClient.test.mjs
  - tests/unit/authCaching.test.mjs
  - tests/unit/adminInit.test.mjs
  - tests/integration/serverStartup.test.mjs
  - tests/integration/healthEndpoints.test.mjs
  - tests/e2e/adminInit.spec.ts
  - package.json
autonomous: true
requirements:
  - NFR-02.1
  - NFR-02.3
  - NFR-02.4
  - NFR-04.1
  - NFR-05.2
  - NFR-05.3
  - SV-006
  - SV-007
  - SV-008
user_setup:
  - Node.js test runner
  - Playwright for E2E tests
must_haves:
  truths:
    - "Static pages load <100ms without waiting for MongoDB or Redis"
    - "API routes that need DB return 503 if DB not ready (not hang)"
    - "Redis initialization is async - never blocks static page delivery"
    - "API client has split timeouts: 3s connect + 7s response body"
    - "Admin init has 15s deadline with 5 distinct error states"
    - "Only 401 clears session; transient failures allow retry"
    - "Three health endpoints: /health/live, /health/ready, /api/status"
    - "seedIfEmpty() removed from startup - explicit npm run seed at deploy"
  artifacts:
    - path: "src/middleware/healthEndpoints.js"
      provides: "Three health endpoints: /health/live (200), /health/ready (503 if deps down), /api/status (unchanged)"
      min_lines: 80
    - path: "public/assets/api.js"
      provides: "Split timeouts (connect/response), single parse, distinct error codes"
      min_lines: 120
    - path: "public/assets/store.js"
      provides: "AV.me() only caches 401; transient errors clear mePromise for retry"
      min_lines: 80
    - path: "public/assets/admin.js"
      provides: "15s deadline, 5 error states, retry re-runs init"
      min_lines: 100
    - path: "server.js"
      provides: "Static pages immediate; async Redis init; DB connection background"
      min_lines: 30
    - path: "src/middleware/rateLimitStore.js"
      provides: "Async Redis init, per-request fail-closed for protected routes"
      min_lines: 100
    - path: "tests/unit/apiClient.test.mjs"
      provides: "Unit tests for split timeouts, single parse, error codes"
      min_lines: 150
    - path: "tests/unit/authCaching.test.mjs"
      provides: "Tests: 401 caches, 403/5xx/timeout/network clear promise"
      min_lines: 100
    - path: "tests/unit/adminInit.test.mjs"
      provides: "Tests: 15s deadline, 5 error states, retry works"
      min_lines: 120
    - path: "tests/integration/serverStartup.test.mjs"
      provides: "Tests: static pages load without DB/Redis, API returns 503 when DB not ready"
      min_lines: 150
    - path: "tests/integration/healthEndpoints.test.mjs"
      provides: "Tests: /health/live 200, /health/ready 503 when deps down, /api/status works"
      min_lines: 100
    - path: "tests/e2e/adminInit.spec.ts"
      provides: "Playwright test: admin init loads with timeout, error states render"
      min_lines: 100
output:
After completion, create `.planning/phases/09-indefinite-loading-elimination-performance-engineering/09-SUMMARY.md`
---

# Phase 9: Indefinite Loading Elimination + Performance Engineering

## Phase Objective
Eliminate indefinite loading throughout the website. Make storefront pages load significantly faster. Remove unnecessary database and Redis dependencies from initial page delivery. Fix backend initialization and request lifecycle problems. Preserve all existing functionality.

## Decisions from Context (09-CONTEXT.md)
All implementation decisions are locked in CONTEXT.md. Key decisions:

| ID | Decision |
|----|----------|
| D-01 | Static pages served immediately (<100ms); API routes await DB, return 503 if not ready |
| D-02 | Static catalogue mode never waits for database |
| D-03 | apiPlan.ready only awaited by database-dependent routes |
| D-04 | Redis init async/non-blocking at startup |
| D-05 | Fail-closed per-request for protected routes only |
| D-06 | Static pages, /api/status, health endpoints never blocked by Redis |
| D-07 | Split timeouts: 3s connect + 7s response body, single AbortController |
| D-08 | Parse response body exactly once |
| D-09 | Distinct error codes: TIMEOUT_CONNECT, TIMEOUT_RESPONSE, NETWORK, ERROR, UNAUTHORIZED |
| D-10 | Configurable per-request via opts.connectTimeout, opts.responseTimeout |
| D-11 | Admin 15s deadline with AbortController |
| D-12 | 5 error states: unreachable, db-connecting, db-not-configured, auth-failed, server-error |
| D-13 | Retry re-runs full init() |
| D-14 | Only 401 clears session and caches |
| D-15 | 403/5xx/timeout/network clear mePromise for retry |
| D-16 | AV.refreshMe() preserved |
| D-17 | Three endpoints: /health/live (200), /health/ready (503 if deps down), /api/status |
| D-18 | /health/live for liveness, /health/ready for readiness |
| D-19 | seedIfEmpty() removed from startup |
| D-20 | Explicit npm run seed at deploy time |
| D-21 | No automatic seeding on cold starts |

## Wave 1: Backend Initialization & Health Endpoints (Sequential)

### Plan 01: Server Startup Refactor + Health Endpoints
**Objective**: Make Express serve static pages immediately without waiting for MongoDB or Redis. Add three health endpoints.

**Tasks**:
1. **Create `src/middleware/healthEndpoints.js`** with three endpoints:
   - `/health/live` → returns 200 immediately, no dependencies checked
   - `/health/ready` → checks `mongoose.connection.readyState === 1` and Redis ping; returns 503 if either not ready
   - `/api/status` → keep current behavior (independent of DB init, returns provider/database state)
   
2. **Refactor `server.js` startup sequence**:
   - Move `initializeRateLimiters()` to async/non-blocking (fire-and-forget at top level)
   - Remove `await` from `apiPlan.ready` for static routes
   - Register `/health/live`, `/health/ready`, `/api/status` BEFORE any database-dependent middleware
   - Database-dependent routes use middleware that checks `ensureConnected()` and returns 503 if not ready
   - Static catalogue mode (no DATABASE_URL) continues to work without any DB connection
   
3. **Update `src/middleware/rateLimitStore.js`**:
   - Make `initializeRateLimiters()` async - start Redis connection in background, don't await
   - Store Redis client/promise in module scope
   - Rate limiter middleware checks Redis availability per-request; returns 503 with `RATE_LIMITER_UNAVAILABLE` if Redis down
   - Static pages and health endpoints bypass rate limiter entirely
   
4. **Remove `seedIfEmpty()` from startup path**:
   - Remove `await seedIfEmpty({ quiet: true })` from `apiPlan.ready` in server.js
   - Add `npm run seed` script to package.json for explicit deploy-time seeding
   - Keep `seedIfEmpty()` exported for manual/cli use

**Files Modified**: server.js, src/middleware/rateLimitStore.js, src/middleware/healthEndpoints.js, src/db/seed.js, package.json

---

### Plan 02: API Client Timeout Architecture + Single Parse Fix
**Objective**: Split timeouts into connect (3s) and response body (7s). Parse response exactly once. Distinct error codes.

**Tasks**:
1. **Refactor `public/assets/api.js` `request()` function**:
   - Create two AbortControllers or use single with two timeouts
   - Connect timeout (default 3000ms): aborts fetch if connection not established
   - Response timeout (default 7000ms): aborts json() parsing if body takes too long
   - Use same AbortSignal for both fetch and json() to ensure single parse
   - Add `opts.connectTimeout` and `opts.responseTimeout` (defaults 3000/7000)
   - Distinct error codes: `TIMEOUT_CONNECT`, `TIMEOUT_RESPONSE`, `NETWORK`, `ERROR`, `UNAUTHORIZED`
   - Proper cleanup in finally blocks
   
2. **Update `AV.capabilities()`** to use new timeout options appropriately

**Files Modified**: public/assets/api.js

---

### Plan 03: Auth Failure Caching Fix (AV.me)
**Objective**: Only genuine 401 clears session and caches. Transient failures (403, 5xx, timeout, network) clear mePromise for retry.

**Tasks**:
1. **Refactor `public/assets/store.js` `AV.me()`**:
   - Catch errors from `AV.api.get('/api/auth/me')`
   - Check error code/status: if 401 → clear session, cache null, emit auth event
   - If 403, 5xx, TIMEOUT, NETWORK → clear `mePromise` (set to null), re-throw or return null WITHOUT caching
   - Preserve `AV.refreshMe()` which sets `mePromise = null` and calls `AV.me()`
   - Ensure `AV.emit('auth', { user, reason })` fires correctly for each case
   
2. **Update error handling in `public/assets/api.js`** to expose error codes properly for store.js to distinguish

**Files Modified**: public/assets/store.js, public/assets/api.js

---

### Plan 04: Admin Initialization Deadline + Error States
**Objective**: Add 15s overall deadline with 5 distinct error states. Retry re-runs full init.

**Tasks**:
1. **Refactor `public/assets/admin.js` `init()` function**:
   - Wrap entire init in Promise.race with 15s timeout (AbortController)
   - Add timeout error handling that shows "Initialization timeout" state
   - Define 5 error states with distinct UI:
     - Backend unreachable (network error from capabilities)
     - Database connecting (caps.configured=true, caps.database=false)
     - Database not configured (caps.configured=false)
     - Authentication failed (401/403 from AV.me)
     - Server error (5xx/timeout from any step)
   - Retry button calls `init()` again (full re-run, not resume)
   - Prevent duplicate init: track `initInProgress` flag
   - Prevent duplicate event listeners: remove before adding
   - Fix variable shadowing (`const user` declared twice)
   
2. **Update error rendering** to use consistent gate component with appropriate messaging

**Files Modified**: public/assets/admin.js

---

### Plan 05: Tests - Unit & Integration
**Objective**: Comprehensive test coverage for all changes.

**Tasks**:
1. **Create `tests/unit/apiClient.test.mjs`**:
   - Test split timeouts (connect vs response)
   - Test single JSON parse (spy on res.json())
   - Test distinct error codes for each failure type
   - Test AbortController cleanup
   - Test configurable timeouts via opts
   
2. **Create `tests/unit/authCaching.test.mjs`**:
   - Test 401 → caches null, emits auth event
   - Test 403 → clears mePromise, doesn't cache
   - Test 500 → clears mePromise, doesn't cache
   - Test timeout → clears mePromise, doesn't cache
   - Test network error → clears mePromise, doesn't cache
   - Test AV.refreshMe() forces fresh request
   
3. **Create `tests/unit/adminInit.test.mjs`**:
   - Test 15s deadline triggers timeout state
   - Test 5 error states render correctly
   - Test retry re-runs full init
   - Test no duplicate init when already in progress
   - Test no duplicate event listeners
   
4. **Create `tests/integration/serverStartup.test.mjs`**:
   - Test static pages load <100ms without DB/Redis
   - Test API routes return 503 when DB not ready
   - Test /api/status works without DB
   - Test rate limiter async init doesn't block startup
   - Test static catalogue mode works without DATABASE_URL
   
5. **Create `tests/integration/healthEndpoints.test.mjs`**:
   - Test /health/live returns 200 immediately
   - Test /health/ready returns 503 when DB not connected
   - Test /health/ready returns 503 when Redis not connected
   - Test /health/ready returns 200 when both ready
   - Test /api/status returns correct provider/database state
   
6. **Create `tests/e2e/adminInit.spec.ts`** (Playwright):
   - Test admin page loads with 15s timeout
   - Test error states render correctly (mock backend responses)
   - Test retry button works

**Files Modified**: tests/unit/apiClient.test.mjs, tests/unit/authCaching.test.mjs, tests/unit/adminInit.test.mjs, tests/integration/serverStartup.test.mjs, tests/integration/healthEndpoints.test.mjs, tests/e2e/adminInit.spec.ts

---

## Verification Checklist

All tests must pass:
- [ ] All existing tests still pass (329 pass, 9 skipped)
- [ ] New unit tests pass
- [ ] New integration tests pass
- [ ] Playwright E2E test passes
- [ ] Static page loads <100ms (manual verification)
- [ ] Admin init completes or shows error within 15s
- [ ] /health/live returns 200 instantly
- [ ] /health/ready returns 503 when deps down
- [ ] /api/status returns correct state
- [ ] No indefinite loading states anywhere
- [ ] Authentication still works (login/logout/me)
- [ ] Admin authorization still enforced server-side
- [ ] Checkout/payment verification intact
- [ ] Cart, inventory, order integrity intact