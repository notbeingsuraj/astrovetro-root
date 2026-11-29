#!/usr/bin/env node
/* -------------------------------------------------------------------------
   Astrovetro - WhatsApp Images Upload Script
   -------------------------------------------------------------------------
   Uploads WhatsApp product images to B2 and creates a mapping manifest.
   
   Usage: node scripts/upload-whatsapp-images.js
   ------------------------------------------------------------------------- */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.join(__dirname, '..');
const WHATSAPP_IMAGES_DIR = path.join(PROJECT_ROOT, 'secret-files', 'whatsapp_extract');

// Load environment variables
import 'dotenv/config';

// B2 Configuration
const B2_CONFIG = {
  bucket: process.env.B2_BUCKET_NAME?.trim(),
  endpoint: process.env.B2_ENDPOINT?.trim(),
  region: process.env.B2_REGION?.trim(),
  accessKeyId: process.env.B2_KEY_ID?.trim(),
  secretAccessKey: process.env.B2_APPLICATION_KEY?.trim(),
};

function validateB2Config() {
  const required = ['bucket', 'endpoint', 'region', 'accessKeyId', 'secretAccessKey'];
  const missing = required.filter((v) => !B2_CONFIG[v]);
  if (missing.length) {
    throw new Error(`Missing B2 configuration: ${missing.join(', ')}`);
  }
  return true;
}

function createB2Client() {
  return new S3Client({
    region: B2_CONFIG.region,
    endpoint: B2_CONFIG.endpoint,
    credentials: {
      accessKeyId: B2_CONFIG.accessKeyId,
      secretAccessKey: B2_CONFIG.secretAccessKey,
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

async function main() {
  console.log('=== Astrovetro WhatsApp Images Upload ===');
  
  try {
    validateB2Config();
  } catch (err) {
    console.error('Configuration error:', err.message);
    process.exit(1);
  }
  
  const client = createB2Client();
  
  // Find all WhatsApp images
  const imageExtensions = /\.(jpe?g|png|webp|avif)$/i;
  const files = fs.readdirSync(WHATSAPP_IMAGES_DIR)
    .filter(f => imageExtensions.test(f))
    .map(f => ({
      filename: f,
      localPath: path.join(WHATSAPP_IMAGES_DIR, f),
      ext: path.extname(f).toLowerCase(),
    }));
  
  console.log(`Found ${files.length} WhatsApp images`);
  
  // Upload all images
  const results = {
    uploaded: [],
    failed: [],
    verified: [],
    verificationFailed: [],
  };
  
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const buffer = fs.readFileSync(file.localPath);
    const hash = computeBufferHash(buffer);
    const contentType = getMimeType(file.ext);
    
    // Use a consistent key structure: whatsapp/{hash}-{original-filename}
    // But also keep a mapping from original filename to B2 key
    const key = `whatsapp/${file.filename}`;
    
    if ((i + 1) % 20 === 0) {
      console.log(`Progress: ${i + 1}/${files.length}`);
    }
    
    try {
      const result = await uploadFile(client, B2_CONFIG.bucket, key, buffer, contentType);
      results.uploaded.push({
        originalFilename: file.filename,
        b2Key: key,
        hash,
        size: result.size,
        contentType: result.contentType,
      });
    } catch (err) {
      console.error(`Failed to upload ${file.filename}:`, err.message);
      results.failed.push({ filename: file.filename, error: err.message });
    }
  }
  
  console.log(`\nUploaded: ${results.uploaded.length}, Failed: ${results.failed.length}`);
  
  // Verify uploads
  console.log('\nVerifying uploads...');
  for (let i = 0; i < results.uploaded.length; i++) {
    const upload = results.uploaded[i];
    
    try {
      const result = await verifyFile(client, B2_CONFIG.bucket, upload.b2Key, upload.size, upload.contentType);
      if (result.verified) {
        results.verified.push(result);
      } else {
        results.verificationFailed.push(result);
      }
    } catch (err) {
      results.verificationFailed.push({ key: upload.b2Key, verified: false, reason: err.message });
    }
  }
  
  console.log(`Verified: ${results.verified.length}, Verification Failed: ${results.verificationFailed.length}`);
  
  // Create mapping manifest
  const manifest = {
    timestamp: new Date().toISOString(),
    bucket: B2_CONFIG.bucket,
    region: B2_CONFIG.region,
    totalFiles: files.length,
    uploaded: results.uploaded.length,
    failed: results.failed.length,
    verified: results.verified.length,
    verificationFailed: results.verificationFailed.length,
    mapping: results.uploaded.map(u => ({
      originalFilename: u.originalFilename,
      b2Key: u.b2Key,
      publicPath: `/assets/img/${u.b2Key}`,
      hash: u.hash,
      size: u.size,
      contentType: u.contentType,
    })),
  };
  
  const manifestPath = path.join(PROJECT_ROOT, 'whatsapp-images-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest saved to: ${manifestPath}`);
  
  return manifest;
}

main()
  .then(() => {
    console.log('\n=== Upload Complete ===');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n=== Upload Failed ===');
    console.error(err);
    process.exit(1);
  });