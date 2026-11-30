# Vercel API Testing Standards

**Status:** MANDATORY  
**Applies to:** All production API testing, CI/CD, manual verification, documentation  
**Effective:** Immediately  

---

## Why `vercel curl` Is Prohibited

The `vercel curl` CLI command has a known argument parsing bug that generates malformed HTTP requests:

### The Bug

When `vercel curl` is used with certain flag combinations, it incorrectly parses arguments and generates malformed `curl` commands:

| User Command | Generated curl (Internal) | Result |
|--------------|---------------------------|--------|
| `vercel curl -X -H "Content-Type: application/json" -d '...' <url>` | `curl --url https://app.vercel.app/POST -X -H "Content-Type: application/json" -d '...' <url>` | `requestMethod: "-H"`, `requestPath: "/POST"` |
| `vercel curl -H "Content-Type: application/json" -d '...' <url>` | `curl --url "https://app.vercel.app/Content-Type: application/json" -H -d '...' <url>` | `requestMethod: "GET"`, `requestPath: "/Content-Type: application/json"` |

### Consequences

- **HTTP 400** - Malformed request
- **Runtime Timeout (300s)** - Function hangs until Vercel platform timeout
- **False alerts** - Appears as application defect when it's a test tool bug
- **Wasted execution time** - 5 minutes per timeout × function invocation cost

### Historical Incident

On 2026-11-30, four timeout events occurred on deployment `dpl_FCa39KYkUVPGCt8NbKd52w8fH5bh`:

```
requestMethod: "-H"
requestPath: "/POST" or "/api/auth/register"
Runtime Timeout Error: Task timed out after 300 seconds
```

All caused by malformed `vercel curl` commands during manual testing.

---

## Required: Standard curl Only

### Correct Patterns

```bash
# GET request
curl -X GET https://astrovetro-root.vercel.app/health

# POST with JSON body
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret"}' \
  https://astrovetro-root.vercel.app/api/auth/login

# POST with cookie jar for session persistence
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","password":"secret"}' \
  -c cookies.txt \
  https://astrovetro-root.vercel.app/api/auth/register

# GET with existing session
curl -X GET \
  -b cookies.txt \
  https://astrovetro-root.vercel.app/api/auth/me

# Logout with CSRF protection
curl -X POST \
  -H "Origin: https://astrovetro-root.vercel.app" \
  -H "Referer: https://astrovetro-root.vercel.app/" \
  -b cookies.txt \
  https://astrovetro-root.vercel.app/api/auth/logout
```

### Required Flags

| Flag | Purpose |
|------|---------|
| `-X METHOD` | Explicit HTTP method (GET, POST, PUT, PATCH, DELETE) |
| `-H "Header: value"` | Request headers (repeatable) |
| `-d 'data'` | Request body (JSON string or @file) |
| `-c file` | Save cookies to jar (for login) |
| `-b file` | Load cookies from jar (for authenticated requests) |
| `--connect-timeout 10` | Connection timeout (seconds) |
| `--max-time 30` | Maximum execution time (seconds) |
| `--fail-with-body` | Fail on HTTP >= 400 but output body |

---

## Centralized Testing Script

Use the project's standardized script:

```bash
# Location
./scripts/api-test.sh

# Usage
./scripts/api-test.sh <METHOD> <URL> [OPTIONS]

# Methods: GET, POST, PUT, PATCH, DELETE
# Options:
#   -H, --header <header>     Add header (repeatable)
#   -d, --data <data>         Request body
#   -c, --cookie-jar <file>   Save cookies to file
#   -b, --cookie <file>       Load cookies from file
#   -o, --output <file>       Save response to file
#   --connect-timeout <sec>   Connection timeout (default: 10)
#   --max-time <sec>          Max execution time (default: 30)

# Examples
./scripts/api-test.sh GET https://astrovetro-root.vercel.app/health
./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"secret"}'
```

### Safety Defaults

- Connection timeout: 10 seconds
- Maximum execution time: 30 seconds
- No unlimited retries
- No automatic production data deletion
- Returns nonzero exit code on HTTP >= 400

---

## Authentication Verification Script

For complete production auth workflow verification:

```bash
./scripts/verify-auth-production.sh [OPTIONS]

# Options:
#   --base-url <url>        Base URL (default: https://astrovetro-root.vercel.app)
#   --email <email>         Test email (default: auto-generated unique)
#   --password <password>   Test password (default: auto-generated)
#   --cleanup               Delete test user after verification
#   --confirm-cleanup       Confirm destructive cleanup
#   --skip-cleanup          Skip cleanup (default)
#   --verbose               Verbose output

# Executes:
#   1. Health endpoint check
#   2. Signup with unique test identity
#   3. Login with created account
#   4. Protected /api/auth/me request
#   5. Invalid password rejection
#   6. Unauthorized /me rejection
#   7. Logout / token revocation
#   8. Safe test-user cleanup (with --cleanup --confirm-cleanup)
```

### Safety Guarantees

- Uses unique test email with timestamp (e.g., `astrovetro-verify-20261130120000-1234@example.com`)
- Never uses existing customer accounts
- Never prints passwords or tokens
- Never deletes records not created by this script
- Requires explicit `--cleanup --confirm-cleanup` for cleanup
- Never executes destructive operations in CI

---

## Documentation Standards

### In Documentation

| Context | Requirement |
|---------|-------------|
| Production testing examples | Use standard `curl` with explicit `-X METHOD` |
| CI/CD examples | Use standard `curl` or project scripts |
| Local development | Use standard `curl` or project scripts |
| Historical bug references | Document as "malformed `vercel curl`" with explanation |

### Prohibited in Documentation

- `vercel curl -X -H ...` (missing method)
- `vercel curl -H ...` (without explicit method for POST)
- Any `vercel curl` for production API testing

---

## CI/CD Guardrails

### Automated Detection

The CI pipeline includes a check that scans for prohibited patterns:

```yaml
# In .github/workflows/ci.yml (or similar)
- name: Check for prohibited vercel curl patterns
  run: |
    if grep -r "vercel curl" --include="*.sh" --include="*.mjs" --include="*.yml" --include="*.yaml" . 2>/dev/null | grep -v node_modules | grep -v ".md:"; then
      echo "ERROR: Found prohibited 'vercel curl' usage"
      exit 1
    fi
```

### Prohibited Patterns

| Pattern | Severity | Action |
|---------|----------|--------|
| `vercel curl -X -H` | ERROR | Block commit |
| `vercel curl -H` (for POST/PUT/PATCH/DELETE) | ERROR | Block commit |
| `vercel curl` in executable scripts | ERROR | Block commit |
| `vercel curl` in CI workflows | ERROR | Block commit |

### Allowed References

| Context | Allowed |
|---------|---------|
| Bug reports explaining historical issue | ✅ |
| Root cause analysis documents | ✅ |
| Commit messages referencing the bug | ✅ |
| Code comments explaining why not to use | ✅ |

---

## Production Testing Checklist

Before running any production test:

- [ ] Using standard `curl` or `./scripts/api-test.sh`
- [ ] Explicit HTTP method specified (`-X GET/POST/PUT/PATCH/DELETE`)
- [ ] Connection timeout set (`--connect-timeout 10`)
- [ ] Max execution time set (`--max-time 30`)
- [ ] Unique test identity (timestamped email)
- [ ] No existing customer data used
- [ ] No passwords/tokens printed to logs
- [ ] Test cleanup planned (or explicitly skipped with acknowledgment)

---

## Agent Guidance

> **Never use `vercel curl` for API testing. Use standard curl with explicit HTTP methods, bounded timeouts, and correctly ordered arguments.**

This instruction applies to:
- All automated testing
- Manual verification
- CI/CD pipeline scripts
- Documentation examples
- Debugging sessions

If you need to test against production, use:
1. `./scripts/api-test.sh` for single requests
2. `./scripts/verify-auth-production.sh` for full auth workflow
3. Standard `curl` with explicit arguments

---

## Quick Reference Card

| Task | Command |
|------|---------|
| Health check | `./scripts/api-test.sh GET https://astrovetro-root.vercel.app/health` |
| Signup | `./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/register -H "Content-Type: application/json" -d '{"name":"Test","email":"test@example.com","password":"secret"}' -c cookies.txt` |
| Login | `./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/login -H "Content-Type: application/json" -d '{"email":"user@example.com","password":"secret"}' -c cookies.txt` |
| Protected endpoint | `./scripts/api-test.sh GET https://astrovetro-root.vercel.app/api/auth/me -b cookies.txt` |
| Logout | `./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/logout -H "Origin: https://astrovetro-root.vercel.app" -H "Referer: https://astrovetro-root.vercel.app/" -b cookies.txt` |
| Full auth verification | `./scripts/verify-auth-production.sh` |

---

## Enforcement

This standard is enforced by:
1. CI pipeline checks
2. Code review requirements
3. Agent instruction hierarchy
4. Documentation review

**Violations will block merges and deployments.**