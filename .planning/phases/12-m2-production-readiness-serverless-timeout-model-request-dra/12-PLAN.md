---
phase: 12-m2-production-readiness-serverless-timeout-model-request-dra
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - server.js
  - src/middleware/requestDrain.js
  - src/middleware/csrf.js
  - src/middleware/auditLog.js
  - src/services/auditService.js
  - tests/unit/requestDrain.test.mjs
  - tests/unit/csrf.test.mjs
  - tests/unit/auditLog.test.mjs
  - tests/integration/graceful-shutdown.test.mjs
  - tests/integration/staging-health.test.mjs
  - .github/workflows/ci-cd.yml
  - vercel-staging.json
  - tests/playwright.config.ts
  - tests/e2e/selectors.md
  - tests/e2e/cart.spec.ts
  - RUNBOOK.md
  - src/config/env.js
autonomous: true
requirements:
  - NFR-02.1
  - NFR-02.3
  - NFR-02.4
  - NFR-02.5
  - NFR-01.2
  - NFR-01.6
  - NFR-04.1
  - NFR-05.2
  - NFR-05.3
  - NFR-05.4
  - NFR-05.5
  - SV-001
  - SV-002
  - SV-003
  - SV-004
  - SV-004
  - SV-005
  - SV-006
  - SV-007
  - SV-008
user_setup:
  - Vercel account (staging project)
  - MongoDB Atlas account (M0 free tier for staging)
  - GitHub repository (Actions enabled)
  - Domain DNS access (staging.astrovetro.com)
  - Upstash Redis account (staging)
  - Backblaze B2 account (optional, for staging)
  - Razorpay test account application (parallel, for M3)
must_haves:
  truths:
    - "All 8 staging verifications execute and PASS in real Vercel + MongoDB Atlas environment"
    - "CI/CD pipeline runs on every push to main and passes 100%"
    - "Playwright E2E tests run in CI and validate the candidate commit deployed to staging"
    - "Serverless timeout model: operations complete within 10s Vercel function timeout; no persistent server shutdown"
    - "RUNBOOK.md documents deploy, rollback, failure handling, and operational procedures"
    - "Phase 2.0 Razorpay integration remains BLOCKED until every M2 exit criterion is satisfied"
  artifacts:
    - path: "src/middleware/requestDrain.js"
      provides: "In-flight request tracking with exactly-once finalization via per-request finalized guard; exposes drain state for health endpoint"
      min_lines: 100
    - path: "src/middleware/csrf.js"
      provides: "CSRF double-submit cookie protection for /api routes"
      min_lines: 80
    - path: "src/middleware/auditLog.js"
      provides: "Admin action audit logging middleware"
      min_lines: 60
    - path: "src/services/auditService.js"
      provides: "Best-effort audit logging service"
      min_lines: 60
    - path: "tests/unit/requestDrain.test.mjs"
      provides: "Unit tests for drain middleware: increment, exactly-once decrement on finish/close/abort, drain state"
      min_lines: 100
    - path: "tests/unit/csrf.test.mjs"
      provides: "Unit tests for CSRF middleware: token generation, validation, origin checking"
      min_lines: 80
    - path: "tests/unit/auditLog.test.mjs"
      provides: "Unit tests for audit logging: best-effort logging, error handling"
      min_lines: 60
    - path: "tests/integration/graceful-shutdown.test.mjs"
      provides: "Integration tests: serverless timeout model, per-invocation DB connection, cold start handling, timeout budgeting"
      min_lines: 200
    - path: "tests/integration/staging-health.test.mjs"
      provides: "Integration tests for staging health endpoint: DB ping, storage check, drain state"
      min_lines: 80
    - path: ".github/workflows/ci-cd.yml"
      provides: "GitHub Actions pipeline: test → lint → build → deploy-staging → smoke-tests → e2e (against deployed staging); pre-deploy guard for staging project ID"
      min_lines: 160
    - path: "vercel-staging.json"
      provides: "Vercel rewrites config for staging.astrovetro.com (same-origin /api)"
      min_lines: 30
    - path: "tests/playwright.config.ts"
      provides: "Playwright configuration for CI (against deployed staging URL) and local runs"
      min_lines: 60
    - path: "tests/e2e/selectors.md"
      provides: "Documented selectors for all admin CRM and storefront pages"
      min_lines: 40
    - path: "tests/e2e/cart.spec.ts"
      provides: "Playwright E2E test for SV-007 cart-clear flow"
      min_lines: 100
    - path: "RUNBOOK.md"
      provides: "Deploy, rollback, failure handling, SV re-run procedures"
      min_lines: 200
    - path: "src/config/env.js"
      provides: "Environment config with FUNCTION_TIMEOUT_MS, DRAIN_BUDGET_MS, FORCE_CLOSE_BUFFER_MS"
      min_lines: 10
output:
After completion, create `.planning/phases/12-m2-production-readiness-serverless-timeout-model-request-dra/12-SUMMARY.md`
---

# Phase 12: M2 Production Readiness - Serverless Timeout Model, Request Drain, CSRF, Audit Log

## Phase Objective
Implement the serverless timeout model, request drain middleware, CSRF protection, and audit logging for M2 Production Readiness. These are code-level implementations that can be done without external infrastructure. The goal is to make the codebase production-ready for Vercel serverless deployment with proper graceful shutdown, CSRF protection, and audit logging.

## Decisions from Context (12-CONTEXT.md)
All implementation decisions are locked in CONTEXT.md. Key decisions:

| ID | Decision |
|----|----------|
| D-01 | 10s hard function timeout, 8s drain budget, 2s buffer |
| D-02 | Configurable via env vars: FUNCTION_TIMEOUT_MS=10000, DRAIN_BUDGET_MS=8000, FORCE_CLOSE_BUFFER_MS=2000 |
| D-03 | Per-invocation DB connection management |
| D-04 | Cold start handling with fast path |
| D-05 | Atomic counter + Promise-based wait with finalized guard |
| D-06 | startDrain() → server.close() → waitForDrain() → closeAllConnections() → await MongoDB |
| D-07 | Per-request finalized guard for exactly-once decrement |
| D-08 | getDrainState() for health endpoint |
| D-09 | Correct shutdown order |
| D-10 | Double-submit cookie + header, exempt GET/HEAD/OPTIONS |
| D-11 | SameSite=Lax + Origin check |
| D-12 | Apply to /api/* except /health/* and /api/status |
| D-13 | Best-effort async logging, structured JSON, /api/admin/* |
| D-14 | Never throw, never block request |
| D-15 | ChildProcess integration tests |
| D-16 | Serverless timeout unit tests |
| D-17 | Staging health integration tests |
| D-18 | Full test suite + production build |

## Wave 1: Core Middleware Implementation (Sequential)

### Plan 01: Serverless Timeout Model + Request Drain Middleware
**Objective**: Implement the serverless timeout model with configurable timeouts and request drain middleware with exactly-once finalization.

**Tasks**:
1. **Update `src/config/env.js`** — Add environment variables:
   - `FUNCTION_TIMEOUT_MS` (default 10000)
   - `DRAIN_BUDGET_MS` (default 8000)
   - `FORCE_CLOSE_BUFFER_MS` (default 2000)
   - Validation and parsing

2. **Create `src/middleware/requestDrain.js`** (or enhance existing):
   - Atomic counter for in-flight requests
   - `startDrain()` — sets draining flag, returns Promise
   - `waitForDrain()` — returns Promise resolving when counter reaches 0
   - `getDrainState()` — returns `{draining, inFlightCount, startedAt}`
   - Per-request finalized guard (exactly-once decrement on finish/close/abort)
   - Request middleware: increment on request start, decrement on finish/close/error
   - Drain mode: reject new requests with 503 when draining

3. **Update `server.js`** — Integrate timeout model:
   - Read timeout env vars
   - Register requestDrainMiddleware early (before routes)
   - Implement graceful shutdown handler:
     ```js
     const shutdown = async (signal) => {
       if (isShuttingDown) return;
       setShuttingDown(true);
       startDrain();
       await new Promise(resolve => server.close(resolve));
       await waitForDrain();
       if (server.closeAllConnections) server.closeAllConnections();
       await disconnectDB();
       process.exit(0);
     };
     ```
   - Set `process.on('SIGTERM', () => shutdown('SIGTERM'))`
   - Set `process.on('SIGINT', () => shutdown('SIGINT'))`
   - Set function timeout: `setTimeout(() => process.exit(1), FUNCTION_TIMEOUT_MS)`

4. **Update `src/middleware/rateLimitStore.js`** — Ensure Redis init is truly non-blocking (already done in Phase 10)

**Files Modified**: server.js, src/config/env.js, src/middleware/requestDrain.js, src/middleware/rateLimitStore.js, src/config/env.js

---

### Plan 02: CSRF Middleware
**Objective**: Implement double-submit cookie CSRF protection for /api routes.

**Tasks**:
1. **Create `src/middleware/csrf.js`**:
   - Generate CSRF token on login/set-cookie
   - Set CSRF cookie: `SameSite=Lax`, `Secure`, `HttpOnly`, `Path=/`
   - Middleware: check `X-CSRF-Token` header matches cookie on POST/PUT/PATCH/DELETE
   - Exempt safe methods: GET, HEAD, OPTIONS
   - Origin/Referer validation for defense in depth
   - Return 403 with `{code: 'CSRF_INVALID'}` on mismatch

2. **Update `server.js`** — Register CSRF middleware:
   - Apply to `/api/*` routes
   - Exempt `/health/*` and `/api/status`
   - Register after `cookieParser()` but before route handlers

3. **Update `public/assets/api.js`** — Include CSRF token in requests:
   - Read CSRF token from cookie on client side
   - Add `X-CSRF-Token` header to mutating requests
   - Handle 403 CSRF_INVALID error

**Files Modified**: server.js, src/middleware/csrf.js, public/assets/api.js

---

### Plan 03: Audit Log Middleware
**Objective**: Implement best-effort admin action audit logging.

**Tasks**:
1. **Create `src/services/auditService.js`**:
   - `logAction({userId, action, resource, resourceId, ip, userAgent, success, error})`
   - Best-effort: fire-and-forget, never throw, never block
   - Structured JSON logging to console (or DB if available)
   - Format: `{timestamp, userId, action, resource, resourceId, ip, userAgent, success, error}`

2. **Create `src/middleware/auditLog.js`**:
   - Attach to `/api/admin/*` routes
   - Extract user from auth (req.user)
   - Log after response: action = method + path, resource = route pattern
   - Extract IP from req.ip, userAgent from req.headers
   - Log success/failure based on response status
   - Never block request, never throw

3. **Register in `server.js`**:
   - Apply after auth middleware but before admin routes
   - Only on `/api/admin/*` paths

**Files Modified**: server.js, src/services/auditService.js, src/middleware/auditLog.js

---

### Plan 04: Tests - Unit & Integration
**Objective**: Comprehensive test coverage for all new middleware.

**Tasks**:
1. **Create `tests/unit/requestDrain.test.mjs`**:
   - Test counter increment on request start
   - Test exactly-once decrement on finish/close/abort
   - Test drain state: draining=true, inFlightCount, startedAt
   - Test waitForDrain() resolves when counter reaches 0
   - Test startDrain() rejects new requests with 503

2. **Create `tests/unit/csrf.test.mjs`**:
   - Test token generation on login
   - Test token validation on mutating requests
   - Test origin checking
   - Test exemption for GET/HEAD/OPTIONS
   - Test 403 on mismatch

3. **Create `tests/unit/auditLog.test.mjs`**:
   - Test best-effort logging (no throw)
   - Test structured JSON format
   - Test error handling (no throw on log failure)

4. **Create `tests/integration/graceful-shutdown.test.mjs`**:
   - ChildProcess test: spawn server, send SIGTERM
   - Verify order: startDrain → server.close → waitForDrain → closeAllConnections → await MongoDB
   - Test timeout enforcement (10s function timeout)
   - Test cold start handling
   - Test per-invocation DB connection

5. **Create `tests/integration/staging-health.test.mjs`**:
   - Test /health/live returns 200 immediately
   - Test /health/ready returns 503 when DB/Redis not ready
   - Test /health/ready returns 200 when ready
   - Test drain state in readiness check

**Files Modified**: tests/unit/requestDrain.test.mjs, tests/unit/csrf.test.mjs, tests/unit/auditLog.test.mjs, tests/integration/graceful-shutdown.test.mjs, tests/integration/staging-health.test.mjs

---

### Plan 05: CI/CD Pipeline & Staging Config
**Objective**: Implement GitHub Actions CI/CD pipeline and Vercel staging config.

**Tasks**:
1. **Create `.github/workflows/ci-cd.yml`**:
   - Jobs: test → lint → build → deploy-staging → smoke-tests → e2e
   - Pre-deploy guard: verify VERCEL_PROJECT_ID matches staging
   - Deploy to Vercel staging on push to main
   - Run smoke tests against deployed staging
   - Run Playwright E2E against deployed staging

2. **Create `vercel-staging.json`**:
   - Rewrites for staging.astrovetro.com
   - Same-origin /api configuration
   - Environment variables for staging

3. **Create `tests/playwright.config.ts`**:
   - Config for CI (against deployed staging URL)
   - Config for local runs
   - Browser: Chromium only for CI speed

4. **Create `tests/e2e/selectors.md`**:
   - Document selectors for all admin CRM and storefront pages
   - Used by Playwright tests

5. **Create `tests/e2e/cart.spec.ts`**:
   - Playwright E2E test for SV-007 cart-clear flow

**Files Modified**: .github/workflows/ci-cd.yml, vercel-staging.json, tests/playwright.config.ts, tests/e2e/selectors.md, tests/e2e/cart.spec.ts

---

### Plan 06: RUNBOOK.md & Documentation
**Objective**: Create operational documentation.

**Tasks**:
1. **Create `RUNBOOK.md`**:
   - Deploy procedures (staging + production)
   - Rollback procedures
   - Failure handling (DB down, Redis down, timeout, etc.)
   - SV re-run procedures
   - On-call contacts and escalation

**Files Modified**: RUNBOOK.md

---

### Plan 07: Environment Config Updates
**Objective**: Add timeout env vars to config.

**Tasks**:
1. **Update `src/config/env.js`**:
   - Add `FUNCTION_TIMEOUT_MS`, `DRAIN_BUDGET_MS`, `FORCE_CLOSE_BUFFER_MS`
   - Validation and defaults
   - Export for use in server.js and middleware

**Files Modified**: src/config/env.js

---

## Verification Checklist

All tests must pass:
- [ ] All existing tests still pass (329 pass, 9 skipped)
- [ ] New unit tests pass (requestDrain, csrf, auditLog)
- [ ] New integration tests pass (graceful-shutdown, staging-health)
- [ ] Playwright E2E test passes
- [ ] Static page loads <100ms without DB/Redis
- [ ] Admin init completes or shows error within 15s
- [ ] /health/live returns 200 instantly
- [ ] /health/ready returns 503 when deps down, 200 when ready
- [ ] /api/status reports correct databaseState
- [ ] CSRF protection blocks requests without valid token
- [ ] Audit log captures admin actions
- [ ] Graceful shutdown follows correct order
- [ ] No unhandled promise rejections in tests
- [ ] Production build completes successfully

---

## Git Diff Review

Before marking complete, review the complete diff for:
- [ ] No regressions in existing functionality
- [ ] All new files have proper exports
- [ ] Middleware registration order in server.js is correct
- [ ] No hardcoded secrets or credentials
- [ ] Error messages don't leak sensitive info
- [ ] Env vars have sensible defaults