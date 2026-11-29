/* -------------------------------------------------------------------------
   Astrovetro - WhatsApp Images Upload API Endpoint
   -------------------------------------------------------------------------
   Uploads WhatsApp product images to B2 and creates a mapping manifest.
   
   POST /api/upload-whatsapp-images
   Body: { batchSize: number, startIndex: number }
   
   This is a one-time migration tool. Remove after use.
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

/* Simple secret-based auth */
router.use((req, res, next) => {
  const migrationSecret = req.headers['x-migration-secret'] || req.query.secret;
  const expectedSecret = process.env.MIGRATION_SECRET;
  
  if (!expectedSecret) {
    console.warn('[upload-whatsapp-images] MIGRATION_SECRET not set, allowing request');
    return next();
  }
  
  if (migrationSecret !== expectedSecret) {
    return res.status(401).json({
      success: false,
      message: 'Invalid migration secret',
    });
  }
  
  next();
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.join(__dirname, '..', '..');
const WHATSAPP_IMAGES_DIR = path.join(PROJECT_ROOT, 'secret-files', 'whatsapp_extract');

function getB2Config() {
  const required = ['B2_BUCKET_NAME', 'B2_ENDPOINT', 'B2_REGION', 'B2_KEY_ID', 'B2_APPLICATION_KEY'];
  const config = {};
  
  for (const key of required) {
    const value = process.env[key]?.trim();
    if (!value) {
      throw ApiError.internal(`Missing B2 configuration: ${key}`);
    }
    config[key] = value;
  }
  
  return {
    bucket: config.B2_BUCKET_NAME,
    endpoint: config.B2_ENDPOINT,
    region: config.B2_REGION,
    accessKeyId: config.B2_KEY_ID,
    secretAccessKey: config.B2_APPLICATION_KEY,
  };
}

function createB2Client(config) {
  return new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
  });
}

function getMimeType(ext) {
  const mimeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
  };
  return mimeMap[ext.toLowerCase()] || 'application/octet-stream';
}

function computeBufferHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function findWhatsAppImages() {
  const imageExtensions = /\.(jpe?g|png|webp|avif)$/i;
  
  if (!fs.existsSync(WHATSAPP_IMAGES_DIR)) {
    return [];
  }
  
  const files = fs.readdirSync(WHATSAPP_IMAGES_DIR)
    .filter(f => imageExtensions.test(f))
    .map(f => ({
      filename: f,
      localPath: path.join(WHATSAPP_IMAGES_DIR, f),
      ext: path.extname(f).toLowerCase(),
    }));
  
  return files;
}

async function uploadFile(client, bucket, key, buffer, contentType) {
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  
  return { key, size: buffer.length, contentType };
}

async function verifyFile(client, bucket, key, expectedSize, expectedContentType) {
  try {
    const headResp = await client.send(new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    }));
    
    const remoteSize = headResp.ContentLength;
    const remoteContentType = headResp.ContentType;
    
    return {
      key,
      verified: remoteSize === expectedSize && remoteContentType === expectedContentType,
      localSize: expectedSize,
      remoteSize,
      expectedContentType,
      remoteContentType,
    };
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      return { key, verified: false, reason: 'Not found in B2' };
    }
    throw err;
  }
}

/* POST /api/upload-whatsapp-images - Upload WhatsApp images in batches */
router.post('/', asyncHandler(async (req, res) => {
  const { batchSize = 50, startIndex = 0 } = req.body;
  
  const config = getB2Config();
  const client = createB2Client(config);
  
  console.log(`[upload-whatsapp-images] Starting upload: batchSize=${batchSize}, startIndex=${startIndex}`);
  console.log(`[upload-whatsapp-images] Bucket: ${config.bucket}, Region: ${config.region}`);
  
  // Find all WhatsApp images
  const allFiles = findWhatsAppImages();
  console.log(`[upload-whatsapp-images] Found ${allFiles.length} WhatsApp images`);
  
  // Apply batch limits
  const endIndex = Math.min(startIndex + batchSize, allFiles.length);
  const batchFiles = allFiles.slice(startIndex, endIndex);
  
  const results = {
    uploaded: [],
    failed: [],
    verified: [],
    verificationFailed: [],
    totalFiles: allFiles.length,
    batchStart: startIndex,
    batchEnd: endIndex,
    hasMore: endIndex < allFiles.length,
  };
  
  // Upload files
  for (let i = 0; i < batchFiles.length; i++) {
    const file = batchFiles[i];
    const globalIndex = startIndex + i;
    const buffer = fs.readFileSync(file.localPath);
    const hash = computeBufferHash(buffer);
    const contentType = getMimeType(file.ext);
    const key = `whatsapp/${file.filename}`;
    
    try {
      const result = await uploadFile(client, config.bucket, key, buffer, contentType);
      results.uploaded.push({
        originalFilename: file.filename,
        b2Key: key,
        hash,
        size: result.size,
        contentType: result.contentType,
      });
      
      if ((globalIndex + 1) % 20 === 0) {
        console.log(`[upload-whatsapp-images] Progress: ${globalIndex + 1}/${allFiles.length}`);
      }
    } catch (err) {
      console.error(`[upload-whatsapp-images] Failed to upload ${file.filename}:`, err.message);
      results.failed.push({ filename: file.filename, error: err.message });
    }
  }
  
  // Verify uploads
  for (let i = 0; i < results.uploaded.length; i++) {
    const upload = results.uploaded[i];
    
    try {
      const result = await verifyFile(client, config.bucket, upload.b2Key, upload.size, upload.contentType);
      if (result.verified) {
        results.verified.push(result);
      } else {
        results.verificationFailed.push(result);
      }
    } catch (err) {
      results.verificationFailed.push({ key: upload.b2Key, verified: false, reason: err.message });
    }
  }
  
  console.log(`[upload-whatsapp-images] Batch complete: Uploaded ${results.uploaded.length}, Verified ${results.verified.length}`);
  
  return res.json({
    success: true,
    data: {
      timestamp: new Date().toISOString(),
      bucket: config.bucket,
      region: config.region,
      batchSize,
      startIndex,
      totalFiles: allFiles.length,
      uploaded: results.uploaded.length,
      failed: results.failed.length,
      verified: results.verified.length,
      verificationFailed: results.verificationFailed.length,
      hasMore: results.hasMore,
      nextStartIndex: endIndex,
      results,
    },
  });
}));

/* GET /api/upload-whatsapp-images/status - Check upload status */
router.get('/status', asyncHandler(async (_req, res) => {
  const config = getB2Config();
  const client = createB2Client(config);
  
  // List WhatsApp objects in B2
  const resp = await client.send(new ListObjectsV2Command({
    Bucket: config.bucket,
    Prefix: 'whatsapp/',
    MaxKeys: 1000,
  }));
  
  const objects = resp.Contents || [];
  
  return res.json({
    success: true,
    data: {
      bucket: config.bucket,
      region: config.region,
      whatsappObjects: objects.length,
      totalSize: objects.reduce((sum, o) => sum + o.Size, 0),
      objects: objects.map(o => ({
        key: o.Key,
        size: o.Size,
        lastModified: o.LastModified,
      })),
    },
  });
}));

export default router;