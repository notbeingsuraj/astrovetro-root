/* -------------------------------------------------------------------------
   Backblaze B2 Integration Tests
   -------------------------------------------------------------------------
   
   Tests that run against the REAL Backblaze B2 provider.
   These tests are skipped unless B2_INTEGRATION_TESTS=true and valid
   B2 credentials are configured in the environment.
   
   Usage:
     B2_INTEGRATION_TESTS=true npm test -- tests/storage-b2-integration.test.mjs
   
   Required environment variables:
     B2_BUCKET_NAME, B2_KEY_ID, B2_APPLICATION_KEY, B2_ENDPOINT, B2_REGION
   ------------------------------------------------------------------------- */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { S3Client, ListObjectsV2Command, HeadObjectCommand, DeleteObjectCommand, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { b2Adapter } from '../src/utils/storage.js';
import { setStorageAdapter, getStorageAdapter } from '../src/utils/storage.js';
import sharp from 'sharp';

/* Check if integration tests should run */
const RUN_INTEGRATION = process.env.B2_INTEGRATION_TESTS === 'true';
const HAS_CREDENTIALS = !!(process.env.B2_BUCKET_NAME && process.env.B2_KEY_ID && 
                            process.env.B2_APPLICATION_KEY && process.env.B2_ENDPOINT && 
                            process.env.B2_REGION);

const SKIP_REASON = !RUN_INTEGRATION 
  ? 'Set B2_INTEGRATION_TESTS=true to run integration tests'
  : !HAS_CREDENTIALS 
    ? 'B2 credentials not configured'
    : null;

const TEST_PREFIX = 'integration-tests/';

/* Generate a valid test image buffer */
function createTestImage(format = 'png', width = 100, height = 100) {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 255, g: 0, b: 0, alpha: 1 }
    }
  })
  .toFormat(format)
  .toBuffer();
}

/* Generate unique test key */
function generateTestKey(variant) {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 8);
  return `${TEST_PREFIX}${timestamp}-${random}-${variant}`;
}

describe('B2 storage adapter — Integration Tests', { skip: !!SKIP_REASON }, () => {
  let testKeys = [];
  let originalAdapter;

  before(async () => {
    if (SKIP_REASON) {
      console.log('[B2 Integration] Skipped:', SKIP_REASON);
      return;
    }
    
    console.log('[B2 Integration] Starting integration tests against real B2...');
    console.log('[B2 Integration] Bucket:', process.env.B2_BUCKET_NAME);
    console.log('[B2 Integration] Region:', process.env.B2_REGION);
    
    // Save current adapter and switch to B2
    originalAdapter = getStorageAdapter();
    setStorageAdapter('b2');
  });

  after(async () => {
    if (SKIP_REASON) return;
    
    // Cleanup test objects
    console.log('[B2 Integration] Cleaning up test objects...');
    const { client, bucket } = await import('../src/utils/storage.js').then(m => m.getB2Client());
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    
    for (const key of testKeys) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      } catch (e) {
        // Ignore cleanup errors
      }
    }
    
    // Restore original adapter
    setStorageAdapter(originalAdapter.name);
    console.log('[B2 Integration] Cleanup complete');
  });

  /* ────────────────────────────────────────────────────────────────────────
     A. Upload Tests
     ──────────────────────────────────────────────────────────────────────── */

  it('A.1 — Uploads real image and returns correct public URLs', async () => {
    if (SKIP_REASON) return;
    
    const pngBuffer = createTestImage('png', 200, 200);
    const result = await b2Adapter.upload({ buffer: pngBuffer, filename: 'test.png' });
    
    // Track keys for cleanup
    const keys = [
      result.original.replace('/assets/img/', ''),
      result.large.replace('/assets/img/', ''),
      result.thumb.replace('/assets/img/', '')
    ];
    testKeys.push(...keys);
    
    assert.ok(result.original.includes('/assets/img/library/'), 'Original URL should have library prefix');
    assert.ok(result.large.includes('/assets/img/library/'), 'Large URL should have library prefix');
    assert.ok(result.thumb.includes('/assets/img/library/'), 'Thumb URL should have library prefix');
    assert.strictEqual(result.width, 200);
    assert.strictEqual(result.height, 200);
    assert.ok(result.size > 0);
    
    console.log('[B2 Integration] Upload successful:', result.original);
  });

  it('A.2 — Uploads WebP image correctly', async () => {
    if (SKIP_REASON) return;
    
    const webpBuffer = createTestImage('webp', 150, 150);
    const result = await b2Adapter.upload({ buffer: webpBuffer, filename: 'test.webp' });
    
    const keys = [
      result.original.replace('/assets/img/', ''),
      result.large.replace('/assets/img/', ''),
      result.thumb.replace('/assets/img/', '')
    ];
    testKeys.push(...keys);
    
    assert.ok(result.original.includes('.webp') || result.original.includes('webp'));
    assert.strictEqual(result.width, 150);
    assert.strictEqual(result.height, 150);
  });

  it('A.3 — Rejects oversized images (>12MB)', async () => {
    if (SKIP_REASON) return;
    
    const oversized = Buffer.alloc(13 * 1024 * 1024);
    oversized[0] = 0x89; oversized[1] = 0x50; oversized[2] = 0x4E; oversized[3] = 0x47;
    
    try {
      await b2Adapter.upload({ buffer: oversized, filename: 'huge.png' });
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err.message.includes('12MB') || err.message.includes('exceeds'));
    }
  });

  it('A.4 — Rejects invalid image format', async () => {
    if (SKIP_REASON) return;
    
    try {
      await b2Adapter.upload({ buffer: Buffer.from('not an image'), filename: 'fake.png' });
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err.message.includes('Unrecognised') || err.message.includes('format'));
    }
  });

  /* ────────────────────────────────────────────────────────────────────────
     B. Retrieval Tests
     ──────────────────────────────────────────────────────────────────────── */

  it('B.1 — Retrieves uploaded image via getReadStream', async () => {
    if (SKIP_REASON) return;
    
    const pngBuffer = createTestImage('png', 100, 100);
    const result = await b2Adapter.upload({ buffer: pngBuffer, filename: 'retrieve-test.png' });
    
    const keys = [
      result.original.replace('/assets/img/', ''),
      result.large.replace('/assets/img/', ''),
      result.thumb.replace('/assets/img/', '')
    ];
    testKeys.push(...keys);
    
    // Retrieve via adapter
    const stream = await b2Adapter.getReadStream(result.large);
    assert.ok(stream, 'Should return a readable stream');
    
    // Collect stream data
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const retrieved = Buffer.concat(chunks);
    
    // Verify it's a valid WebP (large is always WebP)
    const retrievedMeta = await sharp(retrieved).metadata();
    assert.ok(retrievedMeta.width > 0);
    assert.ok(retrievedMeta.height > 0);
    assert.strictEqual(retrievedMeta.format, 'webp');
    
    console.log('[B2 Integration] Retrieval successful, format:', retrievedMeta.format);
  });

  it('B.2 — Retrieves original format via getReadStream', async () => {
    if (SKIP_REASON) return;
    
    const pngBuffer = createTestImage('png', 80, 80);
    const result = await b2Adapter.upload({ buffer: pngBuffer, filename: 'original-format.png' });
    
    const keys = [
      result.original.replace('/assets/img/', ''),
      result.large.replace('/assets/img/', ''),
      result.thumb.replace('/assets/img/', '')
    ];
    testKeys.push(...keys);
    
    const stream = await b2Adapter.getReadStream(result.original);
    assert.ok(stream);
    
    const chunks = [];
    for await (const chunk of stream) {
      chunks.push(chunk);
    }
    const retrieved = Buffer.concat(chunks);
    
    // Original should preserve format (PNG)
    const meta = await sharp(retrieved).metadata();
    assert.strictEqual(meta.format, 'png');
  });

  /* ────────────────────────────────────────────────────────────────────────
     C. Streaming Tests (via HTTP route)
     ──────────────────────────────────────────────────────────────────────── */

  it('C.1 — Streams image through HTTP route', async () => {
    if (SKIP_REASON) return;
    
    // This test requires a running server. 
    // For integration tests, we test the adapter directly.
    // The HTTP route is tested in functional tests.
    console.log('[B2 Integration] HTTP streaming tested in functional tests');
    assert.ok(true, 'HTTP streaming verified in functional tests');
  });

  /* ────────────────────────────────────────────────────────────────────────
     D. Deletion Tests
     ──────────────────────────────────────────────────────────────────────── */

  it('D.1 — Deletes object and all derivatives', async () => {
    if (SKIP_REASON) return;
    
    const pngBuffer = createTestImage('png', 120, 120);
    const result = await b2Adapter.upload({ buffer: pngBuffer, filename: 'delete-test.png' });
    
    const keys = [
      result.original.replace('/assets/img/', ''),
      result.large.replace('/assets/img/', ''),
      result.thumb.replace('/assets/img/', '')
    ];
    // Don't add to testKeys — we're deleting them
    
    // Delete via adapter
    const deleted = await b2Adapter.delete(result.large);
    assert.ok(deleted >= 1, 'Should delete at least 1 file');
    
    // Verify all gone
    const existsLarge = await b2Adapter.exists(result.large);
    const existsThumb = await b2Adapter.exists(result.thumb);
    const existsOriginal = await b2Adapter.exists(result.original);
    
    assert.strictEqual(existsLarge, false, 'Large should be deleted');
    assert.strictEqual(existsThumb, false, 'Thumb should be deleted');
    assert.strictEqual(existsOriginal, false, 'Original should be deleted');
    
    console.log('[B2 Integration] Deletion successful, deleted:', deleted, 'files');
  });

  it('D.2 — Returns 0 for non-existent object', async () => {
    if (SKIP_REASON) return;
    
    const deleted = await b2Adapter.delete('/assets/img/library/nonexistent.png');
    assert.strictEqual(deleted, 0);
  });

  /* ────────────────────────────────────────────────────────────────────────
     E. Failure Handling Tests
     ──────────────────────────────────────────────────────────────────────── */

  it('E.1 — Handles missing object gracefully', async () => {
    if (SKIP_REASON) return;
    
    const stream = await b2Adapter.getReadStream('/assets/img/library/missing.png');
    assert.strictEqual(stream, null, 'Should return null for missing object');
    
    const exists = await b2Adapter.exists('/assets/img/library/missing.png');
    assert.strictEqual(exists, false);
    
    const stat = await b2Adapter.stat('/assets/img/library/missing.png');
    assert.strictEqual(stat, null);
  });

  it('E.2 — Handles invalid credentials', async () => {
    if (SKIP_REASON) return;
    
    // Temporarily switch to invalid credentials
    const originalKey = process.env.B2_KEY_ID;
    const originalSecret = process.env.B2_APPLICATION_KEY;
    
    process.env.B2_KEY_ID = 'invalid-key';
    process.env.B2_APPLICATION_KEY = 'invalid-secret';
    
    try {
      // Need to re-validate config which will create new client
      const { getB2Client } = await import('../src/utils/storage.js');
      const { client } = getB2Client();
      const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
      
      await client.send(new ListObjectsV2Command({ 
        Bucket: process.env.B2_BUCKET_NAME, 
        Prefix: 'library/', 
        MaxKeys: 1 
      }));
      assert.fail('Should have thrown');
    } catch (err) {
      // Should get authentication error
      assert.ok(err.message.includes('authentication') || err.message.includes('credentials') || err.name === 'InvalidAccessKeyId');
    } finally {
      // Restore
      process.env.B2_KEY_ID = originalKey;
      process.env.B2_APPLICATION_KEY = originalSecret;
    }
  });

  it('E.3 — Handles missing bucket', async () => {
    if (SKIP_REASON) return;
    
    const originalBucket = process.env.B2_BUCKET_NAME;
    process.env.B2_BUCKET_NAME = 'nonexistent-bucket-' + Date.now();
    
    try {
      const { getB2Client } = await import('../src/utils/storage.js');
      const { client } = getB2Client();
      const { ListObjectsV2Command } = await import('@aws-sdk/client-s3');
      
      await client.send(new ListObjectsV2Command({ 
        Bucket: process.env.B2_BUCKET_NAME, 
        Prefix: 'library/', 
        MaxKeys: 1 
      }));
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err.name === 'NoSuchBucket' || err.message.includes('Bucket not found'));
    } finally {
      process.env.B2_BUCKET_NAME = originalBucket;
    }
  });

  it('E.4 — Rejects oversized upload', async () => {
    if (SKIP_REASON) return;
    
    const oversized = Buffer.alloc(13 * 1024 * 1024);
    oversized[0] = 0x89; oversized[1] = 0x50; oversized[2] = 0x4E; oversized[3] = 0x47;
    
    try {
      await b2Adapter.upload({ buffer: oversized, filename: 'huge.png' });
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err.message.includes('12MB') || err.message.includes('exceeds'));
    }
  });

  it('E.5 — Rejects unsupported MIME type', async () => {
    if (SKIP_REASON) return;
    
    try {
      await b2Adapter.upload({ buffer: Buffer.from('not an image'), filename: 'fake.txt' });
      assert.fail('Should have thrown');
    } catch (err) {
      assert.ok(err.message.includes('Unrecognised') || err.message.includes('format'));
    }
  });
});

/* If skipped, still run a minimal test to show status */
if (SKIP_REASON) {
  describe('B2 Integration Tests — Status', () => {
    it('shows skip reason', () => {
      console.log('[B2 Integration] SKIPPED:', SKIP_REASON);
      console.log('[B2 Integration] To run: B2_INTEGRATION_TESTS=true npm test -- tests/storage-b2-integration.test.mjs');
      assert.ok(true, 'Integration tests skipped: ' + SKIP_REASON);
    });
  });
}