/* -------------------------------------------------------------------------
   Health Endpoints Tests
   -------------------------------------------------------------------------
   Tests for /health/live, /health/ready, /api/status states.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Read the source file synchronously to avoid async issues
const healthSource = readFileSync('./src/middleware/healthEndpoints.js', 'utf-8');

// Extract all function bodies once - use more specific markers to avoid comment matches
let fnStart = healthSource.indexOf('export function livenessHandler(_req, res)');
let fnEnd = healthSource.indexOf('export async function readinessHandler(_req, res)');
const liveHandler = healthSource.substring(fnStart, fnEnd);

fnStart = healthSource.indexOf('export async function readinessHandler(_req, res)');
fnEnd = healthSource.indexOf('export async function statusHandler(_req, res)');
const readyHandler = healthSource.substring(fnStart, fnEnd);

fnStart = healthSource.indexOf('export async function statusHandler(_req, res)');
fnEnd = healthSource.indexOf('export function registerHealthEndpoints(app)');
const statusHandler = healthSource.substring(fnStart, fnEnd);

fnStart = healthSource.indexOf('export function registerHealthEndpoints(app)');
const registerFn = healthSource.substring(fnStart);

describe('Health Endpoints', () => {
  describe('/health/live', () => {
    it('returns 200 immediately without dependency checks', () => {
      assert.ok(liveHandler.includes('status: \'alive\''),
        'livenessHandler should return alive status');
      assert.ok(liveHandler.includes('res.json'),
        'livenessHandler should return JSON response');
      // Should not check any dependencies
      assert.ok(!liveHandler.includes('mongoose') &&
                !liveHandler.includes('redis') &&
                !liveHandler.includes('checkStorageHealth') &&
                !liveHandler.includes('getRateLimiterStatus'),
        'livenessHandler should not check any dependencies');
    });

    it('includes timestamp, uptime, and instanceId', () => {
      assert.ok(liveHandler.includes('timestamp') &&
                liveHandler.includes('uptime') &&
                liveHandler.includes('instanceId'),
        'livenessHandler should include timestamp, uptime, and instanceId');
    });
  });

  describe('/health/ready', () => {
    it('checks database readyState and Redis availability', () => {
      assert.ok(readyHandler.includes('mongoose.connection.readyState'),
        'readinessHandler should check mongoose readyState');
      assert.ok(readyHandler.includes('getRateLimiterStatus'),
        'readinessHandler should check Redis availability');
    });

    it('returns 503 when database not connected', () => {
      assert.ok(readyHandler.includes('res.status(ready ? 200 : 503)'),
        'readinessHandler should return 503 when not ready');
    });

    it('static mode only requires Redis', () => {
      assert.ok(readyHandler.includes('isStaticMode') &&
                readyHandler.includes('ready = isStaticMode ? redisReady : (dbReady && redisReady)'),
        'Static mode should only require Redis');
    });

    it('database mode requires both DB and Redis', () => {
      assert.ok(readyHandler.includes('dbReady && redisReady'),
        'Database mode should require both DB and Redis');
    });
  });

  describe('/api/status', () => {
    it('reports connection_failed state when DB configured but not connected', () => {
      assert.ok(statusHandler.includes('connection_failed'),
        'statusHandler should report connection_failed state');
      assert.ok(statusHandler.includes('readyState !== 2'),
        'Should only report connection_failed when not connecting');
    });

    it('reports actual database state without waiting', () => {
      assert.ok(statusHandler.includes('mongoose.connection.readyState'),
        'Should check readyState');
      assert.ok(!statusHandler.includes('await connectDB') &&
                !statusHandler.includes('await dbReady'),
        'Should not wait for connections');
    });

    it('includes Redis status', () => {
      assert.ok(statusHandler.includes('redis:') &&
                statusHandler.includes('rateLimiterStatus'),
        'Should include Redis status');
    });

    it('reports provider as unavailable when DB configured but not connected', () => {
      assert.ok(statusHandler.includes('unavailable') &&
                statusHandler.includes('dbConnected ? \'database\' : (dbConfigured ? \'unavailable\' : \'static\')'),
        'Should report unavailable when DB configured but not connected');
    });
  });

  describe('registerHealthEndpoints', () => {
    it('registers all three endpoints', () => {
      assert.ok(registerFn.includes('/health/live') &&
                registerFn.includes('/health/ready'),
        'Should register liveness and readiness endpoints');
    });
  });
});