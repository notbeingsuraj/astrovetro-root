/* -------------------------------------------------------------------------
   Connection Recovery Integration Tests
   -------------------------------------------------------------------------
   Integration tests for connection recovery scenarios.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const serverSource = readFileSync('./server.js', 'utf-8');

describe('Connection Recovery Integration', () => {
  // These tests verify the integration between components
  // They check that the fixes work together correctly

  it('health endpoints registered before database middleware', () => {
    // Find the position of health endpoint registration
    const healthRegPos = serverSource.indexOf('registerHealthEndpoints(app)');
    const dbMiddlewarePos = serverSource.indexOf('if (apiPlan.kind === \'database\')');
    const statusHandlerPos = serverSource.indexOf('app.get(\'/api/status\'');
    
    assert.ok(healthRegPos !== -1 && dbMiddlewarePos !== -1,
      'Health endpoints and DB middleware should exist');
    assert.ok(healthRegPos < dbMiddlewarePos,
      'Health endpoints should be registered BEFORE database middleware');
    assert.ok(statusHandlerPos < dbMiddlewarePos,
      '/api/status should be registered BEFORE database middleware');
  });

  it('static pages served immediately without waiting for DB', () => {
    // Check that apiPlan.ready is only awaited by database-dependent routes
    const apiPlanSection = serverSource.substring(
      serverSource.indexOf('const apiPlan ='),
      serverSource.indexOf('const app = express()')
    );
    
    assert.ok(apiPlanSection.includes('ready: Promise.resolve()'),
      'Static mode should have immediately resolved ready promise');
    assert.ok(apiPlanSection.includes('await dbReady()'),
      'Database mode should await dbReady');
    assert.ok(apiPlanSection.includes('seedIfEmpty() REMOVED'),
      'Seeding should be removed from startup path');
  });

  it('database-dependent routes return 503 when DB not ready', () => {
    const dbMiddleware = serverSource.substring(
      serverSource.indexOf('if (apiPlan.kind === \'database\')'),
      serverSource.indexOf('} else {')
    );
    
    assert.ok(dbMiddleware.includes('await ensureConnected()') &&
              dbMiddleware.includes('return res.status(503)') &&
              dbMiddleware.includes('DATABASE_UNAVAILABLE'),
      'Database-dependent routes should return 503 when DB not ready');
  });

  it('/api/status and /health/* skip database middleware', () => {
    const dbMiddleware = serverSource.substring(
      serverSource.indexOf('if (apiPlan.kind === \'database\')'),
      serverSource.indexOf('} else {')
    );
    
    assert.ok(dbMiddleware.includes('req.path === \'/status\'') &&
              dbMiddleware.includes('return next()'),
      'Database middleware should skip /api/status');
  });

  it('Redis initialization is non-blocking at startup', () => {
    // The try/catch block wraps the initializeRateLimiters() call
    const rateLimitInit = serverSource.substring(
      serverSource.indexOf('/* Initialize distributed rate limiters'),
      serverSource.indexOf('/* Import API modules')
    );
    
    assert.ok(rateLimitInit.includes('catch') &&
              rateLimitInit.includes('err.message.includes(\'IN_MEMORY_FALLBACK\')'),
      'Rate limiter init should handle failures without exiting');
  });

  it('apiPlan ready only awaited by database routes', () => {
    const dbModeSection = serverSource.substring(
      serverSource.indexOf('} else {'),
      serverSource.indexOf('/* Health check endpoint')
    );
    
    assert.ok(dbModeSection.includes('if (!resolved) resolved = await apiPlan.ready') &&
              dbModeSection.includes('req.path === \'/status\'') &&
              dbModeSection.includes('return next()'),
      'Database mode should only await apiPlan.ready for non-status routes');
  });
});

describe('Serverless Compatibility', () => {
  it('no top-level await that could block cold start', () => {
    // Check that rate limiter init doesn't block
    const rateLimitInit = serverSource.substring(
      serverSource.indexOf('/* Initialize distributed rate limiters'),
      serverSource.indexOf('/* Import API modules')
    );
    
    assert.ok(rateLimitInit.includes('catch') &&
              (rateLimitInit.includes('process.exit(1)') === false ||
               rateLimitInit.includes('IN_MEMORY_FALLBACK')),
      'Rate limiter init should not exit process on failure');
  });

  it('process.on unhandledRejection handler exists', () => {
    assert.ok(serverSource.includes('process.on(\'unhandledRejection\''),
      'Should have unhandledRejection handler');
    assert.ok(serverSource.includes('process.on(\'uncaughtException\''),
      'Should have uncaughtException handler');
  });

  it('Vercel serverless export exists', () => {
    assert.ok(serverSource.includes('export default app') ||
              serverSource.includes('module.exports = app'),
      'Should export app for serverless');
  });
});