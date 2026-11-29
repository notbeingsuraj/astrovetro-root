# PLAN.md — Plan 02-03: Security & Reliability Hardening

## Plan Identity
- **Plan Number**: 02-03
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 2 (B2 Adapter Implementation & Hardening)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Audit and harden the complete upload pipeline: file size limits, MIME validation, file signatures, auth checks, path traversal prevention, cleanup behavior, and logging.

## Tasks

### Task 1: File Size Limits
- [ ] Verify 12MB limit enforced in all adapters (local, S3, B2)
- [ ] Verify limit enforced before upload (not after)
- [ ] Verify consistent limit across admin upload and any other upload endpoints
- [ ] Verify appropriate error (413/400) with actionable message

### Task 2: MIME Type Validation
- [ ] Verify validation not based solely on client-provided Content-Type
- [ ] Verify file signature (magic number) detection in all adapters
- [ ] Verify supported formats: JPEG, PNG, WebP, AVIF
- [ ] Verify unsupported formats rejected with clear error
- [ ] Check `detectImage()` function in storage.js

### Task 3: File Signature Inspection
- [ ] Verify magic number detection before processing
- [ ] Check JPEG: `0xFF 0xD8 0xFF`
- [ ] Check PNG: `0x89 0x50 0x4E 0x47`
- [ ] Check WebP: `0x52 0x49 0x46 0x46` + `WEBP` at offset 8
- [ ] Check AVIF: `ftypavif` at offset 4
- [ ] Verify Sharp metadata extraction validates actual image

### Task 4: Authorization Checks
- [ ] Admin upload: verify admin authorization middleware
- [ ] Admin library: verify admin authorization
- [ ] Product image assignment: verify admin authorization
- [ ] Image deletion: verify admin authorization
- [ ] No unauthorized upload/delete possible

### Task 5: Path Traversal Prevention
- [ ] Verify `resolve()` in all adapters prevents directory traversal
- [ ] Check local adapter: `path.resolve()` with `IMG_ROOT` boundary check
- [ ] Check B2/S3 adapters: key extraction from public path only
- [ ] Verify object keys cannot escape `library/` prefix
- [ ] Test malicious paths: `../../../etc/passwd`, `..`, absolute paths

### Task 6: Path Traversal in Delete
- [ ] Verify delete resolves path through adapter.resolve()
- [ ] Verify delete only deletes within `library/` prefix
- [ ] Verify sibling detection doesn't allow path escape

### Task 7: Private Credentials Protection
- [ ] Verify B2_KEY_ID, B2_APPLICATION_KEY never logged
- [ ] Verify S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY never logged
- [ ] Verify error normalization strips credentials from URLs
- [ ] Verify signed URLs not logged
- [ ] Verify connection strings not logged

### Task 8: Failed Upload Cleanup
- [ ] Verify B2 adapter partial upload cleanup (deletes all 3 keys on failure)
- [ ] Verify local adapter cleanup (if any partial state)
- [ ] Verify S3 adapter cleanup (if any partial state)
- [ ] Verify orphaned database references prevented

### Task 9: Failed Database Operations After Upload
- [ ] Check upload → product assignment transaction safety
- [ ] Check if failed product save leaves orphaned image
- [ ] Verify admin can clean up orphaned images via library

### Task 10: Deletion Safety
- [ ] Verify delete refuses when product/ritual/post references image
- [ ] Verify delete only removes unreferenced files
- [ ] Verify derivative siblings deleted together
- [ ] Verify original file with various extensions found and deleted

### Task 11: Storage Outage Resilience
- [ ] Verify image route handles stream errors gracefully
- [ ] Verify 500 not thrown for missing images (404 instead)
- [ ] Verify storage health check doesn't crash app
- [ ] Verify other routes work when storage unavailable

### Task 12: Diagnostic Logging
- [ ] Verify logs contain useful diagnostic info (error codes, context)
- [ ] Verify no secrets in logs (keys, tokens, signed URLs)
- [ ] Verify actionable hints for common failures (InvalidAccessKeyId, NoSuchBucket, etc.)

### Task 12: Rate Limiting & Throttling
- [ ] Verify B2 adapter handles `SlowDown`/`Throttling` errors
- [ ] Verify appropriate retry/backoff (if implemented)
- [ ] Verify user-facing error for rate limits

### Task 13: Large File Handling
- [ ] Verify 12MB limit prevents memory issues
- [ ] Verify streaming used for retrieval (not buffering)
- [ ] Verify Sharp processing doesn't load full image unnecessarily

### Task 14: Document Findings
- [ ] Create security audit report
- [ ] List any vulnerabilities found
- [ ] List any fixes applied

## Files to Modify
- `src/utils/storage.js` — validation, path traversal, error normalization
- `src/controllers/adminImageController.js` — authorization, validation

## Files to Read
- `src/utils/storage.js` — all adapters, `normalizeS3Error`, `detectImage`, `resolve`
- `src/controllers/adminImageController.js` — upload, delete, authorization
- `server.js` — image route, raw body parser

## Files to Create
- `.planning/phases/01-6-b2-integration/SECURITY_AUDIT_REPORT.md`

## Success Criteria
- [ ] File size limits enforced server-side in all adapters
- [ ] MIME validation based on file signatures, not client header
- [ ] File signatures inspected for all supported formats
- [ ] Unauthorized users cannot upload/delete images
- [ ] Admin authorization enforced server-side
- [ ] Object keys cannot escape storage namespace
- [ ] Private credentials remain server-side
- [ ] Failed uploads don't leave orphaned database references
- [ ] Failed database ops after uploads handled safely
- [ ] Deletion doesn't accidentally remove unrelated objects
- [ ] Storage outages don't crash unrelated routes
- [ ] Logs contain useful diagnostics without secrets
- [ ] SECURITY_AUDIT_REPORT.md created

## Dependencies
- Requires B2 adapter review (Plan 02-01)
- Requires image delivery integration (Plan 02-02)