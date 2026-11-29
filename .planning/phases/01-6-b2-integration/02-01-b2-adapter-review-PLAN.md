# PLAN.md — Plan 02-01: B2 Adapter Implementation Review

## Plan Identity
- **Plan Number**: 02-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 2 (B2 Adapter Implementation & Hardening)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Verify the B2 adapter implements the complete storage contract: upload, retrieve, stream, delete, exist, stat, list, URL generation. Fix any gaps.

## Tasks

### Task 1: Review Upload Implementation
- [ ] Verify `b2Adapter.upload()` accepts `{ buffer, filename }`
- [ ] Verify image format detection (JPEG, PNG, WebP, AVIF)
- [ ] Verify size limit (12MB)
- [ ] Verify Sharp metadata extraction (width, height)
- [ ] Verify derivative generation: original, large (1600px WebP), thumb (480px WebP)
- [ ] Verify MIME type normalization (jpg → jpeg)
- [ ] Verify object key format: `library/{base}-{variant}.ext`
- [ ] Verify sequential upload with partial cleanup on failure
- [ ] Verify returned URLs use `STORAGE_PUBLIC_URL` or `/assets/img` fallback
- [ ] Verify returned object includes: original, large, thumb, width, height, size

### Task 2: Review List Implementation
- [ ] Verify `b2Adapter.list()` accepts `{ assignedPaths }`
- [ ] Verify prefix `library/`
- [ ] Verify grouping by base name (derivatives grouped)
- [ ] Verify assigned flag from `assignedPaths`
- [ ] Verify returned structure: `{ base, files: [], assigned }`

### Task 3: Review Resolve Implementation
- [ ] Verify `b2Adapter.resolve()` converts public path to `{ bucket, key }`
- [ ] Verify path validation (must start with `/assets/img/`)
- [ ] Verify key extraction: remove `/assets/img/` prefix

### Task 4: Review Exists Implementation
- [ ] Verify `b2Adapter.exists()` uses `HeadObjectCommand`
- [ ] Verify returns `true`/`false`
- [ ] Verify proper 404 handling
- [ ] Verify error normalization

### Task 5: Review Delete Implementation
- [ ] Verify `b2Adapter.delete()` accepts public path
- [ ] Verify resolves key via `publicPathToKey`
- [ ] Verify derivative sibling detection (large, thumb, original)
- [ ] Verify original file detection via ListObjectsV2 with prefix
- [ ] Verify deletes all siblings
- [ ] Verify returns count of deleted files
- [ ] Verify 404 handling (not an error)

### Task 6: Review Stat Implementation
- [ ] Verify `b2Adapter.stat()` uses `HeadObjectCommand`
- [ ] Verify returns `{ size, mtime }` or `null`
- [ ] Verify proper 404 handling

### Task 7: Review GetReadStream Implementation
- [ ] Verify `b2Adapter.getReadStream()` uses `GetObjectCommand`
- [ ] Verify returns readable stream (`resp.Body`)
- [ ] Verify proper 404 handling (returns null)
- [ ] Verify error normalization

### Task 8: Review URL Generation
- [ ] Verify `STORAGE_PUBLIC_URL` used when set
- [ ] Verify fallback to `/assets/img`
- [ ] Verify URL format: `{publicBase}/library/{filename}`
- [ ] Verify original/large/thumb URLs consistent

### Task 9: Review Error Normalization
- [ ] Verify `normalizeS3Error` handles all B2 error codes
- [ ] Verify credentials never exposed in errors
- [ ] Verify actionable error messages
- [ ] Verify proper HTTP status code mapping

### Task 10: Review Partial Upload Cleanup
- [ ] Verify upload tracks all 3 keys
- [ ] Verify sequential upload allows cleanup on failure
- [ ] Verify cleanup attempts delete all keys on failure
- [ ] Verify original upload error preserved
- [ ] Verify cleanup errors logged but not thrown

### Task 11: Identify and Fix Gaps
- [ ] Check if `resolve()` returns correct format for B2 (bucket + key)
- [ ] Check if `getReadStream` handles stream errors properly
- [ ] Check if delete handles original file with various extensions
- [ ] Check if list handles pagination (ListObjectsV2 continuation)
- [ ] Check if stat returns correct metadata

### Task 12: Document Findings
- [ ] Create adapter review report
- [ ] List any gaps found
- [ ] List any fixes applied

## Files to Modify
- `src/utils/storage.js` — `b2Adapter` (if fixes needed)

## Files to Read
- `src/utils/storage.js` — `b2Adapter` implementation (lines 604-819)

## Files to Create
- `.planning/phases/01-6-b2-integration/B2_ADAPTER_REVIEW.md`

## Success Criteria
- [ ] All 8 adapter methods implemented and correct
- [ ] Partial upload cleanup works
- [ ] Error normalization comprehensive
- [ ] URL generation consistent
- [ ] No credentials exposed in errors
- [ ] B2_ADAPTER_REVIEW.md created

## Dependencies
- Requires AUDIT_SUMMARY.md and CONFIG_VALIDATION_REPORT.md
- Requires CONFIG_VALIDATION_REPORT.md from Plan 01-02