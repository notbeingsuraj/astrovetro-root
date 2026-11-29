# PLAN.md — Plan 01-02: B2 Configuration Validation

## Plan Identity
- **Plan Number**: 01-02
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 1 (Repository Audit & Configuration Validation)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Validate B2 environment variables, normalize values, trim whitespace, reject missing values, verify bucket/endpoint/region match. Ensure configuration is production-ready.

## Tasks

### Task 1: Validate Required Environment Variables
- [ ] Check `B2_BUCKET_NAME` — required, trim whitespace, reject empty
- [ ] Check `B2_KEY_ID` — required, trim whitespace, reject empty
- [ ] Check `B2_APPLICATION_KEY` — required, trim whitespace, reject empty
- [ ] Check `B2_ENDPOINT` — required, validate HTTPS URL format
- [ ] Check `B2_REGION` — required, validate region format
- [ ] Check `STORAGE_PUBLIC_URL` — optional, validate URL if present
- [ ] Check `STORAGE_ADAPTER=b2` — verify explicit selection

### Task 2: Review Current Configuration Validation
- [ ] Review `validateB2Config()` in `src/utils/storage.js`
- [ ] Check if it trims whitespace from bucket name and other strings
- [ ] Check if it validates endpoint URL format
- [ ] Check if it validates region format
- [ ] Check if it rejects missing/empty values with actionable errors
- [ ] Check if it verifies bucket name matches actual Backblaze bucket (via API call)

### Task 3: Fix Configuration Validation (if needed)
- [ ] Add `.trim()` to all string environment variables
- [ ] Add URL validation for `B2_ENDPOINT`
- [ ] Add region validation (match known B2 regions)
- [ ] Add actionable error messages for each missing/invalid variable
- [ ] Ensure production configuration errors visible in logs without exposing credentials
- [ ] Ensure no credentials logged (keys, auth headers, signed URLs, connection strings)

### Task 4: Verify Bucket/Endpoint/Region Match
- [ ] Document expected endpoint format: `https://s3.{region}.backblazeb2.com`
- [ ] Verify `B2_REGION` matches bucket's actual region
- [ ] Verify `B2_ENDPOINT` matches region
- [ ] Add startup validation that checks bucket accessibility

### Task 5: Test Configuration Validation
- [ ] Test missing B2_BUCKET_NAME throws actionable error
- [ ] Test empty B2_KEY_ID throws actionable error
- [ ] Test whitespace-only bucket name rejected
- [ ] Test invalid endpoint URL rejected
- [ ] Test invalid region rejected
- [ ] Test valid configuration passes

### Task 6: Update Documentation
- [ ] Update `.env.example` with clear B2 variable descriptions
- [ ] Document required vs optional variables
- [ ] Document region/endpoint mapping

## Files to Modify
- `src/utils/storage.js` — `validateB2Config()` function (if fixes needed)

## Files to Read
- `src/utils/storage.js` — `validateB2Config()`, `getB2Client()`
- `src/config/env.js` — `storageAdapter` getter
- `.env.example` — B2 variable documentation

## Files to Create
- `.planning/phases/01-6-b2-integration/CONFIG_VALIDATION_REPORT.md`

## Success Criteria
- [ ] All required B2 env vars validated with actionable errors
- [ ] Whitespace trimmed from all string config values
- [ ] Empty values rejected with clear messages
- [ ] Endpoint URL validated (HTTPS, valid format)
- [ ] Region validated (known B2 regions)
- [ ] Bucket name validated (non-empty after trim)
- [ ] No credentials exposed in logs/errors
- [ ] Production config errors visible in logs
- [ ] No silent fallback to local storage when B2 explicitly selected but misconfigured

## Dependencies
- Requires AUDIT_SUMMARY.md from Plan 01-01