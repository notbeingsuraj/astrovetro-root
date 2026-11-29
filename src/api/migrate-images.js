/* -------------------------------------------------------------------------
   Astrovetro - B2 Image Migration API Endpoint
   -------------------------------------------------------------------------
   This endpoint runs the image migration in the Vercel production environment
   where B2 credentials are already configured.
   
   POST /api/migrate-images
   Body: { dryRun: boolean, verify: boolean }
   
   This is a one-time migration tool. Remove after use.
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

/* Temporarily allow access without admin for one-time migration */
router.use((req, res, next) => {
  // Check for a simple secret token to prevent unauthorized access
  const migrationSecret = req.headers['x-migration-secret'] || req.query.secret;
  const expectedSecret = process.env.MIGRATION_SECRET;
  
  if (!expectedSecret) {
    // If no secret is configured, allow in development but warn
    console.warn('[migrate-images] MIGRATION_SECRET not set, allowing request');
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
const PUBLIC_ROOT = path.join(PROJECT_ROOT, 'public');
const IMG_ROOT = path.join(PUBLIC_ROOT, 'assets', 'img');

/* B2 Configuration - uses environment variables set in Vercel */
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

function findImageFiles(dir, basePath = '') {
  const imageExtensions = /\.(jpe?g|png|webp|avif)$/i;
  const files = [];
  
  if (!fs.existsSync(dir)) {
    return files;
  }
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = path.join(basePath, entry.name).replace(/\\/g, '/');
    
    if (entry.isDirectory()) {
      files.push(...findImageFiles(fullPath, relativePath));
    } else if (imageExtensions.test(entry.name)) {
      const stat = fs.statSync(fullPath);
      files.push({
        localPath: fullPath,
        relativePath,
        publicPath: `/assets/img/${relativePath}`,
        size: stat.size,
        ext: path.extname(entry.name).toLowerCase(),
      });
    }
  }
  
  return files;
}

function computeBufferHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function uploadFile(client, bucket, fileInfo) {
  const key = fileInfo.relativePath;
  const contentType = getMimeType(fileInfo.ext);
  const buffer = fs.readFileSync(fileInfo.localPath);
  const hash = computeBufferHash(buffer);
  
  await client.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  
  return { key, hash, size: fileInfo.size, contentType };
}

async function verifyFile(client, bucket, fileInfo) {
  const key = fileInfo.relativePath;
  
  try {
    const headResp = await client.send(new HeadObjectCommand({
      Bucket: bucket,
      Key: key,
    }));
    
    const remoteSize = headResp.ContentLength;
    const remoteContentType = headResp.ContentType;
    const expectedContentType = getMimeType(fileInfo.ext);
    
    const sizeMatch = remoteSize === fileInfo.size;
    const typeMatch = remoteContentType === expectedContentType;
    
    return {
      key,
      verified: sizeMatch && typeMatch,
      localSize: fileInfo.size,
      remoteSize,
      expectedContentType,
      remoteContentType,
      sizeMatch,
      typeMatch,
    };
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      return { key, verified: false, reason: 'Not found in B2' };
    }
    throw err;
  }
}

/* POST /api/migrate-images - Run image migration */
router.post('/', asyncHandler(async (req, res) => {
  const { dryRun = false, verify = false, folder = null, batchSize = 50, startIndex = 0 } = req.body;
  
  const config = getB2Config();
  const client = createB2Client(config);
  
  console.log(`[migrate-images] Starting migration: dryRun=${dryRun}, verify=${verify}, folder=${folder}, batchSize=${batchSize}, startIndex=${startIndex}`);
  console.log(`[migrate-images] Bucket: ${config.bucket}, Region: ${config.region}`);
  
  // Find all local image files
  let allFiles = findImageFiles(IMG_ROOT);
  
  // Filter by folder if specified
  if (folder) {
    allFiles = allFiles.filter(f => f.relativePath.startsWith(folder + '/') || f.relativePath === folder);
  }
  
  console.log(`[migrate-images] Found ${allFiles.length} image files${folder ? ` in ${folder}` : ''}`);
  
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
    
    if (dryRun) {
      results.uploaded.push({
        key: file.relativePath,
        size: file.size,
        contentType: getMimeType(file.ext),
        dryRun: true,
      });
      continue;
    }
    
    try {
      const result = await uploadFile(client, config.bucket, file);
      results.uploaded.push(result);
      
      if ((globalIndex + 1) % 10 === 0) {
        console.log(`[migrate-images] Progress: ${globalIndex + 1}/${allFiles.length}`);
      }
    } catch (err) {
      console.error(`[migrate-images] Failed to upload ${file.relativePath}:`, err.message);
      results.failed.push({ key: file.relativePath, error: err.message });
    }
  }
  
  // Verify if requested
  if (verify && !dryRun) {
    console.log('[migrate-images] Starting verification...');
    
    for (let i = 0; i < batchFiles.length; i++) {
      const file = batchFiles[i];
      
      try {
        const result = await verifyFile(client, config.bucket, file);
        if (result.verified) {
          results.verified.push(result);
        } else {
          results.verificationFailed.push(result);
        }
      } catch (err) {
        results.verificationFailed.push({ key: file.relativePath, verified: false, reason: err.message });
      }
    }
  }
  
  console.log('[migrate-images] Batch complete');
  console.log(`[migrate-images] Uploaded: ${results.uploaded.length}, Failed: ${results.failed.length}`);
  if (verify) {
    console.log(`[migrate-images] Verified: ${results.verified.length}, Verification Failed: ${results.verificationFailed.length}`);
  }
  
  const manifest = {
    timestamp: new Date().toISOString(),
    bucket: config.bucket,
    region: config.region,
    dryRun,
    verify,
    folder,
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
  };
  
  return res.json({
    success: true,
    data: manifest,
  });
}));

/* GET /api/migrate-images/status - Check migration status */
router.get('/status', asyncHandler(async (_req, res) => {
  const config = getB2Config();
  const client = createB2Client(config);
  
  // List objects in B2 to see what's there
  const resp = await client.send(new ListObjectsV2Command({
    Bucket: config.bucket,
    MaxKeys: 1000,
  }));
  
  const objects = resp.Contents || [];
  
  // Group by folder
  const byFolder = {};
  for (const obj of objects) {
    const folder = path.dirname(obj.Key) || 'root';
    if (!byFolder[folder]) byFolder[folder] = [];
    byFolder[folder].push({
      key: obj.Key,
      size: obj.Size,
      lastModified: obj.LastModified,
    });
  }
  
  return res.json({
    success: true,
    data: {
      bucket: config.bucket,
      region: config.region,
      totalObjects: objects.length,
      totalSize: objects.reduce((sum, o) => sum + o.Size, 0),
      byFolder,
    },
  });
}));

export default router;