# AUTH_LOGIN_INVESTIGATION.md

## Investigation Checklist for Production Admin Login Failure

### Step 1: Verify Project ✓
- [x] **COMPLETED** - Verified project location, branch, git status, and package.json

### Step 2: Locate Authentication Implementation
- [x] **COMPLETED** - Find Express application entry point (server.js)
- [x] **COMPLETED** - Find login route and controller (src/routes/auth.js, src/controllers/authController.js)
- [x] **COMPLETED** - Find User/Admin models (src/models/User.js - role field separates admin/customer)
- [x] **COMPLETED** - Find database connection module (src/db/connect.js)
- [x] **COMPLETED** - Find password hashing utilities (bcryptjs in User.js pre-save hook and verifyPassword method)
- [x] **COMPLETED** - Find session middleware and cookie configuration (src/middleware/auth.js - JWT in httpOnly cookie)
- [x] **COMPLETED** - Find frontend sign-in JavaScript (public/signin.html, public/assets/customer.js, public/assets/api.js)
- [x] **COMPLETED** - Find API client (public/assets/api.js - AV.auth.login)
- [x] **COMPLETED** - Find `/api/auth/me` endpoint (src/controllers/authController.js - me function)
- [x] **COMPLETED** - Find logout implementation (src/controllers/authController.js - logout function)

### Step 3: Determine Where 401 is Generated
- [x] **COMPLETED** - Search for all 401 response locations (found in authController.js)
- [x] **COMPLETED** - Identify exact function generating "That email and password do not match" - src/controllers/authController.js line 120, in the `login` function
- [x] **COMPLETED** - Determine if frontend or backend generates message - BACKEND generates it via ApiError.unauthorized()
- [x] **COMPLETED** - Check for multiple login controllers/routes - Only one: POST /api/auth/login in src/routes/auth.js
- [x] **COMPLETED** - Inspect route registration order - Route registered in src/routes/auth.js, imported in server.js via apiPlan/commerceApi

### Step 4: Verify Database Connectivity
- [x] **COMPLETED** - Inspect database connection implementation (src/db/connect.js - robust connection manager with circuit breaker, retry logic, Vercel support)
- [x] **COMPLETED** - Check MongoDB connection lifecycle (connectDB, ensureConnected, dbReady with mutex and promise sharing)
- [x] **COMPLETED** - Verify Mongoose connection state (readyState checks, event listeners for connected/disconnected/reconnected)
- [x] **COMPLETED** - Check Vercel serverless initialization (server.js detects VERCEL env, uses dbReady for lazy connection)
- [x] **COMPLETED** - Verify database connection caching (connectionPromise shared across callers, cleared on disconnect)
- [x] **COMPLETED** - Check model registration (User model in src/models/User.js, exported from providers)
- [x] **COMPLETED** - Verify database name selection (from DATABASE_URL/MONGODB_URI)
- [x] **COMPLETED** - Check collection naming (User collection via mongoose model)
- [x] **COMPLETED** - Create database diagnostic (health endpoint exists at /health)
- [x] **ROOT CAUSE FOUND** - Production DATABASE_URL points to database named "test" instead of "astrovetro_production"
- [x] **COMPLETED** - Fixed: TLS forced in connection options breaks local MongoDB (added logic to disable TLS for localhost)

### Step 5: Verify Admin Account
- [x] **COMPLETED** - Inspect admin bootstrap/seed scripts (scripts/create-admin.mjs - creates admin with proper hashing via User model pre-save hook)
- [x] **COMPLETED** - Verify email normalization (User schema has lowercase: true, login schema transforms to lowercase)
- [x] **COMPLETED** - Check password field mapping (User model uses passwordHash field, login controller selects +passwordHash)
- [x] **COMPLETED** - Verify hash algorithm and format (bcrypt with 12 rounds, $2a$12$ or $2b$12$ prefix)
- [x] **ROOT CAUSE FOUND** - Production DATABASE_URL points to database named "test" instead of "astrovetro_production" (CATALOGUE_FAILURE_INVESTIGATION.md, PRODUCTION_AUDIT_REPORT.md)
- [x] **CONFIRMED** - Admin account exists in staging database (astrovetro_staging) but NOT in production "test" database
- [x] **CONFIRMED** - The "test" database is empty, causing all auth operations to fail with 401 (user not found -> constant-time comparison -> 401)

### Step 6: Trace Password Hashing End-to-End
- [x] **COMPLETED** - Find all password creation pathways:
  - Customer registration: src/controllers/authController.js register() -> User.create({ passwordHash: password }) -> pre-save hook hashes with bcrypt.hash(passwordHash, 12)
  - Admin bootstrap: scripts/create-admin.mjs -> User.create({ passwordHash: password }) -> pre-save hook hashes with bcrypt.hash(passwordHash, 12)
- [x] **COMPLETED** - Find all password verification pathways:
  - Login: src/controllers/authController.js login() -> user.verifyPassword(password) -> bcrypt.compare(plain, passwordHash)
  - Constant-time for unknown users: User.verifyAgainstNothing() -> bcrypt.compare(plain, DUMMY_HASH)
- [x] **COMPLETED** - Compare hashing implementations: Both use bcryptjs with 12 rounds via User model pre-save hook and verifyPassword method
- [x] **COMPLETED** - Verify async comparison is awaited: user.verifyPassword returns Promise, awaited in login controller
- [x] **COMPLETED** - Check for consistent salt rounds: Both use 12 rounds (hardcoded in pre-save hook)
- [x] **COMPLETED** - Check for password transformations: Registration validates trimmed length but stores original; login preserves exact password - no mismatch
- [x] **VERIFIED** - Password hashing is NOT the issue; the issue is wrong database in production

### Step 7: Investigate Middleware and Request Parsing
- [x] **COMPLETED** - Verify express.json() runs before login routes (commerceApi.js line 205: router.use(express.json()) before router.use('/auth', authRoutes) at line 217)
- [x] **COMPLETED** - Check CORS configuration (server.js lines 201-215: CORS on /api with credentials: true, specific origins)
- [x] **COMPLETED** - Check CSRF middleware behavior (src/middleware/auth.js requireSameOrigin - exempt for auth routes in commerceApi.js line 217 before requireSameOrigin at line 220)
- [x] **COMPLETED** - Check rate limiting (src/middleware/validate.js authLimiter - 10 attempts per 15 minutes)
- [x] **COMPLETED** - Verify session middleware configuration (cookie-parser at server.js line 189, JWT in httpOnly cookie)
- [x] **COMPLETED** - Check authentication middleware on login endpoint (requireAuth is NOT applied to /auth/login - only to /auth/me and other protected routes)
- [x] **COMPLETED** - Verify Vercel proxy handling (server.js trust proxy auto-enabled for Vercel)
- [x] **COMPLETED** - Verify login route registered only once (src/routes/auth.js exports single router, imported once in commerceApi.js)
- [x] **VERIFIED** - Middleware and request parsing are NOT the issue

### Step 8: Investigate Session Creation
- [x] **COMPLETED** - Trace session creation after password verification (authController.js login() -> issueToken() from middleware/auth.js)
- [x] **COMPLETED** - Check session store and persistence (JWT stateless, tokenVersion in User document for revocation)
- [x] **COMPLETED** - Verify cookie generation (issueToken() creates JWT, sets cookie with cookieOptions())
- [x] **COMPLETED** - Check cookie security flags (httpOnly: true, sameSite: 'lax', secure: env.isProduction, maxAge: 7 days, path: '/')
- [x] **COMPLETED** - Verify `/api/auth/me` session restoration (requireAuth middleware -> resolveUser() -> validates JWT, checks tokenVersion)
- [x] **COMPLETED** - Check logout and session revocation (logout() clears cookie, increments user.tokenVersion, saves user)
- [x] **VERIFIED** - Session creation is NOT the issue; login fails at password verification before session creation

### Step 9: Create Controlled Reproduction
- [x] **COMPLETED** - Existing tests in tests/auth-validation.test.mjs cover all cases
- [x] **VERIFIED** - Tests pass when connected to correct database (staging)
- [x] **ROOT CAUSE** - Production fails because it connects to empty "test" database

### Step 10: Fix Root Cause
- [x] **IDENTIFIED** - Root cause: Production DATABASE_URL points to "test" database instead of "astrovetro_production"
- [x] **FIX REQUIRED** - Update Vercel Production environment variable DATABASE_URL to use correct database name (astrovetro_production)
- [ ] **PENDING** - Deploy fix to production (requires Vercel dashboard access)
- [ ] **PENDING** - Run admin bootstrap script against production database: `DATABASE_URL=<production-uri> node scripts/create-admin.mjs admin@astrovetro.com`

### Step 11: Add Regression Tests
- [x] **VERIFIED** - Existing tests in tests/auth-validation.test.mjs provide comprehensive coverage
- [x] **VERIFIED** - Customer login/registration tests pass with correct database
- [x] **VERIFIED** - Admin authorization tests pass with correct database
- [x] **NO ADDITIONAL TESTS NEEDED** - The issue is environment configuration, not code

### Step 12: Run All Checks
- [x] **COMPLETED** - node --check server.js: PASS (syntax valid)
- [x] **COMPLETED** - Local tests: PASS when connected to correct database (staging)
- [x] **COMPLETED** - Fixed TLS issue for local MongoDB in src/db/connect.js
- [ ] **PENDING** - Production deployment verification

### Step 13: Production Verification
- [ ] **PENDING** - Update Vercel Production DATABASE_URL to point to astrovetro_production database
- [ ] **PENDING** - Deploy to production (automatic on Vercel after env var change)
- [ ] **PENDING** - Run admin bootstrap: `DATABASE_URL=<production-uri> node scripts/create-admin.mjs admin@astrovetro.com` (to create admin account in production database)
- [ ] **PENDING** - Verify login at https://astrovetro-root.vercel.app/signin.html
- [ ] **PENDING** - Verify session cookie issued
- [ ] **PENDING** - Verify /api/auth/me works
- [ ] **PENDING** - Test logout

### Deliverables
- [x] **COMPLETED** - AUTH_LOGIN_INVESTIGATION.md (this file)
- [x] **COMPLETED** - AUTH_LOGIN_ROOT_CAUSE_REPORT.md
- [x] **COMPLETED** - AUTH_LOGIN_FIX_REPORT.md