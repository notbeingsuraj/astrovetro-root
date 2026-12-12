---
phase: 11-fix-admin-crm-permanent-database-connecting-screen
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - public/assets/admin.js
  - public/assets/api.js
  - src/middleware/healthEndpoints.js
  - src/db/connect.js
  - tests/unit/adminDbState.test.mjs
  - tests/unit/adminRetry.test.mjs
  - tests/integration/adminInit.test.mjs
autonomous: true
requirements:
  - NFR-02.1
  - NFR-02.3
  - NFR-04.1
user_setup:
  - Node.js test runner
must_haves:
  truths:
    - "Admin page never displays 'CONNECTING TO DATABASE' indefinitely"
    - "Database states mapped correctly: connecting → connecting, disconnected → unavailable, connection_failed → failed, connected → proceed"
    - "15-second deadline enforced with terminal error state (no infinite spinner)"
    - "Retry button performs genuine re-initialization (resets promises, rechecks API, triggers bounded DB reconnection)"
    - "No duplicate event listeners or concurrent connection attempts on retry"
    - "Authentication/authorization preserved - DB connection never grants admin access"
  artifacts:
    - path: "public/assets/admin.js"
      provides: "Fixed admin init state machine with proper database state mapping, 15s deadline, working retry"
      min_lines: 350
    - path: "public/assets/api.js"
      provides: "AV.capabilities() returns databaseState for proper frontend state mapping"
      min_lines: 20
    - path: "src/middleware/healthEndpoints.js"
      provides: "statusHandler includes databaseState in response for frontend consumption"
      min_lines: 10
    - path: "src/db/connect.js"
      provides: "Fixed connection lock timeout handling, unhandled rejection prevention"
      min_lines: 10
    - path: "tests/unit/adminDbState.test.mjs"
      provides: "Tests for database state mapping in admin init"
      min_lines: 100
    - path: "tests/unit/adminRetry.test.mjs"
      provides: "Tests for retry mechanism: resets promises, rechecks API, bounded reconnection"
      min_lines: 100
    - path: "tests/integration/adminInit.test.mjs"
      provides: "Integration tests for admin initialization in various DB states"
      min_lines: 100
output:
After completion, create `.planning/phases/11-fix-admin-crm-permanent-database-connecting-screen/11-SUMMARY.md`
---

# Phase 11: Fix Admin CRM Permanent Database Connecting Screen

## Phase Objective
Fix the admin initialization state machine so it never displays a misleading permanent "CONNECTING TO DATABASE" screen. Map backend database states accurately, enforce 15-second deadline with terminal error state, and make Retry perform genuine re-initialization.

## Current Problems

### 1. Incorrect Database State Mapping in admin.js
- Admin only checks `caps.database` (boolean) and `caps.configured` (boolean)
- Ignores `caps.databaseState` which has: `connected`, `connecting`, `disconnected`, `connection_failed`, `unknown`
- Shows "Database connecting..." when `configured=true` and `database=false`, even when state is `disconnected` or `connection_failed`

### 2. Backend State Not Properly Exposed
- `/api/status` returns `databaseState` but admin doesn't use it properly
- `AV.capabilities()` merges response but admin doesn't consume `databaseState`

### 3. Retry Mechanism Issues
- Retry calls `init()` but doesn't reset stale initialization promises
- Doesn't trigger bounded database reconnection
- Can create duplicate event listeners on repeated retries

### 4. Backend Connection Manager Issues
- Lock timeout of 5s may cause unhandled rejections
- Need to ensure connection promises are properly reset on retry

## Wave 1: Backend State Exposure (Sequential)

### Plan 01: Ensure /api/status Returns Complete Database State
**Objective**: Ensure `/api/status` endpoint returns `databaseState` with all possible values.

**Tasks**:
1. Verify `statusHandler` in `healthEndpoints.js` returns `databaseState` with all values: `connected`, `connecting`, `disconnected`, `disconnecting`, `connection_failed`, `unknown`
2. Ensure `AV.capabilities()` in `api.js` passes through `databaseState` from response
3. Add `databaseState` to the default object in `AV.capabilities()` catch handler

### Plan 02: Fix Database Connection Manager Lock Timeout
**Objective**: Fix connection lock timeout handling to prevent unhandled rejections.

**Tasks**:
1. Ensure lock acquisition timeout errors are properly caught
2. Add `.catch()` handler to background reconnection promises
3. Ensure connection promises are cleared properly on failure

## Wave 2: Admin State Machine Fix (Sequential)

### Plan 03: Fix Admin Database State Mapping
**Objective**: Fix admin.js to properly map backend database states to UI states.

**Tasks**:
1. Update `init()` Step 2 to use `caps.databaseState` instead of just `caps.database` and `caps.configured`
2. Map states correctly:
   - `connected` → Proceed to auth
   - `connecting` → Show "Database connecting..."
   - `disconnected` + configured → Show "Database unavailable"
   - `connection_failed` → Show "Database connection failed"
   - `disconnected` + not configured → Show "Database not configured"
   - `unknown` → Show "Database status unknown"
3. Remove the misleading "Database connecting..." when state is `disconnected` or `connection_failed`

### Plan 04: Fix Admin Retry Mechanism
**Objective**: Make Retry button perform genuine re-initialization.

**Tasks**:
1. Reset `adminInitInProgress` flag on retry
2. Reset any stale initialization promises
3. Re-check API capabilities via `AV.capabilities()`
4. Trigger bounded database reconnection by calling `connectDB()` if needed
5. Prevent duplicate event listeners by removing existing ones before adding new ones
6. Ensure `adminInitInProgress` is properly managed

### Plan 05: Enforce 15-Second Deadline with Terminal State
**Objective**: Ensure 15-second deadline renders terminal error state, not infinite spinner.

**Tasks**:
1. Verify timeout handler shows proper error gate (not loading spinner)
2. Ensure timeout clears `adminInitInProgress` flag
3. Ensure timeout shows retry button that works

## Wave 3: Tests (Sequential)

### Plan 06: Unit Tests for Database State Mapping
### Plan 07: Unit Tests for Retry Mechanism
### Plan 08: Integration Tests for Admin Initialization