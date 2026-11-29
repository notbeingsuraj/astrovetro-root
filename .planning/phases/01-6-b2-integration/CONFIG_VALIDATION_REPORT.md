# CONFIG_VALIDATION_REPORT.md — B2 Configuration Validation

## Report Date: 2026-11-29

---

## Current Implementation Analysis

### `validateB2Config()` in `src/utils/storage.js` (lines 562-586)

```javascript
function validateB2Config() {
  const required = ['B2_BUCKET_NAME', 'B2_KEY_ID', 'B2_APPLICATION_KEY', 'B2_ENDPOINT', 'B2_REGION'];
  const missing = required.filter((v) => !process.env[v]);
  if (missing.length) {
    throw ApiError.internal(`B2 adapter requires environment variables: ${missing.join(', ')}`);
  }

  const endpoint = process.env.B2_ENDPOINT;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:') {
      throw new Error('B2_ENDPOINT must be a valid HTTPS URL');
    }
  } catch {
    throw ApiError.internal('B2_ENDPOINT must be a valid HTTPS URL');
  }

  return {
    endpoint,
    region: process.env.B2_REGION,
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APPLICATION_KEY,
    bucket: process.env.B2_BUCKET_NAME,
  };
}
```

---

## Issues Found

### 1. No Whitespace Trimming (HIGH)
**Problem:** Environment variables may have leading/trailing whitespace (e.g., bucket name with leading space caused `NoSuchBucket` errors in production).
**Current:** No `.trim()` calls on any string env vars.
**Fix:** Add `.trim()` to all string values.

### 2. No Empty String Check After Trim (HIGH)
**Problem:** `B2_BUCKET_NAME="   "` would pass `!process.env[v]` check but fail at API level.
**Current:** Only checks `!process.env[v]` (truthy check).
**Fix:** Check `!process.env[v]?.trim()` after trimming.

### 3. No Region Validation (MEDIUM)
**Problem:** Invalid region (e.g., `us-east-1` instead of `us-west-004`) would cause endpoint mismatch.
**Current:** No validation against known B2 regions.
**Known B2 Regions:** `us-west-004`, `us-east-005`, `eu-central-003`
**Fix:** Validate region against known list.

### 4. Endpoint/Region Consistency Check (MEDIUM)
**Problem:** `B2_ENDPOINT` region may not match `B2_REGION`.
**Current:** No cross-validation.
**Fix:** Extract region from endpoint hostname and compare with `B2_REGION`.

### 5. No Bucket Accessibility Check (MEDIUM)
**Problem:** Valid credentials but wrong bucket name only fails at first operation.
**Current:** No startup connectivity check.
**Fix:** Optional: lightweight `HeadBucket` or `ListObjectsV2` at startup (may add latency).

### 6. Error Messages Could Be More Actionable (LOW)
**Problem:** Generic "B2 adapter requires..." doesn't specify which vars are missing clearly.
**Current:** Lists missing vars but no hints.
**Fix:** Add hints per variable.

---

## Required Fixes

### Fix 1: Add Whitespace Trimming & Empty Check
```javascript
function validateB2Config() {
  const required = ['B2_BUCKET_NAME', 'B2_KEY_ID', 'B2_APPLICATION_KEY', 'B2_ENDPOINT', 'B2_REGION'];
  
  // Trim all values first
  const trimmed = {};
  for (const key of required) {
    trimmed[key] = process.env[key]?.trim();
  }
  
  const missing = required.filter((v) => !trimmed[v]);
  if (missing.length) {
    throw ApiError.internal(`B2 adapter requires environment variables: ${missing.join(', ')}`);
  }
  
  // ... rest of validation using trimmed values
}
```

### Fix 2: Region Validation
```javascript
const KNOWN_B2_REGIONS = ['us-west-004', 'us-east-005', 'eu-central-003'];

if (!KNOWN_B2_REGIONS.includes(trimmed.B2_REGION)) {
  throw ApiError.internal(`B2_REGION must be one of: ${KNOWN_B2_REGIONS.join(', ')}. Got: ${trimmed.B2_REGION}`);
}
```

### Fix 3: Endpoint/Region Consistency
```javascript
const endpointUrl = new URL(trimmed.B2_ENDPOINT);
const endpointRegion = endpointUrl.hostname.split('.')[1]; // s3.us-west-004.backblazeb2.com → us-west-004
if (endpointRegion !== trimmed.B2_REGION) {
  throw ApiError.internal(`B2_ENDPOINT region (${endpointRegion}) does not match B2_REGION (${trimmed.B2_REGION})`);
}
```

---

## Validation Checklist

| Check | Status | Notes |
|-------|--------|-------|
| Required vars present | ❌ Needs fix | No trim/empty check |
| Whitespace trimmed | ❌ Needs fix | |
| Empty after trim rejected | ❌ Needs fix | |
| Endpoint is HTTPS URL | ✅ Implemented | |
| Region valid | ❌ Needs fix | |
| Endpoint region matches B2_REGION | ❌ Needs fix | |
| Bucket accessibility verified | ❌ Not implemented | Optional at startup |
| Actionable error messages | ⚠️ Partial | Could be improved |

---

## Recommendation

Apply fixes to `validateB2Config()` in `src/utils/storage.js` before proceeding to adapter review. These are defensive fixes that prevent production misconfiguration issues like the leading whitespace bucket name issue previously encountered.