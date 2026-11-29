/* -------------------------------------------------------------------------
   Image upload size and validation tests
   -------------------------------------------------------------------------

   Tests for file size limits, validation, and error handling.
   Uses a test storage adapter to avoid external dependencies.
   ------------------------------------------------------------------------- */

import test from 'node:test';
import assert from 'node:assert';
import {
  startServer,
  api,
  login,
  createAdmin,
  dropDatabase,
  tcpUp,
  findAvailablePort,
} from './helpers/server.mjs';
import { setStorageAdapter, registerStorageAdapter } from '../src/utils/storage.js';
import mongoose from 'mongoose';

const mongoUp = await tcpUp('127.0.0.1', 27017);

// Register test storage adapter
const { testStorageAdapter } = await import('./storage-adapter-test.mjs');
registerStorageAdapter('test-storage', testStorageAdapter);

test('Image upload size limits', { skip: mongoUp ? false : 'mongod is not reachable on 127.0.0.1:27017', timeout: 60000 }, async (t) => {
  let server;
  let base;
  let adminCookie;
  let PORT;
  let TEST_DB;

  // Clear test storage before each test run
  testStorageAdapter.clear();

  await t.test('setup: create admin user and login', async () => {
    // Use dynamic port to avoid conflicts
    PORT = await findAvailablePort(5600);
    TEST_DB = `mongodb://127.0.0.1:27017/astrovetro_upload_test_${Date.now()}`;

    await createAdmin({ databaseUrl: TEST_DB, email: 'admin@test.com', password: 'testpass123' });

    server = await startServer({ port: PORT, databaseUrl: TEST_DB });
    base = server.base;

    adminCookie = await login(base, 'admin@test.com', 'testpass123');
    assert.ok(adminCookie, 'admin login failed');
  });

  // Minimal valid 1x1 PNG (transparent)
  const validPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  );

  await t.test('valid image upload succeeds', async () => {
    const res = await fetch(`${base}/api/admin/images/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Cookie: adminCookie, Origin: base },
      body: validPng,
    });

    assert.strictEqual(res.status, 201);
    const body = await res.json();
    assert.strictEqual(body.success, true);
    assert.ok(body.data.image.large);
    assert.ok(body.data.image.large.includes('/assets/img/'));
    assert.ok(body.data.image.width > 0);
    assert.ok(body.data.image.height > 0);
  });

  await t.test('oversized image rejected with 413', async () => {
    const oversized = Buffer.alloc(13 * 1024 * 1024);
    oversized[0] = 0x89;
    oversized[1] = 0x50;
    oversized[2] = 0x4E;
    oversized[3] = 0x47;

    const res = await fetch(`${base}/api/admin/images/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Cookie: adminCookie, Origin: base },
      body: oversized,
    });

    assert.ok(res.status === 413 || res.status === 400, `Expected 413 or 400, got ${res.status}`);
  });

  await t.test('invalid image format rejected', async () => {
    const res = await fetch(`${base}/api/admin/images/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Cookie: adminCookie, Origin: base },
      body: 'this is not an image',
    });

    assert.ok(res.status === 400 || res.status === 415, `Expected 400 or 415, got ${res.status}`);
  });

  await t.test('empty file rejected', async () => {
    const res = await fetch(`${base}/api/admin/images/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Cookie: adminCookie, Origin: base },
      body: Buffer.alloc(0),
    });

    assert.ok(res.status === 400 || res.status === 415, `Expected 400 or 415, got ${res.status}`);
  });

  await t.test('missing file rejected', async () => {
    const res = await fetch(`${base}/api/admin/images/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png', Cookie: adminCookie, Origin: base },
      body: null,
    });

    assert.ok(res.status === 400 || res.status === 411, `Expected 400 or 411, got ${res.status}`);
  });

  await t.after(async () => {
    if (server) await server.stop();
    if (TEST_DB) await dropDatabase(TEST_DB);
  });
});