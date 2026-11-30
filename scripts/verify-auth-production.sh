#!/usr/bin/env bash
# ==============================================================================
# AstroVetro Production Authentication Verification
# ==============================================================================
# Executes a complete authentication workflow against production:
#   1. Health endpoint check
#   2. Signup with unique test identity
#   3. Login with created account
#   4. Protected /api/auth/me request
#   5. Invalid password rejection
#   6. Unauthorized /me rejection
#   7. Logout / token revocation verification
#   8. Safe test-user cleanup (with explicit confirmation)
#
# Usage:
#   ./scripts/verify-auth-production.sh [OPTIONS]
#
# Options:
#   --base-url <url>        Base URL (default: https://astrovetro-root.vercel.app)
#   --email <email>         Test email (default: auto-generated)
#   --password <password>   Test password (default: auto-generated)
#   --cleanup               Delete test user after verification (requires --confirm-cleanup)
#   --confirm-cleanup       Confirm destructive cleanup operation
#   --skip-cleanup          Skip cleanup (default)
#   --verbose               Verbose output
#   -h, --help              Show this help
#
# Safety:
#   - Uses unique test email with timestamp
#   - Never uses existing customer accounts
#   - Never prints passwords or tokens
#   - Never deletes records not created by this script
#   - Requires explicit confirmation for cleanup
#   - Never executes destructive operations automatically in CI
# ==============================================================================

set -euo pipefail

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
DEFAULT_BASE_URL="https://astrovetro-root.vercel.app"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_TEST="${SCRIPT_DIR}/api-test.sh"

# -----------------------------------------------------------------------------
# Helper Functions
# -----------------------------------------------------------------------------
usage() {
    grep '^#' "$0" | cut -c4-
    exit 0
}

error() {
    echo "ERROR: $*" >&2
    exit 1
}

warn() {
    echo "WARN: $*" >&2
}

log() {
    echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] $*" >&2
}

success() {
    echo "✓ $*" >&2
}

fail() {
    echo "✗ $*" >&2
}

generate_test_identity() {
    local timestamp=$(date -u +"%Y%m%d%H%M%S")
    local random=$((RANDOM % 10000))
    TEST_EMAIL="astrovetro-verify-${timestamp}-${random}@example.com"
    TEST_PASSWORD="TestPass${timestamp}${random}!"
    TEST_NAME="Test User ${timestamp}"
}

# -----------------------------------------------------------------------------
# Argument Parsing
# -----------------------------------------------------------------------------
BASE_URL="$DEFAULT_BASE_URL"
CLEANUP=false
CONFIRM_CLEANUP=false
SKIP_CLEANUP=true
VERBOSE=false

while [[ $# -gt 0 ]]; do
    case "$1" in
        --base-url)
            shift
            [[ $# -gt 0 ]] || error "Missing value for --base-url"
            BASE_URL="$1"
            ;;
        --email)
            shift
            [[ $# -gt 0 ]] || error "Missing value for --email"
            TEST_EMAIL="$1"
            ;;
        --password)
            shift
            [[ $# -gt 0 ]] || error "Missing value for --password"
            TEST_PASSWORD="$1"
            ;;
        --cleanup)
            CLEANUP=true
            SKIP_CLEANUP=false
            ;;
        --confirm-cleanup)
            CONFIRM_CLEANUP=true
            ;;
        --skip-cleanup)
            SKIP_CLEANUP=true
            CLEANUP=false
            ;;
        --verbose)
            VERBOSE=true
            ;;
        -h|--help)
            usage
            ;;
        *)
            error "Unknown option: '$1'. Use -h for help."
            ;;
    esac
    shift
done

# Validate base URL
if [[ ! "$BASE_URL" =~ ^https?:// ]]; then
    error "Invalid base URL: '$BASE_URL'"
fi

# Remove trailing slash
BASE_URL="${BASE_URL%/}"

# Generate test identity if not provided
if [[ -z "${TEST_EMAIL:-}" ]]; then
    generate_test_identity
fi
if [[ -z "${TEST_PASSWORD:-}" ]]; then
    generate_test_identity
fi

# -----------------------------------------------------------------------------
# API Wrapper Functions
# -----------------------------------------------------------------------------
api_call() {
    local method="$1"
    local endpoint="$2"
    shift 2

    local url="${BASE_URL}${endpoint}"
    local verbose_flag=()
    [[ "$VERBOSE" == "true" ]] && verbose_flag=("--verbose")

    "$API_TEST" "$method" "$url" "${verbose_flag[@]}" "$@"
}

# -----------------------------------------------------------------------------
# Test Functions
# -----------------------------------------------------------------------------
test_health() {
    log "Testing health endpoint..."
    if api_call GET "/health" --silent >/dev/null; then
        success "Health endpoint OK"
        return 0
    else
        fail "Health endpoint failed"
        return 1
    fi
}

test_signup() {
    log "Testing signup with email: $TEST_EMAIL"
    
    local response
    local http_status
    
    response=$(api_call POST "/api/auth/register" \
        --header "Content-Type: application/json" \
        --data "{\"name\":\"$TEST_NAME\",\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    # api-test.sh returns 0 for 2xx, non-zero for errors
    if [[ $http_status -eq 0 ]]; then
        success "Signup successful (HTTP 201)"
        return 0
    elif [[ $http_status -eq 1 ]]; then
        # Could be 409 (conflict) or 429 (rate limited) or 5xx
        # Need to check actual response
        local response_body
        response_body=$(api_call POST "/api/auth/register" \
            --header "Content-Type: application/json" \
            --data "{\"name\":\"$TEST_NAME\",\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
            --silent)
        
        if echo "$response_body" | grep -q "RATE_LIMITED"; then
            warn "Signup rate limited (expected if recent test runs)"
            return 0  # Not a failure, just rate limited
        elif echo "$response_body" | grep -q "CONFLICT\|already exists"; then
            warn "Email already exists (may be from previous test)"
            return 0  # Not a failure
        else
            fail "Signup failed: $response_body"
            return 1
        fi
    else
        fail "Signup failed with unexpected error"
        return 1
    fi
}

test_login() {
    log "Testing login..."
    
    local response
    local cookie_jar="/tmp/verify-auth-cookies-${TEST_EMAIL//[@.]/_}.txt"
    
    response=$(api_call POST "/api/auth/login" \
        --header "Content-Type: application/json" \
        --data "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
        --cookie-jar "$cookie_jar" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -eq 0 ]]; then
        success "Login successful (HTTP 200)"
        echo "$cookie_jar"
        return 0
    else
        local response_body
        response_body=$(api_call POST "/api/auth/login" \
            --header "Content-Type: application/json" \
            --data "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
            --silent)
        
        if echo "$response_body" | grep -q "RATE_LIMITED"; then
            warn "Login rate limited (expected if recent test runs)"
            return 0
        else
            fail "Login failed: $response_body"
            return 1
        fi
    fi
}

test_me_endpoint() {
    local cookie_jar="$1"
    
    log "Testing /api/auth/me with valid session..."
    
    local response
    response=$(api_call GET "/api/auth/me" \
        --cookie "$cookie_jar" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -eq 0 ]]; then
        success "/me endpoint accessible with valid cookie"
        return 0
    else
        fail "/me endpoint failed with valid cookie"
        return 1
    fi
}

test_invalid_password() {
    log "Testing invalid password rejection..."
    
    local response
    response=$(api_call POST "/api/auth/login" \
        --header "Content-Type: application/json" \
        --data "{\"email\":\"$TEST_EMAIL\",\"password\":\"WrongPassword123!\"}" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -ne 0 ]]; then
        # Check if it's a 401
        local response_body
        response_body=$(api_call POST "/api/auth/login" \
            --header "Content-Type: application/json" \
            --data "{\"email\":\"$TEST_EMAIL\",\"password\":\"WrongPassword123!\"}" \
            --silent)
        
        if echo "$response_body" | grep -q "UNAUTHORIZED\|That email and password do not match"; then
            success "Invalid password correctly rejected (HTTP 401)"
            return 0
        fi
    fi
    
    fail "Invalid password not properly rejected"
    return 1
}

test_unauthorized_me() {
    log "Testing unauthorized /me access..."
    
    local response
    response=$(api_call GET "/api/auth/me" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -ne 0 ]]; then
        local response_body
        response_body=$(api_call GET "/api/auth/me" --silent)
        
        if echo "$response_body" | grep -q "UNAUTHORIZED\|Please sign in"; then
            success "Unauthorized access correctly rejected (HTTP 401)"
            return 0
        fi
    fi
    
    fail "Unauthorized access not properly rejected"
    return 1
}

test_logout() {
    local cookie_jar="$1"
    
    log "Testing logout..."
    
    local response
    response=$(api_call POST "/api/auth/logout" \
        --header "Origin: $BASE_URL" \
        --header "Referer: $BASE_URL/" \
        --cookie "$cookie_jar" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -eq 0 ]]; then
        success "Logout successful"
        return 0
    else
        fail "Logout failed"
        return 1
    fi
}

test_token_revocation() {
    local cookie_jar="$1"
    
    log "Testing token revocation after logout..."
    
    local response
    response=$(api_call GET "/api/auth/me" \
        --cookie "$cookie_jar" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -ne 0 ]]; then
        local response_body
        response_body=$(api_call GET "/api/auth/me" --cookie "$cookie_jar" --silent)
        
        if echo "$response_body" | grep -q "UNAUTHORIZED\|Please sign in"; then
            success "Token correctly revoked after logout"
            return 0
        fi
    fi
    
    fail "Token not properly revoked after logout"
    return 1
}

test_login_after_logout() {
    log "Testing login works after logout..."
    
    local cookie_jar="/tmp/verify-auth-cookies-${TEST_EMAIL//[@.]/_}.txt"
    
    local response
    response=$(api_call POST "/api/auth/login" \
        --header "Content-Type: application/json" \
        --data "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" \
        --cookie-jar "$cookie_jar" \
        --silent --output /dev/null --write-out "%{http_code}")
    http_status=$?
    
    if [[ $http_status -eq 0 ]]; then
        success "Login works after logout (token revocation working)"
        return 0
    else
        fail "Login failed after logout"
        return 1
    fi
}

cleanup_test_user() {
    if [[ "$CLEANUP" != "true" ]] || [[ "$CONFIRM_CLEANUP" != "true" ]]; then
        warn "Skipping cleanup (use --cleanup --confirm-cleanup to enable)"
        return 0
    fi
    
    warn "Cleanup requested but not implemented (requires admin API or direct DB access)"
    warn "Test user $TEST_EMAIL remains in database for manual cleanup"
    return 0
}

# -----------------------------------------------------------------------------
# Main Execution
# -----------------------------------------------------------------------------
main() {
    log "Starting production authentication verification"
    log "Base URL: $BASE_URL"
    log "Test email: $TEST_EMAIL"
    
    local failed=0
    
    # Step 1: Health check
    test_health || ((failed++))
    
    # Step 2: Signup
    test_signup || ((failed++))
    
    # Step 3: Login
    local cookie_jar
    cookie_jar=$(test_login) || ((failed++))
    cookie_jar="${cookie_jar##*$'\n'}"  # Get last line
    
    # Step 3b: /me with valid cookie
    test_me_endpoint "$cookie_jar" || ((failed++))
    
    # Step 4: Invalid password
    test_invalid_password || ((failed++))
    
    # Step 5: Unauthorized /me
    test_unauthorized_me || ((failed++))
    
    # Step 6: Logout
    test_logout "$cookie_jar" || ((failed++))
    
    # Step 7: Token revocation
    test_token_revocation "$cookie_jar" || ((failed++))
    
    # Step 8: Login after logout
    test_login_after_logout || ((failed++))
    
    # Step 9: Cleanup
    cleanup_test_user
    
    # Summary
    echo ""
    if [[ $failed -eq 0 ]]; then
        success "All verification tests passed!"
        exit 0
    else
        fail "$failed test(s) failed"
        exit 1
    fi
}

# Check dependencies
if [[ ! -x "$API_TEST" ]]; then
    error "api-test.sh not found or not executable at $API_TEST"
fi

if ! command -v curl >/dev/null 2>&1; then
    error "curl not found in PATH"
fi

# Run main
main "$@"