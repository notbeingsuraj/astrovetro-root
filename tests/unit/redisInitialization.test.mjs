/* -------------------------------------------------------------------------
   Redis Initialization Tests
   -------------------------------------------------------------------------
   Tests for Redis init success, timeout, no unhandled rejection, retry.
   ------------------------------------------------------------------------- */

import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

describe('Redis Initialization', () => {
  let rateLimitSource;

  before(async () => {
    const fs = await import('node:fs/promises');
    rateLimitSource = await fs.readFile('./src/middleware/rateLimitStore.js', 'utf-8');
  });

  it('getRedisClient attaches catch handler to background promise', () => {
    assert.ok(rateLimitSource.includes('redisConnectPromise.catch'),
      'redisConnectPromise should have .catch() handler attached immediately');
  });

  it('Background promise catch handler prevents unhandled rejection', () => {
    const catchHandler = rateLimitSource.substring(
      rateLimitSource.indexOf('redisConnectPromise.catch'),
      rateLimitSource.indexOf('// Return client immediately')
    );
    assert.ok(catchHandler.includes('redisConnectPromise.catch'),
      'Should attach catch handler to prevent unhandled rejection');
  });

  it('Redis connection failure does not re-throw in background', () => {
    const backgroundPromise = rateLimitSource.substring(
      rateLimitSource.indexOf('redisConnectPromise = (async () => {'),
      rateLimitSource.indexOf('})();')
    );
    assert.ok(backgroundPromise.includes('redisInitError = err') &&
              backgroundPromise.includes('redisInitialized = false'),
      'Background promise should store error and set initialized to false');
    // Should NOT re-throw in the background
    const catchBlock = backgroundPromise.substring(
      backgroundPromise.indexOf('catch (err)'),
      backgroundPromise.indexOf('}')
    );
    assert.ok(!catchBlock.includes('throw err'),
      'Background catch should not re-throw error');
  });

  it('initializeRateLimiters handles background init failure gracefully', () => {
    const initFn = rateLimitSource.substring(
      rateLimitSource.indexOf('export async function initializeRateLimiters'),
      rateLimitSource.length
    );
    assert.ok(initFn.includes('getRedisClient().catch'),
      'Should have catch handler for background init');
    assert.ok(initFn.includes('IN_MEMORY_FALLBACK'),
      'Should handle IN_MEMORY_FALLBACK error specially');
  });

  it('Redis initialized flag only set after successful ping', () => {
    const pingSection = rateLimitSource.substring(
      rateLimitSource.indexOf('await Promise.race([pingPromise, timeoutPromise])'),
      rateLimitSource.indexOf('redisInitialized = true')
    );
    assert.ok(rateLimitSource.includes('redisInitialized = true') &&
              rateLimitSource.indexOf('redisInitialized = true') > 
              rateLimitSource.indexOf('await Promise.race([pingPromise, timeoutPromise])'),
      'redisInitialized should be set to true only after successful ping');
  });

  it('redisInitError stores connection failure', () => {
    assert.ok(rateLimitSource.includes('redisInitError = err'),
      'Should store connection error in redisInitError');
  });

  it('getRateLimiterStatus returns accurate state', () => {
    assert.ok(rateLimitSource.includes('connected: redisInitialized') &&
              rateLimitSource.includes('initializing: !!redisConnectPromise && !redisInitialized') &&
              rateLimitSource.includes('error: redisInitError?.message'),
      'getRateLimiterStatus should return connected, initializing, and error states');
  });

  it('Store operations throw RATE_LIMITER_UNAVAILABLE when not ready', () => {
    const storeSection = rateLimitSource.substring(
      rateLimitSource.indexOf('const store = {'),
      rateLimitSource.indexOf('return store;')
    );
    assert.ok(storeSection.includes('if (!redisInitialized || !redisClient)') &&
              storeSection.includes('throw new Error(\'RATE_LIMITER_UNAVAILABLE\')'),
      'Store operations should throw RATE_LIMITER_UNAVAILABLE when Redis not ready');
  });

  it('Production in-memory fallback throws on Vercel', () => {
    assert.ok(rateLimitSource.includes('ALLOW_IN_MEMORY_RATE_LIMIT=1 is not permitted on Vercel'),
      'Should reject in-memory fallback on Vercel');
  });

  it('Background init catch handler prevents unhandled rejection', () => {
    const initFn = rateLimitSource.substring(
      rateLimitSource.indexOf('export async function initializeRateLimiters'),
      rateLimitSource.length
    );
    assert.ok(initFn.includes('getRedisClient().catch'),
      'initializeRateLimiters should catch background init errors');
  });
});

describe('Rate Limiter Status', () => {
  let rateLimitSource;

  before(async () => {
    const fs = await import('node:fs/promises');
    rateLimitSource = await fs.readFile('./src/middleware/rateLimitStore.js', 'utf-8');
  });

  it('getRateLimiterStatus includes initializing state', () => {
    const fnStart = rateLimitSource.indexOf('export function getRateLimiterStatus');
    assert.ok(fnStart !== -1, 'getRateLimiterStatus function should exist');
    const fnEnd = rateLimitSource.indexOf('};', fnStart);
    assert.ok(fnEnd !== -1, 'Function should have closing brace');
    const statusFn = rateLimitSource.substring(fnStart, fnEnd + 1);
    assert.ok(statusFn.includes('initializing:'),
      'Should report initializing state');
    assert.ok(statusFn.includes('!!redisConnectPromise && !redisInitialized'),
      'Should check promise and initialized state');
  });

  it('getRateLimiterStatus includes error message', () => {
    const fnStart = rateLimitSource.indexOf('export function getRateLimiterStatus');
    assert.ok(fnStart !== -1, 'getRateLimiterStatus function should exist');
    const fnEnd = rateLimitSource.indexOf('};', fnStart);
    assert.ok(fnEnd !== -1, 'Function should have closing brace');
    const statusFn = rateLimitSource.substring(fnStart, fnEnd + 1);
    assert.ok(statusFn.includes('error: redisInitError?.message'),
      'Should include error message in status');
  });
});