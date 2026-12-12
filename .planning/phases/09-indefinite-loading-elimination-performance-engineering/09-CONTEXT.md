# Phase 9: Indefinite Loading Elimination + Performance Engineering - Context

**Gathered:** 2026-12-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Eliminate indefinite loading throughout the website, make storefront pages load significantly faster, remove unnecessary database and Redis dependencies from initial page delivery, fix backend initialization and request lifecycle problems. Preserve all existing functionality: authentication, admin CRM, catalogue, checkout, payments, orders, inventory, and storage.
</domain>

<decisions>
## Implementation Decisions

### Server Startup Strategy
- **D-01:** Express serves static pages immediately (<100ms). API routes that need database await DB connection; return 503 if DB not ready. Background DB connection continues independently.
- **D-02:** Static catalogue mode (no DATABASE_URL) never waits for database.
- **D-03:** `apiPlan.ready` promise is awaited only by database-dependent API routes, not by static page delivery.

### Rate Limiter Initialization
- **D-04:** Redis initialization is async/non-blocking at startup (no `await` in server.js top-level).
- **D-05:** Fail-closed behavior applies per-request for protected API routes only — if Redis unavailable, rate-limited routes return 503.
- **D-06:** Static pages, `/api/status`, `/health/live`, `/health/ready` are never blocked by Redis availability.

### API Client Timeout Architecture
- **D-07:** Split timeouts: 3s connect timeout + 7s response body timeout using single AbortController.
- **D-08:** Parse response body exactly once — same AbortSignal covers both fetch and json() parsing.
- **D-09:** Distinct error codes: `TIMEOUT_CONNECT`, `TIMEOUT_RESPONSE`, `NETWORK`, `ERROR`, `UNAUTHORIZED`.
- **D-10:** Configurable per-request via `opts.connectTimeout`, `opts.responseTimeout` (defaults 3000/7000).

### Admin Initialization Deadline
- **D-11:** Strict 15s overall deadline with AbortController covering entire init sequence.
- **D-12:** Five distinct error states with clear messaging: 
  - Backend unreachable (network error)
  - Database connecting (DB configured but not ready)
  - Database not configured (no DATABASE_URL)
  - Authentication failed (401/403)
  - Server error (5xx/timeout)
- **D-13:** Retry button re-runs full `init()` sequence (not just failed step).

### AV.me() Failure Caching
- **D-14:** Only genuine 401 responses clear session and cache as "signed out".
- **D-15:** All other errors (403, 5xx, timeout, network) clear `mePromise` so next `AV.me()` call retries.
- **D-16:** `AV.refreshMe()` preserved for explicit refresh after login/logout.

### Health Endpoints
- **D-17:** Three endpoints following k8s pattern:
  - `/health/live` → returns 200 immediately (process alive, no dependencies)
  - `/health/ready` → checks DB readyState, Redis ping; returns 503 if dependencies not ready
  - `/api/status` → current behavior: returns provider, database state, doesn't wait for DB init
- **D-18:** `/health/live` used for liveness probes; `/health/ready` for readiness probes.

### Seeding Strategy
- **D-19:** `seedIfEmpty()` removed from startup path entirely.
- **D-20:** Explicit migration command `npm run seed` run at deploy time (CI/CD step).
- **D-21:** No automatic seeding on cold starts — fastest possible static page delivery.

### Agent's Discretion
- Implementation details of background DB connection management (connection pooling, retry logic)
- Exact Redis client initialization pattern (lazy vs eager background)
- Specific error message wording for admin error states
- Monitoring/metrics integration for health endpoints

### Folded Todos
None — discussion stayed within phase scope.

</decisions>

<canonical_refs>
## Canonical References

Downstream agents MUST read these before planning or implementing.

### Project Architecture
- `.planning/PROJECT.md` — Project identity, architecture, current state, constraints
- `.planning/REQUIREMENTS.md` — Functional and non-functional requirements (NFR-01.2, NFR-01.6, NFR-02.1, NFR-02.3, NFR-02.4, NFR-04.1, NFR-05.2, NFR-05.3)
- `.planning/ROADMAP.md` — Phase structure, dependencies, milestones
- `.planning/STATE.md` — Current phase status, completed work, active tasks

### Existing Code (Key Files to Understand)
- `server.js` — Entry point, apiPlan, middleware initialization, Express setup
- `src/db/connect.js` — MongoDB connection manager (connectionPromise, circuit breaker, backoff)
- `src/db/seed.js` — `seedIfEmpty()`, `seedCatalogue()` (to be removed from startup)
- `src/middleware/rateLimitStore.js` — `initializeRateLimiters()`, Redis store (to make async)
- `public/assets/api.js` — `request()` function, timeout handling, error codes (to split timeouts)
- `public/assets/store.js` — `AV.me()`, `AV.capabilities()`, `mePromise` caching (to fix caching)
- `public/assets/admin.js` — `init()` function, loading states, error handling (to add deadline)
- `src/middleware/requestDrain.js` — Request drain middleware (reference for patterns)
- `src/middleware/auditLog.js` — Audit log middleware (reference for patterns)

### Requirements Traceability
- `.planning/REQUIREMENTS.md` NFR-02.1 (Graceful SIGTERM shutdown) — relates to server startup
- `.planning/REQUIREMENTS.md` NFR-02.3 (In-flight request drain) — relates to request lifecycle
- `.planning/REQUIREMENTS.md` NFR-02.4 (Forced connection closure) — relates to timeout handling
- `.planning/REQUIREMENTS.md` NFR-04.1 (Audit logging) — admin actions need observability
- `.planning/REQUIREMENTS.md` NFR-05.2 (Staging environment) — health endpoints for staging
- `.planning/REQUIREMENTS.md` NFR-05.3 (CI/CD pipeline) — seeding as deploy step

### External Patterns
- Kubernetes liveness/readiness probe pattern (for health endpoints)
- Vercel serverless function timeout model (10s limit, 8s drain budget)
- Express-rate-limit store interface (for Redis rate limiter)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/connect.js` — Robust connection manager with circuit breaker, backoff, promise reuse. Can be used as-is for background connection.
- `public/assets/api.js` — AbortController pattern, structured error codes, idempotency keys. Extend with split timeouts.
- `src/middleware/rateLimitStore.js` — Upstash Redis store implementation. Make initialization async.
- `src/middleware/requestDrain.js` — In-flight request tracking. Reference for request lifecycle patterns.
- `public/assets/store.js` — Event emitter pattern (`AV.emit('auth', ...)`), memoization. Modify caching logic.

### Established Patterns
- Single shared connection promise (`connectionPromise`) in connect.js — prevents duplicate concurrent connections
- Circuit breaker with exponential backoff in connect.js — prevents retry storms
- Envelope response format `{success, message, data, meta}` — all API responses follow this
- Cookie-based auth with `credentials: 'include'` — no localStorage JWT
- `AV.emit('auth', ...)` for cross-component auth state sync — don't break this
- Static catalogue mode vs database mode — dual API architecture preserved

### Integration Points
- `server.js` top-level await → move Redis init to async, keep DB init async
- `apiPlan.ready` promise → only awaited by database-dependent routes
- `/api/status` endpoint → must remain independent of DB initialization
- `AV.capabilities()` → used by storefront and admin to check DB availability
- `AV.me()` → called by multiple components, must not cache transient failures
- Admin init sequence → capabilities → DB check → auth → render

</code_context>

<specifics>
## Specific Ideas

- "Serve static immediately, API routes await DB if needed" — explicit user decision
- "Async init: start Redis in background, fail-closed per-request for protected routes" — explicit user decision
- "Split timeouts: 3s connect + 7s response body, single AbortController" — explicit user decision
- "15s deadline, 5 states (unreachable, db-connecting, db-not-configured, auth-failed, server-error)" — explicit user decision
- "Only 401 caches as signed out; all other errors clear mePromise for retry" — explicit user decision
- "Three endpoints: /health/live (200), /health/ready (503 if deps down), /api/status (current)" — explicit user decision
- "Explicit migration command only (npm run seed at deploy)" — explicit user decision

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

### Reviewed Todos (not folded)
None — no todos matched this phase scope.
</deferred>

---

*Phase: 09-indefinite-loading-elimination-performance-engineering*
*Context gathered: 2026-12-12*