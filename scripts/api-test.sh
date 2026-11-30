#!/usr/bin/env bash
# ==============================================================================
# AstroVetro API Testing Script
# ==============================================================================
# Standardized API testing using system curl with safe defaults.
# Prohibits vercel curl usage. Uses explicit HTTP methods, bounded timeouts,
# and correctly ordered arguments.
#
# Usage:
#   ./scripts/api-test.sh <METHOD> <URL> [OPTIONS]
#
# Methods: GET, POST, PUT, PATCH, DELETE
#
# Options:
#   -H, --header <header>     Add header (can be repeated)
#   -d, --data <data>         Request body (JSON string or @file)
#   -c, --cookie-jar <file>   Cookie jar file for session persistence
#   -b, --cookie <file>       Load cookies from file
#   -o, --output <file>       Save response body to file
#   -s, --silent              Suppress progress meter
#   -v, --verbose             Verbose output
#   --connect-timeout <sec>   Connection timeout (default: 10)
#   --max-time <sec>          Maximum execution time (default: 30)
#   -h, --help                Show this help
#
# Examples:
#   ./scripts/api-test.sh GET https://astrovetro-root.vercel.app/health
#   ./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/login \
#       -H "Content-Type: application/json" \
#       -d '{"email":"user@example.com","password":"secret"}'
#   ./scripts/api-test.sh POST https://astrovetro-root.vercel.app/api/auth/register \
#       -H "Content-Type: application/json" \
#       -d '{"name":"Test","email":"test@example.com","password":"secret"}' \
#       -c cookies.txt
#   ./scripts/api-test.sh GET https://astrovetro-root.vercel.app/api/auth/me \
#       -b cookies.txt
# ==============================================================================

set -euo pipefail

# -----------------------------------------------------------------------------
# Configuration
# -----------------------------------------------------------------------------
DEFAULT_CONNECT_TIMEOUT=10
DEFAULT_MAX_TIME=30
VALID_METHODS=("GET" "POST" "PUT" "PATCH" "DELETE")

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

validate_url() {
    local url="$1"
    if [[ ! "$url" =~ ^https?:// ]]; then
        error "Invalid URL: '$url' (must start with http:// or https://)"
    fi
    # Basic URL structure validation
    if [[ ! "$url" =~ ^https?://[^/]+(/.*)?$ ]]; then
        error "Invalid URL format: '$url'"
    fi
}

validate_method() {
    local method="$1"
    for m in "${VALID_METHODS[@]}"; do
        if [[ "$method" == "$m" ]]; then
            return 0
        fi
    done
    error "Invalid HTTP method: '$method'. Valid methods: ${VALID_METHODS[*]}"
}

sanitize_header() {
    local header="$1"
    # Basic validation - no newlines, reasonable length
    if [[ "$header" == *$'\n'* ]] || [[ "$header" == *$'\r'* ]]; then
        error "Header contains invalid characters (newline): '$header'"
    fi
    if [[ ${#header} -gt 8192 ]]; then
        error "Header too long (>8192 chars)"
    fi
}

# -----------------------------------------------------------------------------
# Argument Parsing
# -----------------------------------------------------------------------------
if [[ $# -lt 2 ]]; then
    usage
fi

METHOD=$(echo "${1}" | tr '[:lower:]' '[:upper:]')  # Uppercase (POSIX compatible)
URL="$2"
shift 2

validate_method "$METHOD"
validate_url "$URL"

# Defaults
CONNECT_TIMEOUT="$DEFAULT_CONNECT_TIMEOUT"
MAX_TIME="$DEFAULT_MAX_TIME"
HEADERS=()
DATA=""
COOKIE_JAR=""
COOKIE_FILE=""
OUTPUT_FILE=""
SILENT=false
VERBOSE=false
EXPLICIT_METHOD=true

# Disable unbound variable check for arrays
set +u

# Parse remaining arguments
while [[ $# -gt 0 ]]; do
    case "$1" in
        -H|--header)
            shift
            [[ $# -gt 0 ]] || error "Missing header value for -H"
            sanitize_header "$1"
            HEADERS+=("$1")
            ;;
        -d|--data)
            shift
            [[ $# -gt 0 ]] || error "Missing data for -d"
            DATA="$1"
            ;;
        -c|--cookie-jar)
            shift
            [[ $# -gt 0 ]] || error "Missing file for -c"
            COOKIE_JAR="$1"
            ;;
        -b|--cookie)
            shift
            [[ $# -gt 0 ]] || error "Missing file for -b"
            COOKIE_FILE="$1"
            ;;
        -o|--output)
            shift
            [[ $# -gt 0 ]] || error "Missing file for -o"
            OUTPUT_FILE="$1"
            ;;
        -s|--silent)
            SILENT=true
            ;;
        -v|--verbose)
            VERBOSE=true
            ;;
        --connect-timeout)
            shift
            [[ $# -gt 0 ]] || error "Missing value for --connect-timeout"
            if [[ ! "$1" =~ ^[0-9]+$ ]] || [[ "$1" -lt 1 ]] || [[ "$1" -gt 300 ]]; then
                error "Invalid connect timeout: '$1' (1-300 seconds)"
            fi
            CONNECT_TIMEOUT="$1"
            ;;
        --max-time)
            shift
            [[ $# -gt 0 ]] || error "Missing value for --max-time"
            if [[ ! "$1" =~ ^[0-9]+$ ]] || [[ "$1" -lt 1 ]] || [[ "$1" -gt 600 ]]; then
                error "Invalid max time: '$1' (1-600 seconds)"
            fi
            MAX_TIME="$1"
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

# -----------------------------------------------------------------------------
# Build curl Command
# -----------------------------------------------------------------------------
CURL_ARGS=(
    "--request" "$METHOD"
    "--connect-timeout" "$CONNECT_TIMEOUT"
    "--max-time" "$MAX_TIME"
    "--fail-with-body"           # Return error on HTTP >= 400, but still output body
    "--show-error"               # Show error on stderr
    "--silent"                   # Suppress progress meter (we'll control output)
)

if [[ "$SILENT" == "true" ]]; then
    CURL_ARGS+=("--silent")
fi

if [[ "$VERBOSE" == "true" ]]; then
    CURL_ARGS+=("--verbose")
fi

for header in "${HEADERS[@]}"; do
    CURL_ARGS+=("--header" "$header")
done

if [[ -n "$DATA" ]]; then
    CURL_ARGS+=("--data" "$DATA")
fi

if [[ -n "$COOKIE_JAR" ]]; then
    CURL_ARGS+=("--cookie-jar" "$COOKIE_JAR")
fi

if [[ -n "$COOKIE_FILE" ]]; then
    CURL_ARGS+=("--cookie" "$COOKIE_FILE")
fi

if [[ -n "$OUTPUT_FILE" ]]; then
    CURL_ARGS+=("--output" "$OUTPUT_FILE")
fi

CURL_ARGS+=("$URL")

# -----------------------------------------------------------------------------
# Execute Request
# -----------------------------------------------------------------------------
log "Executing: curl ${CURL_ARGS[*]}"

# Capture response
RESPONSE_BODY=""
HTTP_STATUS=0

# Use a temp file for response body if not outputting to file
if [[ -n "$OUTPUT_FILE" ]]; then
    # Output to file, capture status separately
    HTTP_STATUS=$(curl "${CURL_ARGS[@]}" --write-out "%{http_code}" 2>/dev/null || echo "000")
else
    # Capture body to variable
    curl_output=$(curl "${CURL_ARGS[@]}" --write-out "\n%{http_code}" 2>/dev/null || echo -e "\n000")
    # Extract status from last line (POSIX compatible)
    HTTP_STATUS=$(echo "$curl_output" | tail -n1)
    # Remove last line (POSIX compatible)
    RESPONSE_BODY=$(echo "$curl_output" | sed '$d')
fi

# -----------------------------------------------------------------------------
# Output Results
# -----------------------------------------------------------------------------
log "HTTP Status: $HTTP_STATUS"

if [[ -n "$OUTPUT_FILE" ]]; then
    log "Response saved to: $OUTPUT_FILE"
else
    echo "$RESPONSE_BODY"
fi

# -----------------------------------------------------------------------------
# Exit Code
# -----------------------------------------------------------------------------
if [[ "$HTTP_STATUS" -ge 200 && "$HTTP_STATUS" -lt 300 ]]; then
    exit 0
elif [[ "$HTTP_STATUS" -ge 400 && "$HTTP_STATUS" -lt 500 ]]; then
    error "Client error: HTTP $HTTP_STATUS"
elif [[ "$HTTP_STATUS" -ge 500 ]]; then
    error "Server error: HTTP $HTTP_STATUS"
else
    error "Request failed: HTTP $HTTP_STATUS (possible timeout or connection error)"
fi