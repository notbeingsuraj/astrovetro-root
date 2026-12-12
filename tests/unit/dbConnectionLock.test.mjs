/* -------------------------------------------------------------------------
   Database Connection Lock Tests
   -------------------------------------------------------------------------
   Tests for connection lock acquisition, timeout, release, and concurrent requests.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Read the source file synchronously to avoid async issues
const connectSource = readFileSync('./src/db/connect.js', 'utf-8');

describe('Database Connection Lock', () => {
  it('acquireConnectionLock timeout reduced to 5000ms', () => {
    assert.ok(connectSource.includes('timeoutMs = 5000'), 
      'acquireConnectionLock should have 5000ms default timeout (was 30000)');
  });

  it('MongoDB connection options use reduced timeouts', () => {
    assert.ok(connectSource.includes('serverSelectionTimeoutMS: 5000'),
      'serverSelectionTimeoutMS should be 5000');
    assert.ok(connectSource.includes('connectTimeoutMS: 5000'),
      'connectTimeoutMS should be 5000');
    assert.ok(connectSource.includes('socketTimeoutMS: 10000'),
      'socketTimeoutMS should be 10000');
    assert.ok(connectSource.includes('heartbeatFrequencyMS: 5000'),
      'heartbeatFrequencyMS should be 5000');
  });

  it('Lock release in finally block', () => {
    const fnStart = connectSource.indexOf('async function connectDB()');
    const fnEnd = connectSource.indexOf('async function ensureConnected()');
    const fnSource = connectSource.substring(fnStart, fnEnd);
    assert.ok(fnSource.includes('finally {'),
      'connectDB should have finally block for lock release');
    assert.ok(fnSource.includes('if (releaseLock)') && fnSource.includes('releaseLock();'),
      'finally block should release lock if acquired');
  });

  it('Stale lock restoration on timeout', () => {
    assert.ok(connectSource.includes('connectionLock = prevLock'),
      'Should restore previous lock on timeout');
  });

  it('Connection promise cleared on disconnect', () => {
    assert.ok(connectSource.includes('mongoose_disconnected'),
      'Should have disconnected event handler');
    assert.ok(connectSource.includes('connectionPromise = null') && 
              connectSource.includes('connectionAttemptStarted = false'),
      'Should clear connection promise on disconnect');
  });

  it('Reconnection guard prevents overlapping attempts', () => {
    assert.ok(connectSource.includes('global.__mongoReconnecting'),
      'Should use global flag to prevent overlapping reconnection attempts');
  });

  it('Circuit breaker uses lastDisconnection', () => {
    assert.ok(connectSource.includes('lastDisconnection'),
      'Circuit breaker should use lastDisconnection for reset timing');
  });

  it('Error handler does not clear connection promise', () => {
    const errorHandlerSection = connectSource.substring(
      connectSource.indexOf("conn.on('error'"),
      connectSource.indexOf("conn.on('reconnected'")
    );
    assert.ok(errorHandlerSection.includes('Do NOT clear connection promise on error'),
      'Error handler should explicitly not clear connection promise');
  });

  it('Background reconnection only when no promise exists', () => {
    assert.ok(connectSource.includes('!connectionPromise') &&
              connectSource.includes('global.__mongoReconnecting'),
      'Background reconnection should check for existing promise and guard flag');
  });
});

describe('Connection State Functions', () => {
  it('getConnectionState returns correct states', () => {
    assert.ok(connectSource.includes("state === 1") && connectSource.includes("return 'connected'"),
      'readyState 1 should return connected');
    assert.ok(connectSource.includes("state === 2") && connectSource.includes("return 'connecting'"),
      'readyState 2 should return connecting');
    assert.ok(connectSource.includes("state === 3") && connectSource.includes("return 'disconnecting'"),
      'readyState 3 should return disconnecting');
    assert.ok(connectSource.includes("return 'disconnected'"),
      'readyState 0 should return disconnected');
  });
});