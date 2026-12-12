# Phase 12: M2 Production Readiness: Serverless Timeout Model, Request Drain, CSRF, Audit Log - Context

**Gathered:** 2026-12-15
**Status:** Ready for planning

<domain>
## Phase Boundary

Implement the serverless timeout model, request drain middleware, CSRF protection, and audit logging for M2 Production Readiness. These are code-level implementations that can be done without external infrastructure (unlike staging deployment). The goal is to make the codebase production-ready for Vercel serverless deployment with proper graceful shutdown, CSRF protection, and audit logging.
</domain>

<decisions>
## Implementation Decisions

### Serverless Timeout Model
- **D-01:** 10s hard function timeout (Vercel limit), 8s drain budget, 2s buffer for safety
- **D-02:** Configurable via env vars: `FUNCTION_TIMEOUT_MS=10000`, `DRAIN_BUDGET_MS=8000`, `FORCE_CLOSE_BUFFER_MS=2000`
- **D-03:** Per-invocation DB connection management — new connection per serverless invocation; reuse within warm instance; close on drain
- **D-04:** Cold start handling — fast path for already-connected DB; background connection with bounded timeout

### Request Drain Middleware
- **D-05:** Atomic counter for in-flight requests with exactly-once finalization via per-request finalized guard
- **D-06:** `startDrain()` sets draining flag, rejects new requests with 503; `waitForDrain()` returns Promise resolving when counter reaches 0
- **D-07:** Per-request finalized guard — each request gets a finalized flag; on finish/close/error, decrement counter exactly once
- **D-08:** `getDrainState()` exposes `{draining: boolean, inFlightCount: number, startedAt: number}` for health/ready endpoints
- **D-09:** Correct shutdown order: `startDrain()` → `server.close()` → `waitForDrain()` → `closeAllConnections()` → `await MongoDB`

### CSRF Middleware
- **D-10:** Double-submit cookie pattern — set CSRF cookie on login; require `X-CSRF-Token` header matching cookie value on state-changing requests
- **D-11:** Exempt safe methods (GET, HEAD, OPTIONS) — only protect mutating methods (POST, PUT, PATCH, DELETE)
- **D-12:** SameSite=Lax cookie + Origin/Referer header validation for defense in depth
- **D-13:** Apply to all `/api/*` routes except `/health/*` and `/api/status`

### Audit Log Middleware
- **D-13:** Best-effort async logging — fire-and-forget; never block request; log to DB/console
- **D-14:** Structured JSON format: `userId`, `action`, `resource`, `resourceId`, `timestamp`, `ip`, `userAgent`, `success`/`failure`
- **D-14:** Attach to `/api/admin/*` routes; extract user from auth; log after response completes
- **D-15:** Best-effort — never throw; catch and log errors internally; never fail the request

### Integration & Testing
- **D-16:** ChildProcess integration tests for graceful shutdown — spawn real server process; send SIGTERM; verify drain order: `startDrain()` → `server.close()` → `waitForDrain()` → `closeAllConnections()` → `await MongoDB`
- **D-17:** Serverless timeout unit tests — test 10s function timeout, 8s drain budget, cold start handling, per-invocation DB connection
- **D-18:** Staging health integration tests — DB ping, storage check, drain state
- **D-19:** Run full existing test suite + production build verification

### Agent's Discretion
- Exact middleware registration order in server.js
- Specific error message wording for CSRF failures
- Audit log storage destination (DB vs console vs both)
- Exact test scenarios and edge cases

### Folded Todos
None — discussion stayed within phase scope.

</decisions>

<canonical_refs>
## Canonical References

Downstream agents MUST read these before planning or implementing.

### Project Architecture
- `.planning/PROJECT.md` — Project identity, architecture, current state, constraints
- `.planning/REQUIREMENTS.md` — Functional and non-functional requirements (NFR-01.2, NFR-01.6, NFR-02.1, NFR-02.3, NFR-02.4, NFR-04.1)
- `.planning/ROADMAP.md` — Phase structure, dependencies, milestones
- `.planning/STATE.md` — Current phase status, completed work, active tasks

### Existing Code (Key Files to Understand)
- `server.js` — Entry point, apiPlan, middleware initialization, Express setup
- `src/db/connect.js` — MongoDB connection manager (connectionPromise, circuit breaker, backoff)
- `src/middleware/rateLimitStore.js` — Redis rate limiter (async init pattern)
- `src/middleware/requestDrain.js` — Request drain middleware (may exist partially)
- `src/middleware/auditLog.js` — Audit log middleware (may exist partially)
- `public/assets/admin.js` — Admin init (reference for CSRF needs)
- `public/assets/api.js` — API client (reference for CSRF token handling)

### Requirements Traceability
- `.planning/REQUIREMENTS.md` NFR-01.2 (CSRF double-submit protection) — **MISSING**
- `.planning/REQUIREMENTS.md` NFR-01.6 (Audit logging) — **MISSING**
- `.planning/REQUIREMENTS.md` NFR-02.1 (Graceful SIGTERM shutdown) — **PARTIAL**
- `.planning/REQUIREMENTS.md` NFR-02.3 (In-flight request drain) — **MISSING**
- `.planning/REQUIREMENTS.md` NFR-02.4 (Forced connection closure) — **MISSING**
- `.planning/REQUIREMENTS.md` NFR-04.1 (Audit logging) — **MISSING**

### External Patterns
- Vercel serverless function timeout model (10s limit, 8s drain budget)
- Express-rate-limit store interface (for CSRF token storage)
- Kubernetes liveness/readiness probe pattern (for health endpoints)
- Double-submit cookie CSRF pattern (OWASP recommended)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/db/connect.js` — Robust connection manager with circuit breaker, backoff, promise reuse
- `src/middleware/rateLimitStore.js` — Upstash Redis store with async init pattern (reference for async middleware init)
- `src/middleware/requestDrain.js` — May have partial implementation (check current state)
- `src/middleware/auditLog.js` — May have partial implementation (check current state)
- `public/assets/api.js` — AbortController pattern, structured error codes, idempotency keys

### Established Patterns
- Single shared connection promise (`connectionPromise`) in connect.js — prevents duplicate concurrent connections
- Circuit breaker with exponential backoff in connect.js — prevents retry storms
- Envelope response format `{success, message, data, meta}` — all API responses follow this
- Cookie-based auth with `credentials: 'include'` — no localStorage JWT
- `AV.emit('auth', ...)` for cross-component auth state sync
- Static catalogue mode vs database mode — dual API architecture preserved

### Integration Points
- `server.js` middleware registration order — critical for CSRF/drain/audit placement
- `apiPlan.ready` promise — only awaited by database-dependent routes
- `/api/status` endpoint — must remain independent of DB initialization
- `AV.capabilities()` → used by storefront and admin to check DB availability
- `AV.me()` → called by multiple components, must not cache transient failures
- Admin init sequence → capabilities → DB check → auth → render

</code_context>

<specifics>
## Specific Ideas

- "10s hard timeout, 8s drain, 2s buffer" — explicit user decision
- "Configurable via env vars: FUNCTION_TIMEOUT_MS, DRAIN_BUDGET_MS, FORCE_CLOSE_BUFFER_MS" — explicit user decision
- "Per-invocation DB connection management" — explicit user decision
- "Counter + Promise-based wait with per-request finalized guard" — explicit user decision
- "startDrain() → server.close() → waitForDrain() → closeAllConnections() → await MongoDB" — explicit user decision
- "Double-submit cookie + header, exempt GET/HEAD/OPTIONS, SameSite=Lax + Origin check" — explicit user decision
- "Best-effort async logging, structured JSON, attach to /api/admin/*" — explicit user decision
- "ChildProcess integration tests, unit tests, staging health tests" — explicit user decision

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

### Reviewed Todos (not folded)
None — no todos matched this phase scope.
</deferred>

---

*Phase: 12-m2-production-readiness-serverless-timeout-model-request-dra*
*Context gathered: 2026-12-15*