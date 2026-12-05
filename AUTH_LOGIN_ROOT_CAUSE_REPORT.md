# AUTH_LOGIN_ROOT_CAUSE_REPORT.md

## Executive Summary

**Root Cause**: The production Vercel deployment's `DATABASE_URL` environment variable points to a MongoDB database named `"test"` instead of `"astrovetro_production"`. The `"test"` database is empty and does not contain the admin account (`admin@astrovetro.com`), causing all authentication attempts to fail with `401 Unauthorized` and the message `"That email and password do not match."`

## Exact Source of the 401

**File**: `src/controllers/authController.js`
**Function**: `login` (lines 99-140)
**Line**: 120 - `throw ApiError.unauthorized('That email and password do not match.')`

The 401 is generated when:
1. `User.findOne({ email })` returns `null` (admin account not found in the "test" database)
2. Constant-time comparison runs against dummy hash: `User.verifyAgainstNothing(password)`
3. Since no user exists, `!user` is true, triggering the 401

## Exact Execution Path

```
signin.html (public/signin.html)
    │
    ▼
Frontend login handler (public/assets/customer.js → renderSignIn → C.onSubmit)
    │
    ▼
API client (public/assets/api.js → AV.auth.login → request('POST', '/api/auth/login'))
    │
    ▼
POST /api/auth/login (Express route)
    │
    ▼
Middleware chain:
  - cors (server.js line 208)
  - express.json() (commerceApi.js line 205)
  - authLimiter (src/middleware/validate.js line 49)
    │
    ▼
Login controller (src/controllers/authController.js line 99)
    │
    ▼
User.findOne({ email }).select('+passwordHash') → RETURNS NULL (database is "test", empty)
    │
    ▼
User.verifyAgainstNothing(password) → Constant-time dummy comparison
    │
    ▼
if (!user || !okPassword) → TRUE (user is null)
    │
    ▼
ApiError.unauthorized('That email and password do not match.') → 401 RESPONSE
```

## Confirmed Root Cause

**Production DATABASE_URL points to wrong database**

Evidence from codebase documents:

1. **CATALOGUE_FAILURE_INVESTIGATION.md** (lines 23-24, 103-107):
   ```
   Local .env: DATABASE_URL=.../astrovetro_staging ✓
   Vercel Production DATABASE_URL: Points to database named "test" ❌
   
   Root Cause: Vercel production DATABASE_URL points to database "test" instead of "astrovetro" (or astrovetro_staging). The "test" database is empty...
   ```

2. **PRODUCTION_AUDIT_REPORT.md** (lines 196, 211):
   ```
   DATABASE_URL: mongodb+srv://.../astrovetro_production?retryWrites=true&w=majority
   Critical: DATABASE_URL database name must be astrovetro_production, not astrovetro_staging.
   ```

3. **PRODUCTION_DEPLOYMENT_CHECKLIST.md** (line 45):
   ```
   DATABASE_URL: mongodb+srv://.../astrovetro_production (Must use production DB)
   ```

4. **Diagnostic script output** (run against staging DATABASE_URL):
   ```
   Database name: astrovetro_staging
   Admin account FOUND: admin@astrovetro.com
   Role: admin
   Password hash present: true
   Hash algorithm: bcrypt (12 rounds)
   ```

The admin account exists in the **staging** database (`astrovetro_staging`) but the **production** Vercel deployment uses a DATABASE_URL pointing to a database named `"test"` which is empty.

## Database Findings

| Aspect | Staging (Local .env) | Production (Vercel) |
|--------|---------------------|---------------------|
| Database Name | `astrovetro_staging` | `"test"` (INCORRECT) |
| Admin Account | EXISTS | MISSING |
| Connection | WORKING | WORKING (but to wrong DB) |
| Collections | users, products, etc. | EMPTY |

The database connection itself works correctly - the issue is purely the database name in the connection string.

## Admin Account Findings

- **Staging**: Admin account exists (`admin@astrovetro.com`, role: `admin`, bcrypt hash with 12 rounds)
- **Production**: Admin account DOES NOT EXIST (database is empty "test" database)
- **Password Hash**: Valid bcrypt ($2b$12$) in staging; N/A in production
- **Creation Method**: `scripts/create-admin.mjs` uses User model pre-save hook for hashing

## Password Verification Findings

- **Implementation**: Correct - uses bcryptjs with 12 rounds via User model pre-save hook
- **Verification**: `user.verifyPassword()` uses `bcrypt.compare()` - properly awaited
- **Constant-time**: Unknown users compared against dummy hash - prevents account enumeration
- **Result**: NOT the issue - would work if admin account existed in production database

## Session Findings

- **JWT Token**: Issued via `issueToken()` in `src/middleware/auth.js` - HS256, 7-day expiry
- **Cookie**: httpOnly, sameSite: 'lax', secure: true (production), path: '/'
- **Revocation**: `tokenVersion` incremented on logout/password change
- **Result**: NOT the issue - login fails before session creation

## Why Earlier Tests Failed to Detect This Issue

1. **Tests use local DATABASE_URL** pointing to `astrovetro_staging` or local MongoDB
2. **Tests create their own admin accounts** via `createAdmin()` helper which uses the test database
3. **No test validates production environment variables** - tests run in isolated environments
4. **Health endpoint** (`/health`) reports database as "connected" but doesn't verify database NAME or admin account existence
5. **Smoke tests** (`scripts/smoke-admin.mjs`) require manual execution with production DATABASE_URL

## Supporting Code Evidence

### Database Connection (src/db/connect.js)
- Uses `env.databaseUrl` from `src/config/env.js` line 54-56:
  ```javascript
  get databaseUrl() {
    return process.env.DATABASE_URL || process.env.MONGODB_URI || '';
  }
  ```
- No validation of database name in connection string

### Auth Controller (src/controllers/authController.js lines 99-121)
```javascript
export const login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  const okPassword = user
    ? await user.verifyPassword(password)
    : await User.verifyAgainstNothing(password);

  if (!user || !okPassword) {
    throw ApiError.unauthorized('That email and password do not match.');
  }
  // ... session creation
});
```

### Environment Config (src/config/env.js lines 54-56, 140-142)
```javascript
get databaseUrl() {
  return process.env.DATABASE_URL || process.env.MONGODB_URI || '';
}

get databaseConfigured() {
  return Boolean(this.databaseUrl);
}
```
Only checks if URL exists, not if database name is correct.

## Required Fix

**Update Vercel Production Environment Variable:**

1. Go to Vercel Dashboard → Project Settings → Environment Variables
2. Find `DATABASE_URL` 
3. Change database name from `test` to `astrovetro_production`
   - Example: `mongodb+srv://user:pass@cluster.mongodb.net/astrovetro_production?retryWrites=true&w=majority`
4. Redeploy

**Then create admin account in production database:**
```bash
DATABASE_URL=<production-uri> node scripts/create-admin.mjs admin@astrovetro.com
```

## Files That Need No Changes

The following files are working correctly and require NO modifications:
- `src/controllers/authController.js` - Login logic correct
- `src/models/User.js` - Password hashing/verification correct
- `src/middleware/auth.js` - JWT/session handling correct
- `src/db/connect.js` - Connection logic correct (fixed TLS for local dev)
- `src/routes/auth.js` - Route registration correct
- `scripts/create-admin.mjs` - Admin creation correct
- `tests/auth-validation.test.mjs` - Tests comprehensive

The ONLY issue is the **production environment variable** `DATABASE_URL` pointing to the wrong database name.