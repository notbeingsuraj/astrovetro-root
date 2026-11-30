// In-flight request tracking and graceful drain middleware
// Uses per-request finalized flag on response object to guarantee exactly-once decrement
// Configurable via environment: DRAIN_TIMEOUT_MS (default 30000)

let inFlightCount = 0;
let isDraining = false;
let drainStartTime = null;
const DRAIN_TIMEOUT_MS = parseInt(process.env.DRAIN_TIMEOUT_MS || '30000', 10);

function decrementInFlight(res) {
  // Per-request finalized guard: only decrement if this specific response hasn't finalized yet
  if (res.__drainFinalized) return;
  res.__drainFinalized = true;
  if (inFlightCount > 0) {
    inFlightCount--;
  }
}

export function requestDrainMiddleware(req, res, next) {
  // Skip health checks from drain tracking
  if (req.path === '/health' || req.path === '/api/health') {
    return next();
  }

  if (isDraining) {
    // Server is draining, reject new requests with 503
    const remainingMs = Math.max(0, DRAIN_TIMEOUT_MS - (Date.now() - drainStartTime));
    res.set('Retry-After', Math.ceil(remainingMs / 1000).toString());
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Server is draining, please retry',
      retryAfter: Math.ceil(remainingMs / 1000)
    });
  }

  // Increment in-flight counter
  inFlightCount++;

  // Exactly-once decrement on response finish (successful completion)
  res.on('finish', () => decrementInFlight(res));

  // Exactly-once decrement on response close (client aborted, error, etc.)
  // The per-request guard ensures finish + close cannot double-decrement
  res.on('close', () => decrementInFlight(res));

  next();
}

export function startDrain() {
  if (isDraining) return; // Idempotent
  isDraining = true;
  drainStartTime = Date.now();
  console.log(`[DRAIN] Started draining at ${new Date().toISOString()}, in-flight: ${inFlightCount}`);
}

export function getDrainState() {
  return {
    isDraining,
    inFlightCount,
    drainStartTime,
    elapsedMs: drainStartTime ? Date.now() - drainStartTime : 0,
    timeoutMs: DRAIN_TIMEOUT_MS,
    remainingMs: drainStartTime ? Math.max(0, DRAIN_TIMEOUT_MS - (Date.now() - drainStartTime)) : DRAIN_TIMEOUT_MS
  };
}

export async function waitForDrain() {
  if (!isDraining) return { drained: true, inFlightCount: 0 };

  const startWait = Date.now();
  const checkInterval = 250;

  while (inFlightCount > 0) {
    const elapsed = Date.now() - startWait;
    if (elapsed >= DRAIN_TIMEOUT_MS) {
      console.log(`[DRAIN] Timeout reached (${DRAIN_TIMEOUT_MS}ms), ${inFlightCount} requests still in-flight`);
      return { drained: false, inFlightCount, timedOut: true };
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }

  console.log(`[DRAIN] All requests drained in ${Date.now() - startWait}ms`);
  return { drained: true, inFlightCount: 0 };
}

export function isDrainingState() {
  return isDraining;
}

// For testing: reset state between tests
export function __resetForTesting() {
  inFlightCount = 0;
  isDraining = false;
  drainStartTime = null;
}

export { inFlightCount, isDraining, drainStartTime, DRAIN_TIMEOUT_MS };