# PLAN.md — Plan 04-02: Full Regression Test Suite

## Plan Identity
- **Plan Number**: 04-02
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 4 (Database/Storage Consistency & Regression)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Run the existing test suite and verify mobile improvements preserved. No new regressions. Document all failures accurately.

## Tasks

### Task 1: Run Full Test Suite
- [ ] Execute `npm test` 
- [ ] Capture full output
- [ ] Record: total tests, suites, pass, fail, skip
- [ ] Compare with baseline (212 pass, 4 fail, 9 skip from Phase 1.5)

### Task 2: Run Storage-Specific Tests
- [ ] Run `storage-b2.test.mjs` (mocked B2 tests)
- [ ] Run `storage-adapter-test.mjs` (test storage adapter)
- [ ] Run `storage-health.test.mjs` (health check tests)
- [ ] Run `image-upload-limits.test.mjs` (upload validation tests)
- [ ] Verify all storage tests pass

### Task 3: Run Mobile-Responsive Tests
- [ ] Run storefront initialization tests (30 tests)
- [ ] Verify cross-page header rendering (15 pages)
- [ ] Verify BRAND.logo() fix works
- [ ] Verify mobile filter drawer animation removed
- [ ] Verify footer responsive behavior

### Task 4: Run Admin Tests
- [ ] Admin HTML shell loads
- [ ] Navigation tabs have renderers
- [ ] Admin API paths exist
- [ ] No debug leftovers

### Task 5: Run Payment/Security Tests
- [ ] Cashfree webhook security tests
- [ ] Provider isolation tests
- [ ] Rate limiter tests
- [ ] CSV utilities

### Task 6: Classify All Failures
For each failure, classify as:
- **New Regression**: Test was passing before Phase 1.6 changes, now fails
- **Pre-existing Failure**: Was failing before Phase 1.6 (e.g., 4 Razorpay webhook tests)
- **Environment-Dependent**: Fails due to missing MongoDB, Redis, B2 credentials
- **Skipped Integration Test**: B2 integration tests skipped (no credentials)
- **Infrastructure Failure**: External service unavailable

### Task 7: Verify Mobile Improvements Preserved
- [ ] Filter drawer: no slide animation on mobile (≤768px)
- [ ] Mobile nav: instant display, no slide
- [ ] Footer: 4-col desktop, 2-col tablet, 1-col mobile
- [ ] Touch targets ≥44px
- [ ] Aspect ratios on images
- [ ] Responsive grids stack to 1-col at 560px
- [ ] `prefers-reduced-motion` respected

### Task 8: Document Results
- [ ] Create regression test report
- [ ] List all failures with classification
- [ ] Compare totals with Phase 1.5 baseline
- [ ] Note any new regressions introduced

## Files to Read
- `tests/` — all test files
- `.planning/phases/01-5-mobile-rework/` — Phase 1.5 baseline

## Files to Create
- `.planning/phases/01-6-b2-integration/REGRESSION_REPORT.md`

## Success Criteria
- [ ] Full test suite executed
- [ ] All storage tests pass
- [ ] All mobile tests pass
- [ ] All admin tests pass
- [ ] No new regressions (only pre-existing failures)
- [ ] Mobile improvements preserved
- [ ] REGRESSION_REPORT.md created with accurate classification

## Dependencies
- Requires all prior waves complete
- Requires database for integration tests (skip if unavailable)