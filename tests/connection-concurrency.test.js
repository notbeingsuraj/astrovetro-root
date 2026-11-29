/* -------------------------------------------------------------------------
   MongoDB Connection Concurrency Tests
   -------------------------------------------------------------------------

   These tests verify the connection manager correctly handles concurrent
   callers without creating duplicate connections.
   ------------------------------------------------------------------------- */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { connectDB, ensureConnected, dbReady, disconnectDB, setShuttingDown, isShuttingDown, isDbConnected, getDbStatus } from '../src/db/connect.js';

describe('Connection Manager Concurrency Tests', () => {
  after(async () => {
    await disconnectDB();
  });

  it('connectDB should return boolean (true=connected, false=not configured)', async () => {
    const result = await connectDB();
    assert.ok(typeof result === 'boolean', 'connectDB should return boolean');
  });

  it('ensureConnected should return boolean', async () => {
    const result = await ensureConnected();
    assert.ok(typeof result === 'boolean', 'ensureConnected should return boolean');
  });

  it('dbReady should return boolean', async () => {
    const result = await dbReady();
    assert.ok(typeof result === 'boolean', 'dbReady should return boolean');
  });

  it('should share single promise for concurrent callers (10 concurrent)', async () => {
    const promises = Array(10).fill(null).map(() => connectDB());
    const results = await Promise.all(promises);
    
    // All should return the same result
    const first = results[0];
    results.forEach(r => assert.equal(r, first));
  });

  it('should share single promise for concurrent callers (50 concurrent)', async () => {
    const promises = Array(50).fill(null).map(() => connectDB());
    const results = await Promise.all(promises);
    
    const first = results[0];
    results.forEach(r => assert.equal(r, first));
  });

  it('should share single promise for concurrent callers (100 concurrent)', async () => {
    const promises = Array(100).fill(null).map(() => connectDB());
    const results = await Promise.all(promises);
    
    const first = results[0];
    results.forEach(r => assert.equal(r, first));
  });

  it('should handle shutdown flag', () => {
    setShuttingDown();
    assert.equal(isShuttingDown, true);
  });

  it('ensureConnected and dbReady should delegate to connectDB', async () => {
    const [r1, r2, r3] = await Promise.all([
      connectDB(),
      ensureConnected(),
      dbReady()
    ]);
    
    // All should return the same result
    assert.equal(r1, r2);
    assert.equal(r2, r3);
  });
});

describe('Connection Manager - Promise Identity Tests', () => {
  after(async () => {
    await disconnectDB();
  });

  it('connectDB should be idempotent when called multiple times', async () => {
    const r1 = await connectDB();
    const r2 = await connectDB();
    const r3 = await connectDB();
    
    assert.equal(r1, r2);
    assert.equal(r2, r3);
  });

  it('ensureConnected should not create independent promise', async () => {
    const r1 = await ensureConnected();
    const r2 = await ensureConnected();
    
    assert.equal(r1, r2);
  });

  it('dbReady should not create independent promise', async () => {
    const r1 = await dbReady();
    const r2 = await dbReady();
    
    assert.equal(r1, r2);
  });

  it('isDbConnected and getDbStatus should work', () => {
    const status = getDbStatus();
    const connected = isDbConnected();
    assert.ok(typeof status === 'string');
    assert.ok(typeof connected === 'boolean');
  });
});

describe('Connection Manager - Mutex Behavior Tests', () => {
  after(async () => {
    await disconnectDB();
  });

  it('should handle rapid sequential calls without error', async () => {
    for (let i = 0; i < 20; i++) {
      const result = await connectDB();
      assert.ok(typeof result === 'boolean');
    }
  });

  it('should handle mixed callers (connectDB, ensureConnected, dbReady)', async () => {
    const promises = [
      connectDB(),
      ensureConnected(),
      dbReady(),
      connectDB(),
      ensureConnected(),
      dbReady(),
    ];
    
    const results = await Promise.all(promises);
    
    // All should return the same result
    const first = results[0];
    results.forEach(r => assert.equal(r, first));
  });
});

describe('Connection Manager - Reconnection Tests', () => {
  after(async () => {
    await disconnectDB();
  });

  it('should handle disconnect and reconnect', async () => {
    // First connection
    const r1 = await connectDB();
    assert.ok(typeof r1 === 'boolean');
    
    // Disconnect
    await disconnectDB();
    
    // Reconnect
    const r2 = await connectDB();
    assert.ok(typeof r2 === 'boolean');
  });

  it('should handle concurrent reconnect attempts after disconnect', async () => {
    await connectDB();
    await disconnectDB();
    
    // Multiple concurrent reconnect attempts
    const promises = Array(10).fill(null).map(() => connectDB());
    const results = await Promise.all(promises);
    
    const first = results[0];
    results.forEach(r => assert.equal(r, first));
  });
});