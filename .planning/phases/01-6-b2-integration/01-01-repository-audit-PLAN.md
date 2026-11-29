# PLAN.md — Plan 01-01: Repository & Implementation Audit

## Plan Identity
- **Plan Number**: 01-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 1 (Repository Audit & Configuration Validation)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Inspect the complete existing storage architecture before changing anything. Identify all storage components and determine whether B2 is genuinely integrated throughout the application or only partially implemented.

## Tasks

### Task 1: Storage Adapter Abstraction
- [ ] Read `src/utils/storage.js` — understand the adapter interface contract
- [ ] Document required methods: upload, list, resolve, exists, delete, stat, getReadStream
- [ ] Document adapter registry and selection logic (`setStorageAdapter`, `getStorageAdapter`)
- [ ] Document health check implementation (`checkStorageHealth`)

### Task 2: Backblaze B2 Adapter
- [ ] Read B2 adapter implementation (`b2Adapter` in storage.js)
- [ ] Verify all required methods implemented: upload, list, resolve, exists, delete, stat, getReadStream
- [ ] Check configuration validation (`validateB2Config`)
- [ ] Check client factory (`getB2Client`)
- [ ] Check error normalization (`normalizeS3Error`)
- [ ] Verify partial upload cleanup logic
- [ ] Verify URL generation (`STORAGE_PUBLIC_URL`)

### Task 3: Local Storage Adapter
- [ ] Read local adapter implementation
- [ ] Verify all methods implemented
- [ ] Check derivative generation (original, large, thumb)
- [ ] Check file listing and grouping logic

### Task 4: S3 Adapter
- [ ] Read S3 adapter implementation
- [ ] Verify all methods implemented
- [ ] Check shared S3 client factory
- [ ] Check `STORAGE_PUBLIC_URL` handling

### Task 5: Storage Provider Selection Logic
- [ ] Read `setStorageAdapter` and `getStorageAdapter`
- [ ] Read `storageAdapter` getter in `src/config/env.js`
- [ ] Document how adapter is selected at startup
- [ ] Check validation at adapter switch time

### Task 6: Image Upload Controllers & Routes
- [ ] Read `src/controllers/adminImageController.js` — upload, list, set product images, delete
- [ ] Read `src/routes/admin.js` — route definitions
- [ ] Check validation schemas (zod)
- [ ] Check audit logging

### Task 7: Image Retrieval & Streaming Routes
- [ ] Read `/assets/img/:path(*)` route in `server.js`
- [ ] Verify content-type mapping
- [ ] Verify cache headers
- [ ] Verify stream error handling
- [ ] Verify `getReadStream` usage

### Task 8: Admin Image Management
- [ ] Read `public/assets/admin.js` — library listing, upload, delete, product image assignment
- [ ] Check image library API calls

### Task 9: Product Image References & URL Generation
- [ ] Read `src/models/Product.js` — images field, imageAlts
- [ ] Check how image paths stored in database
- [ ] Check frontend rendering (`public/assets/store.js` — `productCard`)

### Task 10: Health Check Implementation
- [ ] Read `checkStorageHealth` in storage.js
- [ ] Check local adapter health check
- [ ] Check B2/S3 adapter health check (ListObjectsV2 with MaxKeys: 1)
- [ ] Check error reporting and diagnostics

### Task 11: Existing Storage Tests
- [ ] Read `tests/storage-b2.test.mjs` — mocked B2 adapter tests
- [ ] Read `tests/storage-adapter-test.mjs` — test storage adapter
- [ ] Read `tests/storage-health.test.mjs` — health check tests
- [ ] Read `tests/image-upload-limits.test.mjs` — upload validation tests

### Task 12: Document Findings
- [ ] Create audit summary document
- [ ] Identify gaps in B2 implementation
- [ ] Identify configuration issues
- [ ] List files that need modification

## Files to Read
- `src/utils/storage.js` (complete)
- `src/config/env.js` (storageAdapter getter)
- `src/controllers/adminImageController.js`
- `src/routes/admin.js`
- `server.js` (image route)
- `public/assets/admin.js` (admin image management)
- `src/models/Product.js` (image fields)
- `public/assets/store.js` (productCard rendering)
- `tests/storage-b2.test.mjs`
- `tests/storage-adapter-test.mjs`
- `tests/storage-health.test.mjs`
- `tests/image-upload-limits.test.mjs`

## Files to Create
- `.planning/phases/01-6-b2-integration/AUDIT_SUMMARY.md`

## Success Criteria
- [ ] Complete audit of all storage components documented
- [ ] B2 adapter implementation status assessed
- [ ] Configuration validation status assessed
- [ ] Image delivery pipeline documented
- [ ] Gaps and issues identified
- [ ] AUDIT_SUMMARY.md created

## Dependencies
- None (first plan in phase)