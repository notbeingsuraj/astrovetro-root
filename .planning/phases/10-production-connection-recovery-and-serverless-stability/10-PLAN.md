---
phase: 10-production-connection-recovery-and-serverless-stability
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - src/db/connect.js
  - src/middleware/rateLimitStore.js
  - src/middleware/healthEndpoints.js
  - server.js
  - tests/unit/dbConnectionLock.test.mjs
  - tests/unit/redisInitialization.test.mjs
  - tests/unit/healthEndpoints.test.mjs
  - tests/integration/connectionRecovery.test.mjs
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
must_haves:
  truths:
    - "Database connection lock timeout reduced to 5s (was 30s) for Vercel compatibility"
    - "Lock acquisition always releases in finally block - no stale locks"
    - "MongoDB connection timeouts reduced: serverSelectionTimeoutMS=5000, connectTimeoutMS=5000"
    - "Redis background initialization never produces unhandled rejections"
    - "Redis initialization failure is caught and handled, doesn't crash serverless function"
    - "Connection promises properly cleared on disconnect/reconnect events"
    - "Health endpoints return immediately without waiting for connections"
    - "/health/ready returns 503 when DB/Redis not ready"
    - "/health/live returns 200 immediately"
    - "/api/status reports actual connection state including connection_failed"
  artifacts:
    - path: "src/db/connect.js"
      provides: "Fixed connection lock, reduced timeouts, proper promise cleanup on disconnect/reconnect"
      min_lines: 400
    - path: "src/middleware/rateLimitStore.js"
      provides: "Redis initialization with proper error handling, no unhandled rejections"
      min_lines: 350
    - path: "src/middleware/healthEndpoints.js"
      provides: "Corrected health endpoints with proper state reporting"
      min_lines: 150
    - path: "server.js"
      provides: "Serverless-compatible initialization, proper middleware ordering"
      min_lines: 30
    - path: "tests/unit/dbConnectionLock.test.mjs"
      provides: "Tests for lock acquisition, timeout, release, concurrent requests"
      min_lines: 150
    - path: "tests/unit/redisInitialization.test.mjs"
      provides: "Tests for Redis init success, timeout, no unhandled rejection, retry"
      min_lines: 150
    - path: "tests/unit/healthEndpoints.test.mjs"
      provides: "Tests for /health/live, /health/ready, /api/status states"
      min_lines: 100
    - path: "tests/integration/connectionRecovery.test.mjs"
      provides: "Integration tests for connection recovery scenarios"
      min_lines: 150
output:
After completion, create `.planning/phases/10-production-connection-recovery-and-serverless-stability/10-SUMMARY.md`
---

# Phase 10: Production Connection Recovery and Serverless Stability

## Phase Objective
Fix the confirmed MongoDB connection failures, database connection lock handling, Redis background initialization failures, and unhandled promise rejections observed in Vercel production logs.

## Confirmed Production Issues

### MongoDB Connection Failures
- `MongoNetworkTimeoutError` / `Socket 'secureConnect' timed out after 33404ms`
- `connectTimeoutMS: 30000` - too long for Vercel 10s function limit
- Atlas host: astrovetro-cluster.tlijush.mongodb.net
- Mongoose readyState: 0, configured=true, connected=false

### Database Connection Lock Issues
- `db_lock_acquisition_failed` with "Connection lock timeout"
- Lock timeout: 30000ms - too long for Vercel
- Unhandled Rejection at `src/db/connect.js:127:29`
- Function process exits with status 128

### Redis Background Initialization Issues
- `Redis ping timeout after 5000ms`
- Unhandled Rejection at `src/middleware/rateLimitStore.js:85:37`
- Other instances successfully connect to Upstash Redis

## Wave 1: Database Connection Manager Fixes (Sequential)

### Plan 01: Fix Connection Lock and Timeouts
**Objective**: Fix the connection lock acquisition timeout and reduce MongoDB connection timeouts for Vercel compatibility.

**Tasks**:
1. **Reduce lock acquisition timeout** from 30s to 5s in `acquireConnectionLock()`
2. **Reduce MongoDB connection options**:
   - `serverSelectionTimeoutMS: 5000` (was 30000)
   - `connectTimeoutMS: 5000` (was 30000)
   - `socketTimeoutMS: 10000` (was 60000)
   - `heartbeatFrequencyMS: 5000` (was 10000)
3. **Fix lock release in finally block** - ensure `releaseLock()` is always called
4. **Fix stale lock restoration** - when timeout occurs, properly restore previous lock
5. **Add connection state logging** for DNS resolution, TLS handshake, server selection
6. **Fix `connectionAttemptStarted` flag** - ensure it's properly reset on all paths

### Plan 02: Fix Connection Promise Cleanup on Events
**Objective**: Ensure connection promises are properly cleared on disconnect, reconnect, error, and close events.

**Tasks**:
1. **Fix `mongoose_connected` handler** - only clear promise if it's for a failed operation
2. **Fix `mongoose_disconnected` handler** - clear stale promise AND don't create overlapping reconnection attempts
3. **Fix `mongoose_reconnected` handler** - clear stale promise
4. **Fix `mongoose_close` handler** - clear stale promise
5. **Fix `mongoose_error` handler** - log error but don't clear promise (let retry logic handle it)
6. **Add background reconnection guard** - prevent multiple concurrent reconnection attempts

### Plan 03: Fix Circuit Breaker and Retry Logic
**Objective**: Ensure failed connections can be retried and circuit breaker works correctly.

**Tasks**:
1. **Fix circuit breaker reset** - use `lastDisconnection` instead of `lastSuccessfulConnection`
2. **Ensure `connectionPromise` is cleared on final failure** - already done but verify
3. **Fix `connectionPromiseId` identity check** - ensure only current promise is cleared
4. **Add bounded retry delays** - max 30s total for all retries combined

---

## Wave 2: Redis Background Initialization Fixes (Sequential)

### Plan 04: Fix Redis Initialization Unhandled Rejections
**Objective**: Ensure Redis background initialization never produces unhandled promise rejections.

**Tasks**:
1. **Fix `getRedisClient()` background promise** - attach `.catch()` handler immediately when promise is created
2. **Fix `initializeRateLimiters()`** - properly handle background init failure without crashing
3. **Add `redisConnectPromise` rejection handler** - ensure it's always caught
4. **Fix `redisInitialized` flag** - only set to true after successful ping
5. **Add retry logic for Redis** - bounded exponential backoff for reconnection

### Plan 05: Fix Redis State Tracking and Fail-Closed Behavior
**Objective**: Ensure Redis state accurately reflects each instance's state and protected routes fail closed.

**Tasks**:
1. **Fix `getRateLimiterStatus()`** - return accurate state including `initializing`, `connected`, `failed`
2. **Fix store operations** - throw `RATE_LIMITER_UNAVAILABLE` when Redis not ready
3. **Ensure static pages and health endpoints bypass rate limiter** - already done, verify
4. **Add Redis connection cleanup** - properly close client on shutdown if supported

---

## Wave 3: Health Endpoint Corrections (Parallel)

### Plan 06: Fix Health Endpoints
**Objective**: Ensure health endpoints return correct states without waiting for connections.

**Tasks**:
1. **Fix `/health/live`** - return 200 immediately, no dependency checks
2. **Fix `/health/ready`** - check actual readyState, return 503 if DB/Redis not ready
3. **Fix `/api/status`** - report `connection_failed` state when connection has failed
4. **Fix `/health` (legacy)** - maintain backward compatibility

---

## Wave 4: Tests (Sequential)

### Plan 07: Unit Tests for Database Connection Lock
### Plan 08: Unit Tests for Redis Initialization
### Plan 09: Unit Tests for Health Endpoints
### Plan 10: Integration Tests for Connection Recovery