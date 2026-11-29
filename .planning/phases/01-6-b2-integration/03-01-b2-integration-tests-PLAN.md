# PLAN.md — Plan 03-01: Create B2 Integration Test Suite

## Plan Identity
- **Plan Number**: 03-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 3 (Real B2 Integration Tests)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Create a dedicated integration test suite for B2 that tests against the real Backblaze B2 provider. Tests must cover upload, retrieval, streaming, deletion, and failure handling. Use `integration-tests/` prefix. Skip safely when credentials unavailable.

## Tasks

### Task 1: Create Test Infrastructure
- [ ] Create `tests/storage-b2-integration.test.mjs`
- [ ] Set up test environment detection (check for B2 credentials)
- [ ] Create skip logic when credentials unavailable
- [ ] Use `integration-tests/` prefix for all test objects
- [ ] Never overwrite/delete existing customer objects
- [ ] Clean up test objects after tests

### Task 2: Test A — Upload
- [ ] Upload real test image (valid PNG/JPEG/WebP)
- [ ] Confirm successful provider response
- [ ] Confirm returned object key format: `integration-tests/{base}-{variant}.ext`
- [ ] Confirm correct content type in B2 metadata
- [ ] Confirm expected metadata (width, height, size)
- [ ] Verify all three derivatives uploaded (original, large, thumb)

### Task 3: Test B — Retrieval
- [ ] Retrieve uploaded image via adapter.getReadStream()
- [ ] Verify response status (stream exists)
- [ ] Verify content type matches original
- [ ] Compare retrieved bytes with original bytes (byte-for-byte)
- [ ] Verify object not corrupted (Sharp can read it)

### Task 4: Test C — Streaming
- [ ] Retrieve same image through application route: `GET /assets/img/integration-tests/...`
- [ ] Verify streaming completes (stream.pipe to buffer)
- [ ] Verify byte integrity (compare with original)
- [ ] Verify correct headers: Content-Type, Cache-Control

### Task 5: Test D — Deletion
- [ ] Delete test object via adapter.delete()
- [ ] Confirm successful deletion (count >= 1)
- [ ] Attempt retrieval again via adapter.getReadStream()
- [ ] Confirm application returns expected not-found (null stream)
- [ ] Verify all derivatives deleted (original, large, thumb)

### Task 6: Test E — Failure Handling
- [ ] Test invalid credentials (expect authentication error)
- [ ] Test incorrect bucket name (expect NoSuchBucket)
- [ ] Test missing bucket (expect NoSuchBucket)
- [ ] Test missing object (expect 404/NotFound)
- [ ] Test invalid object key (expect appropriate error)
- [ ] Test network timeout (if simulatable)
- [ ] Test interrupted upload (partial upload cleanup)
- [ ] Test unsupported MIME type (expect rejection)
- [ ] Test oversized upload >12MB (expect 413/400)
- [ ] Test storage provider unavailable (expect service unavailable)

### Task 7: Test Utilities
- [ ] Create test image buffers (1x1 PNG, JPEG, WebP, AVIF)
- [ ] Create larger test images for size limit testing
- [ ] Create corrupt/invalid image buffers
- [ ] Helper to generate unique test keys with `integration-tests/` prefix
- [ ] Cleanup function to remove test objects

### Task 8: Test Configuration
- [ ] Use explicit environment flag: `B2_INTEGRATION_TESTS=true`
- [ ] Skip gracefully when flag not set or credentials missing
- [ ] Document required credentials in test file comments
- [ ] Never print credentials in test output
- [ ] Use `console.log` for test progress (not credentials)

### Task 9: Run Tests
- [ ] Execute tests when credentials available
- [ ] Document results (VERIFIED/FAILED)
- [ ] Skip gracefully when credentials unavailable (document as BLOCKED)

## Files to Create
- `tests/storage-b2-integration.test.mjs` — Main integration test suite

## Files to Read
- `tests/storage-b2.test.mjs` — Existing mocked tests (pattern reference)
- `tests/storage-adapter-test.mjs` — Test storage adapter pattern
- `src/utils/storage.js` — Adapter interface

## Files to Modify
- `package.json` — Add test script if needed (optional)

## Success Criteria
- [ ] Test suite created with all 5 test categories (A-E)
- [ ] Uses `integration-tests/` prefix for all objects
- [ ] Never overwrites customer objects
- [ ] Skips safely when credentials unavailable
- [ ] No credentials printed in output
- [ ] Tests distinguish mocked vs real provider tests
- [ ] Explicit environment flag for integration tests
- [ ] Results documented with VERIFIED/FAILED/BLOCKED status

## Dependencies
- Requires B2 adapter review (Plan 02-01)
- Requires config validation (Plan 01-02)
- Requires B2 credentials for actual execution (optional - skip gracefully)