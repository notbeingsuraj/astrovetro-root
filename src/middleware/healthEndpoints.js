/* -------------------------------------------------------------------------
   Health Endpoints — liveness, readiness, and status
   -------------------------------------------------------------------------

   Three endpoints for different purposes:

   1. /health/live (liveness probe) — returns 200 immediately
      Used by orchestrators to know if the process is alive.
      MUST NOT check any dependencies — process is alive if it responds.

   2. /health/ready (readiness probe) — checks DB and Redis
      Used by orchestrators to know if the instance can serve traffic.
      Returns 503 if database not connected or Redis not available.

   3. /api/status — detailed status for monitoring
      Independent of database initialization. Returns current state.
      Does NOT wait for connections — reports actual readyState.

   ------------------------------------------------------------------------- */

import mongoose from 'mongoose';
import { checkStorageHealth } from '../utils/storage.js';
import { getRateLimiterStatus } from './rateLimitStore.js';

/**
 * Liveness endpoint — returns 200 immediately if process is alive.
 * NO dependency checks. Used for liveness probes (k8s, Vercel, etc.).
 */
export function livenessHandler(_req, res) {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    instanceId: process.env.VERCEL_INVOCATION_ID
      || process.env.AWS_LAMBDA_FUNCTION_NAME
      || `local-${process.pid}-${Date.now().toString(36)}`,
  });
}

/**
 * Readiness endpoint — checks if instance can serve traffic.
 * Returns 503 if database not connected or Redis not available.
 * Used for readiness probes.
 */
export async function readinessHandler(_req, res) {
  const readyState = mongoose.connection.readyState;
  const dbConfigured = process.env.DATABASE_URL || process.env.MONGODB_URI;
  let dbReady = false;
  let dbStatus = 'unknown';

  switch (readyState) {
    case 0: dbStatus = 'disconnected'; break;
    case 1: dbStatus = 'connected'; dbReady = true; break;
    case 2: dbStatus = 'connecting'; break;
    case 3: dbStatus = 'disconnecting'; break;
    default: dbStatus = 'unknown';
  }

  // Check Redis availability
  const rateLimiterStatus = getRateLimiterStatus();
  const redisReady = rateLimiterStatus?.redis?.connected ?? false;

  // Determine overall readiness
  // In static mode (no DB), we're ready if Redis is available
  // In database mode, we need both DB and Redis
  const isStaticMode = !dbConfigured;
  const ready = isStaticMode ? redisReady : (dbReady && redisReady);

  const checks = {
    status: ready ? 'ready' : 'not ready',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: {
      status: dbStatus,
      configured: !!dbConfigured,
      ready: dbReady,
      readyState: mongoose.connection.readyState,
    },
    redis: {
      ready: redisReady,
      ...rateLimiterStatus?.redis,
    },
    mode: isStaticMode ? 'static' : 'database',
  };

  res.status(ready ? 200 : 503).json(checks);
}

/**
 * Detailed status endpoint — for monitoring and debugging.
 * Reports actual current state without waiting for connections.
 * Does NOT trigger reconnections.
 */
export async function statusHandler(_req, res) {
  const readyState = mongoose.connection.readyState;
  let dbStatus;

  switch (readyState) {
    case 0: dbStatus = 'disconnected'; break;
    case 1: dbStatus = 'connected'; break;
    case 2: dbStatus = 'connecting'; break;
    case 3: dbStatus = 'disconnecting'; break;
    default: dbStatus = 'unknown';
  }

  // Check if we have a connection failure (configured but not connected and not connecting)
  const dbConfigured = !!(process.env.DATABASE_URL || process.env.MONGODB_URI);
  const dbConnected = mongoose.connection.readyState === 1;
  
  // If DB is configured but not connected and not connecting, it's a failure state
  if (dbConfigured && !dbConnected && readyState !== 2) {
    dbStatus = 'connection_failed';
  }

  const storageHealth = await checkStorageHealth();
  const rateLimiterStatus = getRateLimiterStatus();

  const providerName = dbConnected ? 'database' : (dbConfigured ? 'unavailable' : 'static');

  res.json({
    success: true,
    data: {
      provider: providerName,
      database: dbConnected,
      databaseState: dbStatus,
      configured: dbConfigured,
      connected: dbConnected,
      writable: dbConnected,
      paymentsLive: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
      note: dbConnected
        ? 'Commerce is live: accounts, saved addresses, cart, wishlist, orders and tracking are all persistent.'
        : dbConfigured
          ? 'Database connecting... Orders, bookings, accounts, contact and newsletter will be available once connected.'
          : 'Catalogue browsing only. Orders, bookings, accounts, contact and newsletter are unavailable until a database is configured.',
      storage: {
        provider: storageHealth.provider,
        configured: storageHealth.configured,
        available: storageHealth.available,
      },
      redis: {
        ready: rateLimiterStatus?.redis?.connected ?? false,
        ...rateLimiterStatus?.redis,
      },
    },
    meta: {
      provider: providerName,
      database: dbConnected,
      databaseState: dbStatus,
      configured: dbConfigured,
      connected: dbConnected,
      writable: dbConnected,
      paymentsLive: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET,
      storage: storageHealth.provider,
      redis: rateLimiterStatus?.redis?.connected ?? false,
    },
  });
}

/**
 * Register all health endpoints on the Express app.
 * These MUST be registered BEFORE any database-dependent middleware.
 */
export function registerHealthEndpoints(app) {
  app.get('/health/live', livenessHandler);
  app.get('/health/ready', readinessHandler);
  // /api/status is handled separately in server.js to maintain existing behavior
  // but can also be registered here if preferred
}