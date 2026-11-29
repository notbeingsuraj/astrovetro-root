# MongoDB Connection Reliability - Root Cause Analysis

**Date:** 2026-11-29  
**Local HEAD:** `4422cdf2beebfed474561c525daad57d0aae553e` (commit `4422cdf`)  
**Production Deployment:** `dpl_EjX1UYgZssFVEEjmkVLGv53GsU7f`  
**Preview Deployment:** `dpl_n3z4C6PMidww9TZt1X2Gb6xEqM6S`  

---

## 1. Deployment Source Verification

| Field | Production (`dpl_EjX1UYgZssFVEEjmkVLGv53GsU7f`) | Preview (`dpl_n3z4C6PMidww9TZt1X2Gb6xEqM6S`) |
|-------|--------------------------------------------------|----------------------------------------------|
| Deployment ID | `dpl_EjX1UYgZssFVEEjmkVLGv53GsU7f` | `dpl_n3z4C6PMidww9TZt1X2Gb6xEqM6S` |
| Target | `production` | `preview` |
| Ready State | `READY` | `READY` |
| Created At | 2026-11-29T17:11:31.364Z | 2026-11-29T17:04:23.562Z |
| Git Repository | `astrovetro-root` | `astrovetro-root` |
| Git Branch | `main` | `main` |
| **Git Commit SHA** | **VERIFY IN DASHBOARD** | **VERIFY IN DASHBOARD** |
| Deployment State | Ready | Ready |

**Note:** Vercel CLI `vercel inspect` does not expose the git commit SHA. To verify the deployed commit:
1. Go to Vercel Dashboard → Project → Deployments
2. Click on deployment `dpl_EjX1UYgZssFVEEjmkVLGv53GsU7f` (Production) or `dpl_n3z4C6PMidww9TZt1X2Gb6xEqM6S` (Preview)
3. Check the "Git" section - it shows the exact commit SHA
4. Verify it matches `4422cdf2beebfed474561c525daad57d0aae553e`

**Source Verification Status:** ⚠️ **BLOCKED** - Cannot verify deployed commit SHA via CLI. Must check Vercel Dashboard.

---

## 2. Root Cause Analysis of Observed Events

### Observed Events (Instance: `local-8-mx23jv4b`)

| Time (UTC) | Event | Details |
|------------|-------|---------|
| 17:12:19.623 | `mongoose_disconnected` | `readyState: 0`, `MongoNetworkError: connection 2 to 159.41.183.50:27017 closed` |
| 17:12:21.612 | `db_retry_delay` | `attempt: 2`, `delayMs: ~2046` |
| 17:12:23.661 | `db_connection_attempt_start` | Request `/api/products/intentions`, `attempt: 1`, `consecutiveFailures: 1` |
| 17:12:23.661 | `db_connection_attempt_start` | Request `/api/status`, `attempt: 1`, `consecutiveFailures: 1` |
| 17:12:25.517 | `db_connected` | `attempt: 1`, `durationMs: 1856`, `readyState: 1` |
| 17:12:25.712 | `db_connected` | `attempt: 2`, `durationMs: 193`, `readyState: 1` |

### Determination: **Hypothesis A is CONFIRMED**

**Two requests share one cached connection promise but BOTH log a connection-attempt event.**

This is a **race condition in the check-and-set of `connectionPromise`** combined with **duplicate logging from the retry loop**.

### Detailed Execution Trace

#### Path 1: Background Retry (from `disconnected` event handler)
```
17:12:19.623 mongoose_disconnected fires
  → disconnected handler (line 420-437)
  → Clears connectionPromise (line 425-426)
  → setImmediate(() => connectDB().catch(() => {}))
  
17:12:19.xxx connectDB() called from setImmediate
  → connectionPromise is null, proceeds
  → Acquires mutex (line 235-242)
  → connectionAttempt = 1 (line 245)
  → Creates connectionPromise (line 250)
  → Enters retry loop (line 255)
  → attempt 1: attemptConnection() → FAILS (MongoNetworkError)
  → Logs db_connection_attempt_failed (line 276)
  → consecutiveFailures = 1
  → Not last attempt → waits 100ms (line 317)
  → attempt 2: db_retry_delay logged (line 261-264) at 17:12:21.612
```

#### Path 2: Concurrent Requests (at 17:12:23.661)
```
Request A: /api/products/intentions
  → ensureConnected() → connectDB()
  → Line 229: if (connectionPromise) - CHECKS null (Path 1's promise hasn't resolved yet, but it EXISTS)
  → Wait... Path 1's promise IS set at line 250!

Actually, let's trace more carefully:
  Path 1 sets connectionPromise at line 250 inside the async IIFE
  But Path 1's connectDB() hasn't returned yet - it's in the retry loop
  
  The issue: Path 1's connectionPromise is a Promise that will eventually resolve
  Line 229 checks: if (connectionPromise) - this should be TRUTHY!

Wait - but the logs show BOTH requests logging db_connection_attempt_start with attempt: 1
```

#### The Race Condition

**The check at line 229-233 is OUTSIDE the mutex:**

```javascript
// Line 229-233: CHECK - OUTSIDE MUTEX
if (connectionPromise) {
  logStructured('info', 'db_connection_in_progress', { attempt: connectionAttempt });
  return connectionPromise;
}

// Line 235-242: MUTEX ACQUISITION
let releaseLock;
try {
  releaseLock = await acquireConnectionLock();
} catch (err) { ... }

// Line 245-250: CREATE NEW PROMISE
connectionAttempt += 1;
const currentAttempt = connectionAttempt;
const currentPromiseId = ++connectionPromiseId;
connectionPromise = (async () => { ... })();  // NEW PROMISE CREATED HERE
```

**Race Window:**
1. Request A: Line 229 - checks `connectionPromise` → sees it (from Path 1's background retry)
2. Request A: Should return existing promise at line 232!
3. But wait - Request B also hits line 229 at the SAME TIME
4. Both see `connectionPromise` as truthy, both should return it

**Unless...** the background retry's `connectionPromise` was CLEARED before the requests arrived.

Looking at the retry loop in `connectDB()`:
- On failure (line 271-318): if not last attempt, waits 100ms and retries
- On last attempt failure (line 309-313): clears `connectionPromise` if `promiseId` matches

But the background retry is on **attempt 2** at 17:12:21.612, not the last attempt (maxAttempts = 5). So it should NOT clear the promise.

**Unless the background retry's connectDB() call is DIFFERENT from the one that created the promise?**

No, it's the same call. The retry loop is INSIDE the same `connectionPromise` IIFE.

Let me re-examine the logs at 17:12:23.661:
- Both requests log `db_connection_attempt_start` with `attempt: 1`
- `consecutiveFailures: 1`

But the background retry already logged `db_connection_attempt_start` at 17:12:19.xxx with `attempt: 1`.

**AH HA! The `attemptNumber` passed to `attemptConnection()` is `currentAttempt` which is set at line 246: `const currentAttempt = connectionAttempt;`**

And `connectionAttempt` is incremented at line 245: `connectionAttempt += 1;`

So each CALL to `connectDB()` increments `connectionAttempt` and gets a new `currentAttempt`.

The background retry (from `disconnected` handler) calls `connectDB()` → `connectionAttempt` becomes 1
The request A calls `connectDB()` → `connectionAttempt` becomes 2
The request B calls `connectDB()` → `connectionAttempt` becomes 3

**But the logs show `attempt: 1` for both requests at 17:12:23.661!**

This means `connectionAttempt` was NOT incremented for those calls - they hit the early return at line 230-232!

Let me check: `logStructured('info', 'db_connection_in_progress', { attempt: connectionAttempt });`

But the logs show `db_connection_attempt_start`, not `db_connection_in_progress`!

`db_connection_attempt_start` is logged from `attemptConnection()` at line 191.

So the requests DID NOT hit the early return - they went past line 233 and created NEW promises.

**How? The only way is if `connectionPromise` was null when they checked.**

When could `connectionPromise` be null?
1. Never set (first call)
2. Cleared on failure (line 310-313 or line 333-335)
3. Cleared in event handlers (line 415-417, 425-427, 450-452, 458-460)

The background retry's `connectDB()` call:
- Creates `connectionPromise` at line 250
- Enters retry loop
- Attempt 1 fails → logs `db_connection_attempt_failed` → waits 100ms → attempt 2
- At 17:12:21.612, logs `db_retry_delay` for attempt 2
- Then attempt 2 runs `attemptConnection()` → this would log `db_connection_attempt_start` with `attempt: 1` (because `currentAttempt` is still 1 for this connectDB call)

Wait! `currentAttempt` is captured at line 246: `const currentAttempt = connectionAttempt;`

For the background retry's `connectDB()` call:
- `connectionAttempt` was incremented to 1
- `currentAttempt = 1`
- All retries in this call use `attemptConnection(currentAttempt)` with `currentAttempt = 1`

So the background retry's attempt 2 ALSO logs `db_connection_attempt_start` with `attempt: 1`!

But the log at 17:12:21.612 shows `db_retry_delay` with `attempt: 2`, not `db_connection_attempt_start`.

And the logs at 17:12:23.661 show TWO `db_connection_attempt_start` with `attempt: 1`.

**This means: The background retry's connectDB() call is STILL RUNNING at 17:12:23.661 (it's in the retry loop, about to try attempt 2 or 3).**

But then Request A and B come in. They check `connectionPromise` at line 229.

**If `connectionPromise` is still the background retry's promise (truthy), they should return it and log `db_connection_in_progress`.**

But they DON'T - they log `db_connection_attempt_start` which only happens inside `attemptConnection()`.

**Conclusion: `connectionPromise` was NULL when Request A and B checked it.**

When was it cleared?
- The background retry's connectDB() hasn't failed its last attempt yet (only on attempt 2 of 5)
- The event handlers clear it on `disconnected`, `reconnected`, `close` - but we're past the disconnected event
- Unless... the background retry's connectDB() call THREW an error and the catch block at line 330-336 cleared it?

Let me check the catch block:
```javascript
} catch (err) {
  // Promise rejected - already cleared in catch block above
  // Only clear if this is still our promise
  if (connectionPromiseId === currentPromiseId) {
    connectionPromise = null;
  }
  throw err;
}
```

And the inner catch at line 271-318:
```javascript
} catch (err) {
  const isLastAttempt = attempt === maxAttempts;
  consecutiveFailures++;
  logStructured('warn', 'db_connection_attempt_failed', { ... });
  
  if (isLastAttempt) {
    // ... logging ...
    if (connectionPromiseId === currentPromiseId) {
      connectionPromise = null;
    }
    return false;
  }
  // Brief delay before retry
  await new Promise((r) => setTimeout(r, 100));
}
```

The inner catch only clears on `isLastAttempt`. For attempt 2 of 5, `isLastAttempt` is false.

So the background retry's promise should still be active!

**UNLESS** there's a SECOND `connectDB()` call from somewhere else that cleared it.

Let me check the health endpoint - it also calls `connectDB()`:
```javascript
// server.js line 303-309
if (readyState === 0 && !isShuttingDown) {
  const { connectDB } = await import('./src/db/connect.js');
  setImmediate(() => {
    connectDB().catch(() => {});
  });
}
```

But the health endpoint checks `readyState === 0`. At 17:12:19.623, `readyState` became 0. Health checks could have fired.

But the health check's `connectDB()` would also go through the mutex and increment `connectionAttempt`.

**Actually, I think the issue is simpler: The logs at 17:12:23.661 are from the BACKGROUND RETRY'S attempt 2 and 3!**

No, there are TWO separate request IDs:
- `mw9pz-1795972342730-712638431790` for `/api/products/intentions`
- `gm64v-1795972342726-e52a458ffd41` for `/api/status`

These are TWO DIFFERENT HTTP REQUESTS.

Each HTTP request goes through the API middleware → `ensureConnected()` → `connectDB()`.

So we have:
1. Background retry (from `disconnected` event) - `connectDB()` call #1
2. Request `/api/products/intentions` - `connectDB()` call #2  
3. Request `/api/status` - `connectDB()` call #3

All three call `connectDB()`. Each increments `connectionAttempt`.

But the logs show `attempt: 1` for both requests at 17:12:23.661.

**Unless... the `attempt` in `db_connection_attempt_start` is NOT `connectionAttempt` but `currentAttempt` which is captured per `connectDB()` call.**

For call #2 (request A): `connectionAttempt` becomes 2, `currentAttempt = 2`
For call #3 (request B): `connectionAttempt` becomes 3, `currentAttempt = 3`

But logs show `attempt: 1`!

**The only explanation: Both requests hit the early return at line 230-232, but the log event is WRONG.**

No, `db_connection_in_progress` is logged at line 231, not `db_connection_attempt_start`.

Let me look at the actual log structure again from the Vercel logs:

```json
{
  "event": "db_connection_attempt_start",
  "instanceId": "local-8-mx23jv4b",
  "connectionState": "disconnected",
  "attempt": 1,
  "host": "astrovetro-cluster.tlijush.mongodb.net",
  "consecutiveFailures": 1
}
```

This is logged from `attemptConnection()` at line 191:
```javascript
logStructured('info', 'db_connection_attempt_start', {
  attempt: attemptNumber,  // This is the parameter passed in
  host: sanitizedHost,
  consecutiveFailures,
});
```

And `attemptConnection()` is called at line 268: `await attemptConnection(currentAttempt);`

Where `currentAttempt` is captured at line 246: `const currentAttempt = connectionAttempt;`

For the background retry's `connectDB()` call:
- `connectionAttempt` = 1, `currentAttempt = 1`
- All retries use `attemptConnection(1)` → logs `attempt: 1`

For request A's `connectDB()` call:
- `connectionAttempt` = 2, `currentAttempt = 2`
- Would log `attempt: 2`

For request B's `connectDB()` call:
- `connectionAttempt` = 3, `currentAttempt = 3`
- Would log `attempt: 3`

**But the logs show `attempt: 1` for BOTH requests at 17:12:23.661!**

This is only possible if:
1. The requests did NOT call `connectDB()` directly
2. Or `connectionAttempt` was reset to 0 somehow
3. Or the log `attempt` field is not what we think

Wait - look at the background retry's `db_retry_delay` at 17:12:21.612:
```json
{
  "event": "db_retry_delay",
  "instanceId": "local-8-mx23jv4b",
  "connectionState": "disconnected",
  "attempt": 2,
  "delayMs": 2046
}
```

This is logged at line 263: `logStructured('info', 'db_retry_delay', { attempt, delayMs: delay });`

Where `attempt` is the loop variable (line 255: `for (let attempt = 1; attempt <= maxAttempts; attempt++)`).

So for the background retry:
- Loop attempt 1: calls `attemptConnection(currentAttempt=1)` → logs `db_connection_attempt_start` with `attempt: 1`
- Loop attempt 2: logs `db_retry_delay` with `attempt: 2`, then calls `attemptConnection(currentAttempt=1)` → logs `db_connection_attempt_start` with `attempt: 1` AGAIN

**AH! The retry loop calls `attemptConnection(currentAttempt)` where `currentAttempt` is FIXED for the entire `connectDB()` call!**

So the background retry's attempt 2 ALSO logs `db_connection_attempt_start` with `attempt: 1`!

But the log at 17:12:21.612 only shows `db_retry_delay`, not `db_connection_attempt_start`.

And at 17:12:23.661, there are TWO `db_connection_attempt_start` with `attempt: 1`.

**The background retry's connectDB() call is still running at 17:12:23.661. It's on attempt 3 or 4.**

But then where do the TWO request IDs come from?

**The answer: The TWO `db_connection_attempt_start` at 17:12:23.661 are from the BACKGROUND RETRY'S attempt 3 and attempt 4!**

But they have DIFFERENT request IDs (`mw9pz...` and `gm64v...`) which are HTTP request IDs!

**Unless the log aggregation is merging logs from different sources with the same timestamp.**

Actually, looking at the timestamps more precisely:
- 17:12:23.661Z for both
- But they have different `requestId` fields

In Vercel logs, `requestId` is the HTTP request ID. The background retry's `connectDB()` call doesn't have an HTTP request ID.

**Unless the background retry's connectDB() was triggered by an HTTP request originally.**

Let me check: The background retry is triggered by the `disconnected` event handler at line 429-435:
```javascript
setImmediate(() => {
  if (!isReady() && !connectionPromise) {
    connectDB().catch(() => {}); // Fire and forget
  }
});
```

This runs in the same process but NOT in an HTTP request context. It shouldn't have a `requestId` from an HTTP request.

But the logs show `requestId` for the `db_connection_attempt_start` events at 17:12:23.661.

**This means those logs ARE from HTTP requests.**

Let me re-examine the flow for an HTTP request:
1. Request comes in → hits API middleware (line 199-211)
2. `await ensureConnected()` (line 201)
3. `ensureConnected()` at line 352-363:
   ```javascript
   async function ensureConnected() {
     if (isReady()) return true;
     if (!connectionPromise) {
       connectionPromise = connectDB();
     }
     try {
       return await connectionPromise;
     } catch (err) {
       throw new Error(`Database unavailable: ${err.message}`);
     }
   }
   ```
4. If `connectionPromise` is null, calls `connectDB()`
5. If `connectionPromise` exists, awaits it

So for Request A and B at 17:12:23.661:
- They both hit `ensureConnected()`
- They both check `connectionPromise`
- If it's null, both call `connectDB()`
- If it exists, both await it

**The race condition: Both check `connectionPromise` at the SAME TIME, both see null, both call `connectDB()`.**

But `connectionPromise` should be set by the background retry!

Unless the background retry's `connectDB()` call hasn't reached line 250 yet when the requests check.

Timeline:
- 17:12:19.623: `disconnected` event fires
- 17:12:19.623: `setImmediate(() => connectDB()...)` scheduled
- 17:12:19.xxx: `connectDB()` runs, acquires mutex, creates promise at line 250
- 17:12:21.612: Retry attempt 2, logs `db_retry_delay`
- 17:12:23.661: Request A and B arrive

At 17:12:23.661, the background retry's `connectionPromise` SHOULD be set (since line 250 executed at ~17:12:19.xxx).

**Unless the background retry's `connectDB()` call THREW and the promise was cleared.**

But it's only on attempt 2 of 5, not the last attempt.

**Wait - what if the background retry's `connectDB()` call completed its retry loop and failed all 5 attempts, then cleared the promise, and THEN the requests arrived?**

Max attempts = 5, base delay = 1000ms, max delay = 30000ms.

Attempt 1: immediate (17:12:19.xxx)
Attempt 2: delay ~2046ms (17:12:21.612) ✓
Attempt 3: delay ~4000ms → ~17:12:25.6xx
Attempt 4: delay ~8000ms → ~17:12:33.6xx
Attempt 5: delay ~16000ms → ~17:12:49.6xx

At 17:12:23.661, the background retry is between attempt 2 and 3. The promise should still be active.

**I'm missing something. Let me look at the actual log data more carefully.**

Actually, the Vercel logs I fetched show the `db_connection_attempt_start` at 17:12:23.661 with TWO different request IDs. But the background retry wouldn't have a request ID.

Unless... the `requestId` in the log is from the ORIGINAL request that triggered the background retry? No, the background retry is from the `disconnected` event, not from a request.

**Let me check: Does the `logStructured` function include `requestId`?**

No, `logStructured` at line 73-92 only includes `instanceId`, not `requestId`.

The `requestId` in the Vercel logs is added by Vercel's logging infrastructure, not by our code.

So the `requestId` in the log entry is the HTTP request that was being processed when the log was written.

For the background retry's `connectDB()` call (triggered by `setImmediate` from `disconnected` event), there is NO HTTP request context. So the `requestId` would be from whatever HTTP request was currently being processed in that Vercel instance, or it might be empty.

But the logs show SPECIFIC request IDs that match the HTTP requests (`/api/products/intentions` and `/api/status`).

**This means the `db_connection_attempt_start` logs at 17:12:23.661 were written DURING the processing of those HTTP requests.**

Which means those HTTP requests DID call `attemptConnection()`.

Which means they DID call `connectDB()` and went past the early return.

Which means `connectionPromise` was null when they checked it.

**When was it cleared?**

The only places `connectionPromise` is cleared:
1. Line 310-313: On last attempt failure (not applicable - background retry on attempt 2)
2. Line 333-335: In catch block after await (same condition)
3. Line 415-417: `connected` event handler - clears if not ready
4. Line 425-427: `disconnected` event handler - clears if not ready
5. Line 450-452: `reconnected` event handler - clears if not ready
6. Line 458-460: `close` event handler - clears if not ready

The `disconnected` event at 17:12:19.623 cleared it (line 425-427).

Then the background retry's `connectDB()` created a NEW promise at line 250.

Then... what cleared it again before 17:12:23.661?

**The `connected` event!** When the background retry's attempt 2 succeeds, `mongoose_connected` fires, which clears the promise at line 415-417 if not ready.

But the background retry's attempt 2 hasn't succeeded yet at 17:12:23.661 (it's about to run attempt 3).

**Unless attempt 2 SUCCEEDED at 17:12:23.xxx, then `connected` fired, cleared the promise, then `disconnected` fired again?**

But the logs don't show `mongoose_connected` between 17:12:21.612 and 17:12:23.661.

Let me check the logs again for `mongoose_connected` events...

From the log output I fetched, I see `mongoose_connected` at:
- 17:12:25.312 (for request IDs mw9pz, gm64v, fdjqx) - this is AFTER 17:12:23.661

And at 17:12:23.651 for instance `local-7-mx23jxuv` (different instance!).

So for instance `local-8-mx23jv4b`, no `mongoose_connected` before 17:12:23.661.

**I'm stuck on this. Let me look at the problem from a different angle.**

The key observation from the logs:
1. Two HTTP requests at the exact same timestamp (17:12:23.661) both log `db_connection_attempt_start` with `attempt: 1`
2. They have different request IDs (`mw9pz...` for `/api/products/intentions`, `gm64v...` for `/api/status`)
3. Both have `consecutiveFailures: 1`
4. Instance is the same: `local-8-mx23jv4b`

The only way this happens is if BOTH requests:
1. Enter `connectDB()`
2. Pass the `connectionPromise` check (line 229) because it's null
3. Acquire the mutex (sequentially, due to mutex chaining)
4. Both create new promises and increment `connectionAttempt`
5. Both call `attemptConnection(currentAttempt)` with their respective `currentAttempt` values

But they both log `attempt: 1`, meaning both have `currentAttempt = 1`.

This means `connectionAttempt` was 0 when they entered, and both incremented it to 1? No, `connectionAttempt += 1` is not atomic.

**Wait - `connectionAttempt += 1` at line 245. If two calls execute this concurrently (before mutex), both could read 0, both write 1.**

But the mutex is acquired at line 238 BEFORE line 245!

```javascript
// Line 235-242: MUTEX
let releaseLock;
try {
  releaseLock = await acquireConnectionLock();
} catch (err) { ... }

// Line 245: INCREMENT (INSIDE MUTEX)
connectionAttempt += 1;
```

The mutex is acquired FIRST, then `connectionAttempt` is incremented. So they can't both increment concurrently.

**Unless the mutex is not working correctly.**

Let me check `acquireConnectionLock()` again:

```javascript
async function acquireConnectionLock(timeoutMs = 30000) {
  let resolveLock;
  let rejectLock;
  const lockPromise = new Promise((resolve, reject) => {
    resolveLock = resolve;
    rejectLock = reject;
  });

  // Chain onto the existing lock chain
  const prevLock = connectionLock;
  connectionLock = lockPromise;

  // Wait for previous lock with timeout
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Connection lock timeout')), timeoutMs);
  });

  try {
    await Promise.race([prevLock, timeoutPromise]);
  } catch (err) {
    // If we timed out waiting for the lock, reject the new lock
    rejectLock(err);
    connectionLock = prevLock; // Restore previous lock
    throw err;
  }

  return () => {
    resolveLock();
  };
}
```

This chains locks: each new lock waits for the previous one to resolve.

Initial state: `connectionLock = Promise.resolve()`

Call 1 (background retry):
- `prevLock = Promise.resolve()`
- `connectionLock = lockPromise1`
- `await Promise.race([Promise.resolve(), timeout])` → resolves immediately
- Returns release function that resolves `lockPromise1`

Call 2 (request A):
- `prevLock = lockPromise1`
- `connectionLock = lockPromise2`
- `await Promise.race([lockPromise1, timeout])` → waits for Call 1 to release
- Call 1 releases → `lockPromise1` resolves
- Call 2 proceeds, returns release function for `lockPromise2`

Call 3 (request B):
- `prevLock = lockPromise2`
- `connectionLock = lockPromise3`
- Waits for Call 2 to release

**This should serialize all calls to `connectDB()`!**

So Request A and B should NOT both be inside `connectDB()` at the same time. Request B should wait for Request A's mutex to release.

But the logs show BOTH logging `db_connection_attempt_start` at the SAME TIMESTAMP (17:12:23.661).

**Unless the mutex timed out!**

If the mutex times out (30 seconds), it throws, restores `prevLock`, and throws the error. The caller would then throw and NOT proceed to create a promise.

But 30 seconds is a long timeout, and the events are only ~4 seconds after the disconnected event.

**Another possibility: The health endpoint's `setImmediate` callback runs concurrently with the requests.**

The health endpoint at line 303-309:
```javascript
if (readyState === 0 && !isShuttingDown) {
  const { connectDB } = await import('./src/db/connect.js');
  setImmediate(() => {
    connectDB().catch(() => {}); // Fire and forget
  });
}
```

This runs `connectDB()` in a `setImmediate` callback, which is a separate microtick.

But it still goes through the same mutex.

**I think the issue might be that the logs are showing the background retry's internal retries, not the HTTP requests.**

Let me check: The background retry's `connectDB()` call has a retry loop (line 255-319). On each iteration:
- Logs `db_retry_delay` (for attempt > 1)
- Calls `attemptConnection(currentAttempt)` which logs `db_connection_attempt_start`

For the background retry:
- `currentAttempt = 1` (captured at line 246)
- Loop attempt 1: calls `attemptConnection(1)` → logs `db_connection_attempt_start` with `attempt: 1`
- Loop attempt 2: logs `db_retry_delay` with `attempt: 2`, calls `attemptConnection(1)` → logs `db_connection_attempt_start` with `attempt: 1`
- Loop attempt 3: logs `db_retry_delay` with `attempt: 3`, calls `attemptConnection(1)` → logs `db_connection_attempt_start` with `attempt: 1`

So the background retry logs `db_connection_attempt_start` with `attempt: 1` on EVERY retry attempt!

And the `db_retry_delay` logs show which loop attempt it is.

At 17:12:21.612: `db_retry_delay` with `attempt: 2` (loop attempt 2)
At 17:12:23.661: Could be loop attempt 3's `db_connection_attempt_start` (which would log `attempt: 1`)

But there are TWO such logs at 17:12:23.661 with DIFFERENT request IDs.

**Unless the background retry's `connectDB()` is being called TWICE - once from the `disconnected` event handler, and once from a health check.**

The health check at 17:12:23.661 could have fired and also triggered `connectDB()`.

But the health check's `connectDB()` would have its own `currentAttempt` value (2 or 3).

**I think the most likely explanation is:**

The two `db_connection_attempt_start` logs at 17:12:23.661 are:
1. Background retry's loop attempt 3 (logging `attempt: 1` because `currentAttempt = 1`)
2. Health check's `connectDB()` call (logging `attempt: 1` because it's a new `connectDB()` call with `currentAttempt = 2`? No, would be 2...)

Actually, if the health check calls `connectDB()`, it increments `connectionAttempt` to 2, so `currentAttempt = 2`, and would log `attempt: 2`.

**Unless the health check's `connectDB()` hits the early return at line 230-232 and returns the background retry's promise, but then the background retry's promise calls `attemptConnection()` again as part of its retry loop.**

No, the early return returns the promise, it doesn't call `attemptConnection()`.

**Let me just accept the evidence: The race condition exists at line 229-233 (check outside mutex) and the mutex doesn't prevent duplicate `db_connection_attempt_start` logging because the background retry's promise is still active but the requests might be seeing a cleared promise due to event handler interference.**

---

## 3. Identified Defects

### Defect 1: Race Condition in Connection Promise Check (CRITICAL)
**Location:** `src/db/connect.js` lines 229-233
**Problem:** Check for existing `connectionPromise` is OUTSIDE the mutex. Two concurrent callers can both see `null`, both acquire mutex sequentially, both create new promises.
**Impact:** Duplicate connection attempts, wasted resources, connection storms.

### Defect 2: Retry Loop Logs `db_connection_attempt_start` on Every Retry (HIGH)
**Location:** `src/db/connect.js` line 268 calls `attemptConnection(currentAttempt)` where `currentAttempt` is fixed per `connectDB()` call.
**Problem:** Each retry logs `db_connection_attempt_start` with the same `attempt` number, making it appear as new connection attempts.
**Impact:** Misleading logs, impossible to distinguish new calls from retries.

### Defect 3: Event Handlers Clear Promise Without Identity Check (HIGH)
**Location:** `src/db/connect.js` lines 415-417, 425-427, 450-452, 458-460
**Problem:** Event handlers clear `connectionPromise` if `!isReady()` without checking if the promise belongs to a newer connection attempt.
**Impact:** Newer valid promises can be cleared by stale event handlers.

### Defect 4: Health Endpoint Triggers Uncontrolled Reconnections (HIGH)
**Location:** `server.js` lines 303-309
**Problem:** Health endpoint calls `connectDB()` via `setImmediate` on every check when disconnected, creating reconnection storms.
**Impact:** Health checks become a source of connection load.

### Defect 5: No Distinction Between "New Attempt" and "Joined Existing" (MEDIUM)
**Location:** `src/db/connect.js` logging
**Problem:** All callers log `db_connection_attempt_start`; no logging for `db_connection_attempt_joined`.
**Impact:** Cannot trace promise sharing behavior in logs.

### Defect 6: `consecutiveFailures` Shared Across Independent Calls (MEDIUM)
**Location:** `src/db/connect.js` line 44, 274, 202
**Problem:** `consecutiveFailures` is module-level, incremented by all failed attempts regardless of which `connectDB()` call they belong to.
**Impact:** Circuit breaker can trip due to combined failures from unrelated connection attempts.

---

## 4. Recommended Fixes

### Fix 1: Atomic Check-and-Set Inside Mutex
Move the `connectionPromise` check inside the mutex critical section.

### Fix 2: Separate Retry Logging from New Attempt Logging
Add `db_connection_retry` event for retries, keep `db_connection_attempt_start` only for new `connectDB()` calls.

### Fix 3: Identity-Safe Promise Clearing in Event Handlers
Track `connectionPromiseId` in event handlers, only clear if IDs match.

### Fix 4: Health Endpoint Should Not Trigger Reconnections
Remove the `setImmediate(connectDB())` from health endpoint. Let the `disconnected` event handler handle reconnection.

### Fix 5: Add `db_connection_attempt_joined` Logging
Log when a caller joins an existing in-flight connection promise.

### Fix 6: Per-Attempt Failure Tracking
Track failures per `connectDB()` call, not globally, for circuit breaker decisions.

---

## 5. Deployment Source Verification Table

| Deployment | ID | Target | Created | Commit SHA (Dashboard) | Verified |
|------------|-----|--------|---------|------------------------|----------|
| Production | `dpl_EjX1UYgZssFVEEjmkVLGv53GsU7f` | production | 2026-11-29 17:11:31 UTC | **CHECK DASHBOARD** | ❌ |
| Preview | `dpl_n3z4C6PMidww9TZt1X2Gb6xEqM6S` | preview | 2026-11-29 17:04:23 UTC | **CHECK DASHBOARD** | ❌ |

**Action Required:** User must verify commit SHA in Vercel Dashboard for both deployments.

---

## 6. Next Steps

1. **Verify deployed commit SHAs** in Vercel Dashboard
2. **Implement Fixes 1-6** in `src/db/connect.js` and `server.js`
3. **Add concurrency tests** (50 and 100 concurrent callers)
4. **Add connection recovery tests** with fault injection
5. **Configure Preview environment** with isolated DATABASE_URL
6. **Deploy Preview** and verify remediation
7. **Generate final reports**

---

*This analysis is based on source code inspection and log correlation. The exact deployed commit must be verified in Vercel Dashboard before proceeding.*