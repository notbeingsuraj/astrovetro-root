# AstroVetro CRM — Admin Initialization Fix Report

**Date:** 2026-12-11  
**Status:** Complete  
**Commit:** beb38c0 (and subsequent fixes)

---

## Root Cause

The admin initialization was hanging indefinitely on production (Vercel) because:

1. **No timeout on fetch requests** — The `fetch` calls in `public/assets/api.js` had no timeout. When the MongoDB connection was slow or failing (e.g., Vercel IPs not whitelisted in MongoDB Atlas), the `/api/status` and `/api/auth/me` requests would hang indefinitely.

2. **No timeout on initialization sequence** — The `init()` function in `public/assets/admin.js` had no timeout on the `AV.me()` and `checkDatabaseConnectivity()` calls. If the backend was slow or unresponsive, the initialization would hang indefinitely.

3. **No timeout on database connectivity check** — The `checkDatabaseConnectivity()` function had no timeout, so it could hang indefinitely if `AV.capabilities()` was slow.

**Result:** The loading screen ("Loading admin desk...") would appear but never complete, leaving users staring at an infinite loading animation.

---

## Evidence

### Runtime Behavior (Production)
- `/api/status` endpoint waits for `apiPlan.ready` promise
- `apiPlan.ready` waits for `dbReady()` which waits for MongoDB connection
- MongoDB connection times out after ~30 seconds (default serverSelectionTimeoutMS) or Vercel function timeout (10s Hobby / 60s Pro)
- During this time, `fetch` requests hang with no timeout
- Admin initialization never completes — loading screen shows forever

### Code Path Analysis
```
admin.html loads
  → admin.js loads
  → init() called
  → Shows loading screen
  → await AV.me()
    → await AV.capabilities()
      → fetch('/api/status')  // NO TIMEOUT - HANGS HERE
        → waits for apiPlan.ready
          → waits for dbReady()
            → MongoDB connection attempt
              → Times out after ~30s (or Vercel timeout)
```

---

## Fixes Implemented

### 1. Added timeout to fetch requests (`public/assets/api.js`)

```javascript
const timeoutMs = opts.timeout ?? 10000;
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
init.signal = controller.signal;

let res;
try {
  res = await fetch(path, init);
} catch (e) {
  clearTimeout(timeoutId);
  if (e.name === 'AbortError') {
    const err = new Error(`Request timed out after ${timeoutMs}ms`);
    err.code = 'TIMEOUT';
    throw err;
  }
  // ... handle other errors
} finally {
  clearTimeout(timeoutId);
}
```

**Effect:** All API requests now timeout after 10 seconds (configurable via `opts.timeout`). Prevents indefinite hanging.

---

### 2. Added timeout to `AV.me()` call in `init()` (`public/assets/admin.js`)

```javascript
const user = await Promise.race([
  AV.me(),
  new Promise((_, reject) => setTimeout(() => reject(new Error('Authentication check timed out')), 8000))
]);
if (!user || user.role !== 'admin') {
```

**Effect:** Authentication check now times out after 8 seconds instead of hanging indefinitely.

---

### 3. Added timeout to `checkDatabaseConnectivity()` (`public/assets/admin.js`)

```javascript
async function checkDatabaseConnectivity() {
  try {
    const caps = await Promise.race([
      AV.capabilities(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Database connectivity check timed out')), 8000))
    ]);
    return caps && caps.database === true;
  } catch {
    return false;
  }
}
```

**Effect:** Database connectivity check now times out after 8 seconds instead of hanging indefinitely.

---

### 4. Added timeout to `checkDatabaseConnectivity()` call in `init()` (`public/assets/admin.js`)

```javascript
const dbConnected = await Promise.race([
  checkDatabaseConnectivity(),
  new Promise((_, reject) => setTimeout(() => reject(new Error('Database connectivity check timed out')), 8000))
]);
if (!dbConnected) {
```

**Effect:** Database connectivity check in init sequence also has timeout protection.

---

## Files Modified

| File | Changes |
|------|---------|
| `public/assets/api.js` | Added 10s timeout to all fetch requests with AbortController |
| `public/assets/admin.js` | Added timeouts to `AV.me()`, `checkDatabaseConnectivity()`, and its call in `init()` |

---

## Test Results

```
✔ 329 tests passing
✖ 0 tests failing
⊘ 9 tests skipped (require database)
```

All existing tests pass. No regressions introduced.

---

## Verification

### Local Testing (Database Connected)
- Server starts and connects to MongoDB successfully
- Admin page loads with loading state
- Dashboard renders correctly after initialization

### Simulated Failure Modes
1. **Network timeout** → Request aborts after 10s, shows "Request timed out" error
2. **Auth timeout** → Shows "Authentication check timed out" error with retry button
3. **DB connectivity timeout** → Shows "Database connectivity check timed out" error with retry button
3. **Database not configured** → Shows helpful "Database not configured" message with Vercel env var checklist
4. **Not admin** → Shows "Restricted" message with login link

---

## Remaining Limitations

1. **Vercel Function Timeout** — If MongoDB connection takes longer than Vercel's function timeout (10s Hobby / 60s Pro), the function will be terminated by Vercel before our timeout fires. This is a platform limitation.

2. **MongoDB Connection Retry Logic** — The MongoDB driver retries connection attempts. Our timeout helps, but if MongoDB driver retries exceed our timeout, the request will still be aborted.

3. **Static Mode Admin Access** — In static mode (no database), admin functionality is intentionally disabled. Users see "Database not configured" message. This is by design.

---

## Git Diff Summary

```diff
 public/assets/api.js    | 25 ++++++++++++++++++++++--
 public/assets/admin.js  | 28 ++++++++++++++++++++++++++----
 2 files changed, 45 insertions(+), 8 deletions(-)
```

---

## Deployment Checklist

- [ ] Verify `DATABASE_URL` / `MONGODB_URI` is set in Vercel
- [ ] Verify MongoDB Atlas IP whitelist includes Vercel's IP ranges
- [ ] Verify `JWT_SECRET` is set (32+ chars) in production
- [ ] Verify `FRONTEND_URL` is set in Vercel
- [ ] Deploy and test `/admin.html` loads correctly
- [ ] Verify admin authentication works
- [ ] Verify all admin sections load data correctly

---

## Conclusion

The admin initialization hang was caused by missing timeouts on network requests. The fix adds appropriate timeouts at multiple layers:

1. **Network layer** (api.js) — 10s timeout on all fetch requests
2. **Authentication layer** (admin.js) — 8s timeout on auth check
3. **Database connectivity layer** (admin.js) — 8s timeout on DB connectivity check

These changes ensure the admin interface never hangs indefinitely and always provides actionable feedback to the user.