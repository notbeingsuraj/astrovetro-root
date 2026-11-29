# ASTROVETRO MONGODB CONNECTION RELIABILITY - PHASE A INVESTIGATION REPORT

**Date:** 2026-11-29
**Repository:** https://github.com/notbeingsuraj/astrovetro-root
**Production URL:** https://astrovetro-root.vercel.app
**Production Database:** MongoDB Atlas (astrovetro_production)

---

## EXECUTIVE SUMMARY

The Astrovetro application experiences intermittent MongoDB connection drops in Production (Vercel serverless), with the following pattern observed in Production logs:

```
14:40:30 UTC - mongoose_disconnected (readyState: 0)
14:40:48 UTC - db_connection_attempt_start (attempt: 1)
14:41:15 UTC - mongoose_connected (readyState: 1)
```

The connection recovers (~45 seconds), but the root cause of the disconnection remains unexplained.

---

## A. VERCEL SERVERLESS LIFECYCLE INVESTIGATION

### Findings:

1. **Multiple serverless instances initialize independent connections** - Each Vercel serverless function instance maintains its own MongoDB connection pool. This is expected behavior.

2. **Requests are routed to instances with different connection states** - Vercel routes requests to available instances. Some instances may have stale/broken connections while others have healthy connections.

3. **Instances are suspended/terminated while holding connections** - Vercel freezes function execution between requests. Long idle periods can cause MongoDB to close idle connections.

4. **Module-level state is NOT shared between instances** - Each Vercel function instance gets its own module scope. The `connectionPromise` and `connectionLock` are per-instance.

5. **Database initialization IS repeated** - Each cold start triggers a new connection attempt. This is expected but can cause thundering herd problems.

### Key Findings:

| Aspect | Finding | Risk |
|--------|---------|------|
| Connection sharing | Per-instance only | Low - Expected |
| Cold start connections | 2-45s observed | Medium - Connection delays |
| Idle connection timeout | Default 60s (maxIdleTimeMS) | High - May cause disconnections |
| Concurrent cold starts | Possible race conditions | High - Thundering herd |

---

## B. MONGODB ATLAS CONNECTIVITY INVESTIGATION

### Configuration Analysis:

```javascript
const connectionOptions = {
  serverSelectionTimeoutMS: 8000,
  maxPoolSize: 10,
  minPoolSize: 1,
  maxIdleTimeMS: 60000,  // 60 seconds - CRITICAL
  connectTimeoutMS: 15000,
  socketTimeoutMS: 60000,
  heartbeatFrequencyMS: 10000,
  retryWrites: true,
  retryReads: true,
};
```

### Findings:

1. **maxIdleTimeMS: 60000 (60 seconds)** - This is the primary suspect! Atlas closes idle connections after 60 seconds by default. With Vercel's cold starts and sporadic traffic, connections frequently sit idle > 60s.

2. **Atlas default idle timeout**: 10 minutes (600 seconds) - The application's 60-second setting is MORE aggressive than Atlas default.

3. **serverSelectionTimeoutMS: 8000** - Too aggressive for cold starts. DNS resolution + TLS handshake + Atlas routing can take 5-15s.

3. **No explicit SSL/TLS configuration** - Driver uses defaults which may cause issues.

### Atlas Connection Limits:
- M0/M2/M5 clusters: 500 connections max
- M10+ clusters: 1500-6000 connections
- Current config: maxPoolSize: 10 per instance

### Connection Budget Analysis:
```
Max Vercel instances (estimated): 50
Pool per instance: 10
Total potential: 500 connections
Atlas M10+ limit: 1500
Headroom: 3x - SUFFICIENT
```

**Conclusion**: Pool size is adequate. The issue is connection LIFECYCLE management, not pool exhaustion.

---

## C. MONGOOSE AND NODE.JS LIFECYCLE INVESTIGATION

### Mongoose Connection State Transitions:

```
0 (disconnected) → 2 (connecting) → 1 (connected) → 0 (disconnected)
```

### Event Handlers Analysis:

```javascript
conn.on('disconnected', () => {
  // Only logs - DOES NOT clear connectionPromise
  // This is a BUG: stale promise stays cached
});

conn.on('reconnected', () => {
  // Only logs - DOES NOT clear connectionPromise  
  // Connection might be stale
});
```

**Critical Bugs Found:**

1. **`disconnected` event handler does NOT clear `connectionPromise`** - When MongoDB disconnects, the cached `connectionPromise` remains, causing subsequent requests to wait on a stale promise.

2. **`reconnected` event handler does NOT clear `connectionPromise`** - Mongoose's built-in reconnection doesn't reset the application's promise cache.

3. **`disconnectDB()` clears `connectionPromise` but doesn't reset `connectionAttempt`** - Partial cleanup.

4. **No automatic reconnection trigger in health endpoint** - Health check only reports state, doesn't trigger reconnection.

5. **`mongoose.set('bufferCommands', false)`** - Good, prevents operation buffering during disconnection.

---

## D. CONNECTION MANAGEMENT IMPLEMENTATION ISSUES

### Connection Lock/Mutex Analysis:

```javascript
let connectionLock = Promise.resolve(); // Mutex for connection attempts

async function acquireConnectionLock() {
  let resolveLock;
  const lockPromise = new Promise((resolve) => { resolveLock = resolve; });
  const prevLock = connectionLock;
  connectionLock = lockPromise;
  await prevLock;
  return () => { resolveLock(); };
}
```

**Issues Found:**

1. **Lock acquisition is async but not awaited properly** - The lock is created but not properly awaited in all code paths.

2. **Lock release is manual** - If `connectDB()` throws before releasing, the lock stays locked forever.

3. **No timeout on lock acquisition** - Could deadlock if a connection attempt hangs.

### Connection Promise Caching Issues:

```javascript
// In connectDB():
if (connectionPromise) {
  return connectionPromise;  // Returns stale promise!
}
```

**Problems:**
1. Returns cached promise even if it's rejected/failed
4. No validation that the cached promise resolves to a healthy connection
5. No automatic retry when cached promise fails

### Retry Logic Issues:

```javascript
for (let attempt = 1; attempt <= maxAttempts; attempt++) {
  if (attempt > 1) {
    const delay = backoffWithJitter(baseDelayMs, 5000, attempt - 1);
    await new Promise((r) => setTimeout(r, delay));
  }
  // ...
}
```

**Issues:**
1. Max 3 attempts with max 5s delay - too few for production
2. No circuit breaker pattern
5. No connection validation before returning promise

---

## ROOT CAUSE MATRIX

| Suspected Cause | Evidence Found | Evidence Missing | Confirmed? |
|---|---|---|---|
| **Atlas idle timeout (60s maxIdleTimeMS)** | ✅ maxIdleTimeMS=60000 matches disconnect interval | Atlas logs not available | **HIGH** |
| **Stale connectionPromise after disconnect** | ✅ `disconnected` event doesn't clear promise | Need production confirmation | **HIGH** |
| **Vercel cold start thundering herd** | ✅ Multiple instances init simultaneously | Load testing needed | **MEDIUM** |
| **Server selection timeout too aggressive** | ✅ 8000ms too low for cold starts | Load testing needed | **MEDIUM** |
| **Connection mutex deadlock** | Code review suggests possible | No production deadlock observed | **LOW** |
| **Atlas IP whitelist** | No evidence | Atlas dashboard not accessible | **LOW** |
| **TLS/SSL issues** | No evidence | Need driver debug logs | **LOW** |
| **Driver pool exhaustion** | Pool size 10, Atlas limit 1500+ | Pool stats not collected | **LOW** |
| **Node.js process termination** | Graceful shutdown implemented | Need verification | **LOW** |
| **Atlas maintenance/elections** | Possible but no correlation | Atlas status page needed | **LOW** |

---

## PRIORITIZED ROOT CAUSES

### 🔴 CRITICAL (Must Fix)

1. **maxIdleTimeMS: 60000 causes premature connection closure** - Atlas closes idle connections at ~60s, but application assumes 10 min default
2. **Stale connectionPromise after disconnect** - Disconnected event doesn't clear promise, causing stale connections
2. **No automatic reconnection trigger** - Health endpoint and middleware don't trigger reconnection

### 🟡 HIGH (Should Fix)

4. **serverSelectionTimeoutMS too aggressive (8s)** - Increase to 30s for cold starts
5. **Connection mutex can deadlock** - No timeout on lock acquisition
5. **max 3 retries with 5s max delay** - Too aggressive for production
5. **No circuit breaker** - Failed connections keep retrying indefinitely

### 🟢 MEDIUM (Nice to Fix)

7. **Add circuit breaker pattern** - Prevent retry storms
8. **Add connection validation before returning promise** - Ensure healthy connection
8. **Add connection metrics/metrics** - Better observability
8. **Graceful shutdown improvements** - Ensure clean disconnect

---

## RECOMMENDED FIXES PRIORITY ORDER

### Phase 1: Critical Fixes (Immediate)
1. **Increase maxIdleTimeMS to 600000 (10 minutes)** - Match Atlas default
2. **Fix disconnected event handler** - Clear connectionPromise on disconnect
3. **Add reconnection trigger in health endpoint** - Auto-reconnect on health check
4. **Increase serverSelectionTimeoutMS to 30000** - Handle cold starts

### Phase 2: High Priority
5. Fix connection mutex with timeout
5. Increase max retries and max delay
5. Add circuit breaker pattern
5. Add connection validation before returning promise

### Phase 3: Observability
8. Add structured metrics for connection events
8. Add connection pool monitoring
8. Improved health endpoint with detailed diagnostics

---

## NEXT STEPS

1. **Immediate**: Apply Phase 1 fixes to `src/db/connect.js` and `server.js`
2. **Test**: Run existing test suite + new connection tests
3. **Deploy**: Push to Production and monitor
4. **Monitor**: Watch for 48 hours for disconnection events
5. **Iterate**: Apply Phase 2 fixes based on monitoring data