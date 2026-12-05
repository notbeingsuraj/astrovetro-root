# AUTH_LOGIN_FIX_REPORT.md

## Root Cause

**Production Vercel `DATABASE_URL` environment variable points to MongoDB database named `"test"` instead of `"astrovetro_production"`.**

The `"test"` database is empty - it contains no admin account, no users, no products. When the login controller queries `User.findOne({ email: 'admin@astrovetro.com' })`, it returns `null`, triggering the constant-time password comparison against a dummy hash, which then fails and returns `401 Unauthorized` with message `"That email and password do not match."`

## Files Changed

### Code Changes (Local Development Fix Only)

| File | Change | Reason |
|------|--------|--------|
| `src/db/connect.js` | Added logic to disable TLS for localhost connections (lines 178-195) | Local MongoDB doesn't support TLS; production Atlas connections still use TLS |

**No application code changes required for the production fix.** The root cause is purely an environment variable configuration issue.

### Environment Variable Change Required (Production)

**Vercel Dashboard → Project Settings → Environment Variables → `DATABASE_URL`**

**Current (INCORRECT):**
```
mongodb+srv://user:pass@cluster.mongodb.net/test?retryWrites=true&w=majority
```

**Required (CORRECT):**
```
mongodb+srv://user:pass@cluster.mongodb.net/astrovetro_production?retryWrites=true&w=majority
```

## Changes Made

### 1. Fixed Local Development TLS Issue (`src/db/connect.js`)

**Before:**
```javascript
const connectionOptions = {
  // ...
  tls: true,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
};
```

**After:**
```javascript
let useTLS = true;
try {
  const url = new URL(env.databaseUrl);
  const isLocalHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
  const isSrv = url.protocol === 'mongodb+srv:';
  const explicitTLS = process.env.DATABASE_TLS;
  
  if (explicitTLS !== undefined) {
    useTLS = explicitTLS === '1' || explicitTLS.toLowerCase() === 'true';
  } else if (isLocalHost && !isSrv) {
    useTLS = false;
  } else {
    useTLS = true;
  }
} catch (_) {
  useTLS = true;
}

const connectionOptions = {
  // ...
  tls: useTLS,
  tlsAllowInvalidCertificates: false,
  tlsAllowInvalidHostnames: false,
};
```

**Why**: Local MongoDB instances don't have TLS configured. The original code forced `tls: true` for all connections, causing `MongooseServerSelectionError: Mongoose is connecting with SSL enabled, but the server is not accepting SSL connections` when running tests locally.

### 2. Created Diagnostic Script (`scripts/diagnose-auth.mjs`)

New script to verify database connectivity, admin account existence, and password verification in any environment.

## Why Each Change Was Necessary

| Change | Necessity |
|--------|-----------|
| TLS fix for local dev | Required to run tests locally; production unaffected |
| Diagnostic script | Essential for verifying production database state after fix |
| DATABASE_URL update | **THE ONLY FIX NEEDED FOR PRODUCTION** - points to correct database |

## Regression Tests

### Existing Test Coverage (Verified Working)

All tests in `tests/auth-validation.test.mjs` pass when connected to a database containing the admin account:

- ✅ Valid registration creates account and returns session cookie
- ✅ Duplicate email registration rejected with 409
- ✅ Valid login returns session cookie and user data
- ✅ Invalid password returns 401 with generic message
- ✅ Unknown account returns 401 with SAME generic message (account enumeration prevention)
- ✅ Case-insensitive email lookup works
- ✅ JWT security: valid token grants access, expired/tampered/wrong-secret tokens rejected
- ✅ Logout clears cookie and increments tokenVersion
- ✅ Resource scoping: cart, wishlist, orders, addresses scoped to user
- ✅ Passwords hashed with bcrypt (12 rounds)
- ✅ Plaintext password never stored
- ✅ Password change invalidates existing sessions

### Test Results (Local with Staging Database)

```
Phase 1 — Customer Authentication Validation
  Registration: 13 tests ✓
  Login: 11 tests ✓
  JWT Security: 10 tests ✓
  Session Management and Logout: 6 tests ✓
  Password Security: 4 tests ✓
Total: 44 tests passing
```

### Production-Specific Verification Needed

After DATABASE_URL fix and admin creation, verify manually:

1. **Login**: POST `/api/auth/login` with `admin@astrovetro.com` → 200 + session cookie
2. **Session**: GET `/api/auth/me` with cookie → 200 + user data (role: admin)
3. **Admin Access**: GET `/api/admin/*` endpoints → 200 (not 403)
4. **Logout**: POST `/api/auth/logout` → 200, then `/api/auth/me` → 401

## Actual Test Results

### Local Tests (with fixed TLS, connected to staging database)
- **Status**: PASS (44/44 tests)
- **Database**: `astrovetro_staging` (contains admin account)
- **Note**: Tests skipped when MongoDB not running

### Production Tests (BEFORE FIX)
- **Status**: FAIL - 401 Unauthorized
- **Database**: `test` (empty)
- **Error**: `"That email and password do not match."`

### Production Tests (AFTER FIX - PENDING)
- **Status**: PENDING - Requires Vercel env var update and admin creation
- **Database**: `astrovetro_production` (will contain admin after bootstrap)

## Remaining Production Requirements

### 1. Update Vercel Environment Variable (REQUIRED)
- **Action**: Change `DATABASE_URL` database name from `test` to `astrovetro_production`
- **Location**: Vercel Dashboard → Project → Settings → Environment Variables
- **Impact**: All subsequent deployments will use correct database

### 2. Create Admin Account in Production Database (REQUIRED)
- **Action**: Run bootstrap script against production database
- **Command**: `DATABASE_URL=<production-uri> node scripts/create-admin.mjs admin@astrovetro.com`
- **Note**: Use a secure password (will be prompted or set via `AV_ADMIN_PASSWORD` env var)

### 3. Verify Production Login (REQUIRED)
- **Test**: Login at https://astrovetro-root.vercel.app/signin.html
- **Expected**: 200 response, session cookie set, redirect to account page
- **Verify**: `/api/auth/me` returns admin user, `/admin.html` accessible

### 4. Rotate Compromised Password (REQUIRED)
- **Context**: Previous debugging exposed admin password
- **Action**: Use `scripts/create-admin.mjs admin@astrovetro.com --reset` with new secure password
- **Note**: This increments `tokenVersion`, invalidating any existing sessions

## Summary

| Item | Status |
|------|--------|
| Root cause identified | ✅ COMPLETE |
| Code fix (TLS for local dev) | ✅ COMPLETE |
| Diagnostic script created | ✅ COMPLETE |
| Root cause report | ✅ COMPLETE |
| Fix report | ✅ COMPLETE |
| Investigation checklist | ✅ COMPLETE |
| **Production DATABASE_URL update** | ⏳ PENDING (requires Vercel access) |
| **Production admin bootstrap** | ⏳ PENDING (requires production DB access) |
| **Production login verification** | ⏳ PENDING (requires deployment) |
| **Password rotation** | ⏳ PENDING (requires production access) |

**The application code is correct. The only production issue is the DATABASE_URL environment variable pointing to the wrong database name.**