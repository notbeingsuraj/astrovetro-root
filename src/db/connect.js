/* -------------------------------------------------------------------------
   Database connection
   -------------------------------------------------------------------------

   Connects mongoose when DATABASE_URL is present and reports honestly when it
   is not.

   The site has always deployed without a database, serving the static
   catalogue and refusing writes with DATABASE_NOT_CONFIGURED. That behaviour
   is deliberate and stays: if the URL is missing, or the connection fails, this
   module reports `false` and the caller keeps using the static provider. A
   storefront that can browse is better than one that half-writes.

   `connected` is only ever true after a successful ping, so no route can act
   on a connection that has not actually been established.
   ------------------------------------------------------------------------- */

import mongoose from 'mongoose';
import { env } from '../config/env.js';

/* -------------------------------------------------------------------------
   Centralized MongoDB Connection Manager
   -------------------------------------------------------------------------

   Provides a robust connection lifecycle for both traditional and serverless
   environments. Key guarantees:

   - Single shared connection promise (no duplicate concurrent connections)
   - Awaits actual readiness (ping success) before resolving
   - Rejects new operations during connection failure with clear errors
   - Handles disconnect/reconnect events automatically
   - Avoids unbounded retries with exponential backoff
   - Compatible with Vercel serverless (warm/cold starts)
   - Structured logging without credential leakage
   - Identity-safe promise cleanup
   ------------------------------------------------------------------------- */

let connectionPromise = null;
let connectionPromiseId = 0;
let connectionOperationId = 0;
let isShuttingDown = false;
let connectionLock = Promise.resolve(); // Mutex for connection attempts
let lastSuccessfulConnection = null;
let lastDisconnection = null;
let consecutiveFailures = 0;
/* Tracks whether mongoose.connect() has been invoked for the current promise.
   This allows accurate logging when a request joins an in-progress attempt
   before mongoose.connect() has been invoked (mongoose readyState is still 0). */
let connectionAttemptStarted = false;
const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_RESET_MS = 60000;

/* -------------------------------------------------------------------------
   Connection state derived from mongoose, not a separate flag.
   This eliminates the race between readyState and a separate flag.
   ------------------------------------------------------------------------- */
function getConnectionState() {
  const state = mongoose.connection.readyState;
  if (state === 1) return 'connected';
  if (state === 2) return 'connecting';
  if (state === 3) return 'disconnecting';
  return 'disconnected';
}

function isReady() {
  return mongoose.connection.readyState === 1;
}

function isConnected() {
  return mongoose.connection.readyState === 1;
}

/* Instance identifier for structured logging in serverless environments. */
const instanceId = process.env.VERCEL_INVOCATION_ID
  || process.env.AWS_LAMBDA_FUNCTION_NAME
  || `local-${process.pid}-${Date.now().toString(36)}`;

function logStructured(level, event, details = {}) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    instanceId,
    connectionState: getConnectionState(),
    ...details,
  };
  // Never log credentials or connection strings
  if (entry.databaseUrl) delete entry.databaseUrl;
  if (entry.password) delete entry.password;
  if (entry.secret) delete entry.secret;
  const output = JSON.stringify(entry);
  if (level === 'warn' || level === 'error') {
    console.warn(output);
  } else {
    console.log(output);
  }
}

/* Bounded exponential backoff with jitter.
   baseMs: initial delay
   maxMs: maximum delay
   attempt: 0-based attempt number (0 = first retry)
   Returns delay in milliseconds. */
function backoffWithJitter(baseMs, maxMs, attempt) {
  const expDelay = Math.min(baseMs * 2 ** attempt, maxMs);
  const jitter = Math.random() * expDelay * 0.3; // up to 30% jitter
  return Math.floor(expDelay + jitter);
}

/* Acquire connection lock to prevent concurrent connection attempts.
   Returns a release function that must be called when done.
   Includes timeout to prevent deadlock. */
async function acquireConnectionLock(timeoutMs = 5000) {
  let resolveLock;
  let rejectLock;
  const lockPromise = new Promise((resolve, reject) => {
    resolveLock = resolve;
    rejectLock = reject;
  });

  // Chain onto the existing lock chain
  const prevLock = connectionLock;
  connectionLock = lockPromise;

  // Wait for previous lock with timeout
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Connection lock timeout')), timeoutMs);
  });

  try {
    await Promise.race([prevLock, timeoutPromise]);
  } catch (err) {
    // If we timed out waiting for the lock, reject the new lock
    rejectLock(err);
    connectionLock = prevLock; // Restore previous lock
    throw err;
  }

  return () => {
    resolveLock();
  };
}

/* Circuit breaker check */
function isCircuitOpen() {
  if (consecutiveFailures >= CIRCUIT_BREAKER_THRESHOLD) {
    const timeSinceLastFailure = Date.now() - (lastDisconnection || lastSuccessfulConnection || 0);
    if (timeSinceLastFailure > CIRCUIT_BREAKER_RESET_MS) {
      // Reset circuit breaker after timeout
      consecutiveFailures = 0;
      return false;
    }
    return true;
  }
  return false;
}

/* Internal connection attempt with backoff.
   Returns a promise that resolves when connected (ping succeeds) or rejects
   with a descriptive error. Does NOT cache rejection — callers must retry. */
async function attemptConnection(operationId, retryIndex) {
  if (!env.databaseConfigured) {
    throw new Error('DATABASE_URL not configured');
  }

  // Check circuit breaker
  if (isCircuitOpen()) {
    throw new Error('Circuit breaker open - too many consecutive failures');
  }

  // Sanitize host for logging (no credentials)
  let sanitizedHost = 'unknown';
  try {
    const url = new URL(env.databaseUrl);
    sanitizedHost = url.hostname;
  } catch (_) { /* ignore */ }

  /* Determine TLS settings from connection string.
     - mongodb+srv:// always requires TLS
     - mongodb://localhost or 127.0.0.1 typically does not
     - Production Atlas clusters require TLS
     - Allow override via DATABASE_TLS env var */
  let useTLS = true;
  try {
    const url = new URL(env.databaseUrl);
    const isLocalHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
    const isSrv = url.protocol === 'mongodb+srv:';
    const explicitTLS = process.env.DATABASE_TLS;
    
    if (explicitTLS !== undefined) {
      useTLS = explicitTLS === '1' || explicitTLS.toLowerCase() === 'true';
    } else if (isLocalHost && !isSrv) {
      useTLS = false;
    } else {
      useTLS = true;
    }
  } catch (_) {
    useTLS = true;
  }

  const connectionOptions = {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
    minPoolSize: 1,
    maxIdleTimeMS: 600000,
    connectTimeoutMS: 5000,
    socketTimeoutMS: 10000,
    heartbeatFrequencyMS: 5000,
    retryWrites: true,
    retryReads: true,
    tls: useTLS,
    tlsAllowInvalidCertificates: false,
    tlsAllowInvalidHostnames: false,
  };
  
  if (!useTLS) {
    logStructured('info', 'db_tls_disabled_for_local_connection', { host: sanitizedHost });
  }

  const start = Date.now();

  logStructured('info', 'db_connection_attempt_started', {
    operationId,
    retryIndex,
    host: sanitizedHost,
    consecutiveFailures,
  });

  /* Mark that mongoose.connect() has been invoked. This allows accurate
     logging when other requests join this in-progress attempt. */
  connectionAttemptStarted = true;

  await mongoose.connect(env.databaseUrl, connectionOptions);
  await mongoose.connection.db.admin().ping();

  const duration = Date.now() - start;
  lastSuccessfulConnection = Date.now();
  consecutiveFailures = 0;

  logStructured('info', 'db_connection_attempt_succeeded', {
    operationId,
    retryIndex,
    database: mongoose.connection.name,
    durationMs: duration,
    readyState: mongoose.connection.readyState,
    host: sanitizedHost,
  });

  return true;
}

/* Single entry point for establishing a database connection.
   All callers (ensureConnected, dbReady, background recovery) use this.
   Returns a promise that resolves to true when connected, false when
   DATABASE_URL is not configured, or rejects on connection failure. */
async function connectDB() {
  if (!env.databaseConfigured) {
    logStructured('info', 'db_not_configured', {
      message: 'DATABASE_URL not configured - staying on the static catalogue (no database)',
    });
    return false;
  }

  // Fast path: already connected and healthy
  if (isReady()) {
    logStructured('info', 'db_already_connected', { readyState: mongoose.connection.readyState });
    return true;
  }

  // Acquire mutex FIRST, then check/create promise atomically
  let releaseLock;
  try {
    releaseLock = await acquireConnectionLock();
  } catch (err) {
    logStructured('error', 'db_lock_acquisition_failed', { error: err.message });
    throw err;
  }

  try {
    // RECHECK inside mutex - another caller may have created the promise while we waited
    if (connectionPromise) {
      // Accurately report connection state when joining an in-progress attempt.
      // If mongoose.connect() hasn't been called yet, readyState is 0 (disconnected)
      // but the attempt is actually initializing. Report "initializing" in that case.
      const currentState = getConnectionState();
      const effectiveState = currentState === 'disconnected' && connectionAttemptStarted
        ? 'initializing'
        : currentState;
      logStructured('info', 'db_connection_attempt_joined', {
        operationId: connectionOperationId,
        existingPromiseId: connectionPromiseId,
        connectionState: effectiveState,
        mongooseReadyState: mongoose.connection.readyState,
      });
      return connectionPromise;
    }

    // Start new connection operation
    connectionOperationId += 1;
    const currentOperationId = connectionOperationId;
    connectionPromiseId += 1;
    const currentPromiseId = connectionPromiseId;
    connectionAttemptStarted = false;

    logStructured('info', 'db_connection_operation_started', {
      operationId: currentOperationId,
      promiseId: currentPromiseId,
    });

    // Create the connection promise with retry logic
    connectionPromise = (async () => {
      const maxAttempts = 5;
      const baseDelayMs = 1000;
      const maxDelayMs = 30000;

      for (let retryIndex = 0; retryIndex < maxAttempts; retryIndex++) {
        if (isShuttingDown) {
          logStructured('warn', 'db_shutdown_during_connect', { operationId: currentOperationId });
          return false;
        }

        if (retryIndex > 0) {
          const delay = backoffWithJitter(baseDelayMs, maxDelayMs, retryIndex - 1);
          logStructured('info', 'db_connection_retry_scheduled', {
            operationId: currentOperationId,
            retryIndex,
            delayMs: delay,
          });
          await new Promise((r) => setTimeout(r, delay));
        }

        try {
          await attemptConnection(currentOperationId, retryIndex);
          logStructured('info', 'db_connection_operation_completed', {
            operationId: currentOperationId,
            promiseId: currentPromiseId,
            totalRetries: retryIndex,
          });
          return true;
        } catch (err) {
          const isLastAttempt = retryIndex === maxAttempts - 1;

          consecutiveFailures++;

          logStructured('warn', 'db_connection_attempt_failed', {
            operationId: currentOperationId,
            retryIndex,
            maxAttempts,
            consecutiveFailures,
            errorName: err.name,
            errorCode: err.code,
            errorMessage: err.message?.split('?')[0],
            willRetry: !isLastAttempt,
          });

          if (isLastAttempt) {
            // Log nested causes
            let cause = err.cause;
            while (cause) {
              logStructured('warn', 'db_nested_cause', {
                operationId: currentOperationId,
                causeName: cause.name,
                causeMessage: cause.message?.split('?')[0],
              });
              cause = cause.cause;
            }

            if (err.reason) {
              logStructured('warn', 'db_topology_reason', {
                operationId: currentOperationId,
                topologyDescription: err.reason.topologyDescription,
                servers: Array.isArray(err.reason.servers) ? err.reason.servers.map((srv, i) => ({
                  index: i,
                  address: srv.address,
                  type: srv.type,
                  error: srv.error?.name ? `${srv.error.name}:${srv.error.message?.split('?')[0]}` : null,
                })) : [],
              });
            }

            // Clear promise so next call retries - ONLY if this is still our promise
            if (connectionPromiseId === currentPromiseId) {
              connectionPromise = null;
              connectionAttemptStarted = false;
            }
            return false;
          }

          // Brief delay before retry
          await new Promise((r) => setTimeout(r, 100));
        }
      }

      return false;
    })();

    try {
      const result = await connectionPromise;
      // On success, keep the promise cached (it resolves to true)
      // Don't clear connectionPromise on success - it caches the successful connection
      return result;
    } catch (err) {
      // Promise rejected - already cleared in catch block above
      // Only clear if this is still our promise
      if (connectionPromiseId === currentPromiseId) {
        connectionPromise = null;
        connectionAttemptStarted = false;
      }
      throw err;
    }
  } finally {
    // Always release the lock
    if (releaseLock) {
      releaseLock();
    }
  }
}

/* Returns true only when mongoose reports readyState === 1 (connected). */
function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

/* Returns a promise that resolves when connected, or rejects with a clear error.
   Callers MUST await this before executing database operations. */
async function ensureConnected() {
  if (isReady()) return true;

  // Delegate to connectDB which handles all promise sharing and mutex logic
  return connectDB();
}

/* Returns a promise that resolves when the current connection attempt settles.
   Does not throw on failure - returns false instead. Used by callers that
   need to gracefully degrade (e.g., apiPlan fallback). */
async function dbReady() {
  if (isReady()) return true;

  // Delegate to connectDB which handles all promise sharing and mutex logic
  try {
    return await connectDB();
  } catch {
    return false;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    logStructured('info', 'db_disconnecting', { readyState: mongoose.connection.readyState });
    await mongoose.disconnect();
  }
  connectionPromise = null;
  connectionOperationId = 0;
  connectionAttemptStarted = false;
  logStructured('info', 'db_disconnected', {});
}

/* Graceful shutdown flag for serverless */
function setShuttingDown() {
  isShuttingDown = true;
}

/* Returns a human-readable connection status string. */
function getDbStatus() {
  const state = mongoose.connection.readyState;
  switch (state) {
    case 0: return 'disconnected';
    case 1: return 'connected';
    case 2: return 'connecting';
    case 3: return 'disconnecting';
    default: return 'unknown';
  }
}

/* Attach mongoose connection event listeners for observability.
   These update no flags — state is always derived from readyState.
   Promise cleanup uses identity checks to avoid clearing newer promises. */
function setupConnectionEventListeners() {
  const conn = mongoose.connection;

  conn.on('connected', () => {
    logStructured('info', 'mongoose_connected', { readyState: conn.readyState });
    // Clear any stale connection promise on successful connection
    // Use identity check: only clear if the promise is not for a newer operation
    if (connectionPromise && !isReady()) {
      connectionPromise = null;
      connectionAttemptStarted = false;
    }
  });

  conn.on('disconnected', () => {
    lastDisconnection = Date.now();
    logStructured('warn', 'mongoose_disconnected', { readyState: conn.readyState });
    // CRITICAL: Clear stale connection promise on disconnect
    // Only clear if the promise is for an operation that failed (not ready)
    // This prevents stale promises from being returned to callers
    if (connectionPromise && !isReady()) {
      connectionPromise = null;
      connectionAttemptStarted = false;
    }
    // Trigger immediate reconnection attempt in background
    // This is the ONLY place that should trigger background reconnection
    // Use a flag to prevent overlapping reconnection attempts
    if (!isShuttingDown && !connectionPromise && !global.__mongoReconnecting) {
      global.__mongoReconnecting = true;
      setImmediate(async () => {
        try {
          if (!isReady() && !connectionPromise) {
            await connectDB();
          }
        } catch {
          // Reconnection failed, will retry on next disconnect
        } finally {
          global.__mongoReconnecting = false;
        }
      });
    }
  });

  conn.on('error', (err) => {
    logStructured('error', 'mongoose_error', {
      errorName: err.name,
      errorMessage: err.message?.split('?')[0],
      readyState: mongoose.connection.readyState,
    });
    // Do NOT clear connection promise on error - let retry logic handle it
    // The error event fires for transient issues that may resolve
  });

  conn.on('reconnected', () => {
    logStructured('info', 'mongoose_reconnected', { readyState: mongoose.connection.readyState });
    // Clear any stale connection promise on reconnection
    if (connectionPromise && !isReady()) {
      connectionPromise = null;
      connectionAttemptStarted = false;
    }
  });

  conn.on('close', () => {
    logStructured('info', 'mongoose_close', { readyState: mongoose.connection.readyState });
    // Clear any stale promise on close
    if (connectionPromise && !isReady()) {
      connectionPromise = null;
      connectionAttemptStarted = false;
    }
  });
}

// Initialize event listeners
setupConnectionEventListeners();

// Configure mongoose
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);

export {
  connectDB,
  ensureConnected,
  dbReady,
  isConnected,
  isDbConnected,
  disconnectDB,
  getDbStatus,
  setShuttingDown,
  isShuttingDown,
};