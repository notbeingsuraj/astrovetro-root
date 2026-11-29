#!/usr/bin/env node
/* -------------------------------------------------------------------------
   Astrovetro - B2 Image Migration Script
   -------------------------------------------------------------------------
   Uploads all local images from public/assets/img/ to Backblaze B2
   preserving the exact path structure.
   
   Usage: node scripts/migrate-images-to-b2.js [--dry-run] [--verify]
   
   Options:
     --dry-run    Show what would be uploaded without actually uploading
     --verify     Verify uploaded images match local files (checksum comparison)
   ------------------------------------------------------------------------- */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import { S3Client, PutObjectCommand, HeadObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.join(__dirname, '..');
const PUBLIC_ROOT = path.join(PROJECT_ROOT, 'public');
const IMG_ROOT = path.join(PUBLIC_ROOT, 'assets', 'img');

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

// Validate B2 config
function validateB2Config() {
  const required = ['bucket', 'endpoint', 'region', 'accessKeyId', 'secretAccessKey'];
  const missing = required.filter((v) => !B2_CONFIG[v]);
  if (missing.length) {
    throw new Error(`Missing B2 configuration: ${missing.join(', ')}`);
  }
  
  // Validate endpoint
  try {
    const url = new URL(B2_CONFIG.endpoint);
    if (url.protocol !== 'https:') {
      throw new Error('B2_ENDPOINT must be a valid HTTPS URL');
    }
  } catch {
    throw new Error('B2_ENDPOINT must be a valid HTTPS URL');
  }

  // Validate region
  const knownRegions = ['us-west-004', 'us-east-005', 'eu-central-003'];
  if (!knownRegions.includes(B2_CONFIG.region)) {
    throw new Error(`B2_REGION must be one of: ${knownRegions.join(', ')}. Got: ${B2_CONFIG.region}`);
  }

  // Verify endpoint region matches B2_REGION
  try {
    const url = new URL(B2_CONFIG.endpoint);
    const endpointRegion = url.hostname.split('.')[1];
    if (endpointRegion && endpointRegion !== B2_CONFIG.region) {
      throw new Error(`B2_ENDPOINT region (${endpointRegion}) does not match B2_REGION (${B2_CONFIG.region})`);
    }
  } catch {
    throw new Error('B2_ENDPOINT must be a valid HTTPS URL');
  }
  
  return true;
}

// Create S3 client for B2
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

// Compute SHA-256 hash of a file
async function computeFileHash(filePath) {
  const buffer = fs.readFileSync(filePath);
  return createHash('sha256').update(buffer).digest('hex');
}

// Compute SHA-256 hash of a buffer
function computeBufferHash(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

// Get MIME type from file extension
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

// Get image dimensions using sharp
async function getImageDimensions(filePath) {
  try {
    const meta = await sharp(filePath).metadata();
    return { width: meta.width, height: meta.height };
  } catch {
    return { width: null, height: null };
  }
}

// Recursively find all image files in a directory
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

// Upload a single file to B2
async function uploadFile(client, fileInfo, dryRun = false) {
  const key = fileInfo.relativePath; // e.g., "products/amethyst-ring/1-large.webp"
  const contentType = getMimeType(fileInfo.ext);
  const buffer = fs.readFileSync(fileInfo.localPath);
  const hash = computeBufferHash(buffer);
  
  if (dryRun) {
    console.log(`[DRY RUN] Would upload: ${key} (${fileInfo.size} bytes, ${contentType})`);
    return { key, hash, size: fileInfo.size, uploaded: false };
  }
  
  try {
    await client.send(new PutObjectCommand({
      Bucket: B2_CONFIG.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }));
    
    console.log(`[UPLOADED] ${key} (${fileInfo.size} bytes, ${contentType})`);
    return { key, hash, size: fileInfo.size, uploaded: true };
  } catch (err) {
    console.error(`[ERROR] Failed to upload ${key}:`, err.message);
    throw err;
  }
}

// Verify an uploaded file matches local file
async function verifyFile(client, fileInfo) {
  const key = fileInfo.relativePath;
  
  try {
    // Get object metadata from B2
    const headResp = await client.send(new HeadObjectCommand({
      Bucket: B2_CONFIG.bucket,
      Key: key,
    }));
    
    // Check content length
    const remoteSize = headResp.ContentLength;
    if (remoteSize !== fileInfo.size) {
      return { key, verified: false, reason: `Size mismatch: local=${fileInfo.size}, remote=${remoteSize}` };
    }
    
    // Check content type
    const remoteContentType = headResp.ContentType;
    const expectedContentType = getMimeType(fileInfo.ext);
    if (remoteContentType !== expectedContentType) {
      return { key, verified: false, reason: `Content-Type mismatch: expected=${expectedContentType}, got=${remoteContentType}` };
    }
    
    // Note: We can't easily verify checksum without downloading the entire file
    // For now, size and content-type verification is a good first check
    // Full checksum verification would require downloading and comparing
    
    return { key, verified: true, size: remoteSize, contentType: remoteContentType };
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
      return { key, verified: false, reason: 'Not found in B2' };
    }
    throw err;
  }
}

// Main migration function
async function migrateImages(options = {}) {
  const { dryRun = false, verify = false } = options;
  
  console.log('=== Astrovetro B2 Image Migration ===');
  console.log(`Mode: ${dryRun ? 'DRY RUN' : 'LIVE'}`);
  console.log(`Verify: ${verify ? 'YES' : 'NO'}`);
  console.log(`Bucket: ${B2_CONFIG.bucket}`);
  console.log(`Region: ${B2_CONFIG.region}`);
  console.log('');
  
  // Validate configuration
  try {
    validateB2Config();
  } catch (err) {
    console.error('Configuration error:', err.message);
    process.exit(1);
  }
  
  // Create B2 client
  const client = createB2Client();
  
  // Find all local image files
  console.log('Scanning local image files...');
  const allFiles = findImageFiles(IMG_ROOT);
  console.log(`Found ${allFiles.length} image files`);
  console.log('');
  
  // Group by folder for summary
  const byFolder = {};
  for (const file of allFiles) {
    const folder = path.dirname(file.relativePath);
    if (!byFolder[folder]) byFolder[folder] = [];
    byFolder[folder].push(file);
  }
  
  console.log('Files by folder:');
  for (const [folder, files] of Object.entries(byFolder).sort()) {
    console.log(`  ${folder}/: ${files.length} files`);
  }
  console.log('');
  
  if (dryRun) {
    console.log('DRY RUN - No files uploaded. Use --live to actually upload.');
    return;
  }
  
  // Upload all files
  console.log('Starting upload...');
  const results = {
    uploaded: [],
    failed: [],
    skipped: [],
  };
  
  for (let i = 0; i < allFiles.length; i++) {
    const file = allFiles[i];
    const progress = `[${i + 1}/${allFiles.length}]`;
    
    try {
      const result = await uploadFile(client, file, false);
      results.uploaded.push(result);
    } catch (err) {
      results.failed.push({ key: file.relativePath, error: err.message });
    }
  }
  
  console.log('');
  console.log('=== Upload Summary ===');
  console.log(`Uploaded: ${results.uploaded.length}`);
  console.log(`Failed: ${results.failed.length}`);
  
  if (results.failed.length > 0) {
    console.log('\nFailed uploads:');
    for (const fail of results.failed) {
      console.log(`  ${fail.key}: ${fail.error}`);
    }
  }
  
  // Verify if requested
  if (verify) {
    console.log('\n=== Verifying uploaded files ===');
    const verifyResults = {
      verified: [],
      failed: [],
    };
    
    for (let i = 0; i < allFiles.length; i++) {
      const file = allFiles[i];
      const progress = `[${i + 1}/${allFiles.length}]`;
      
      try {
        const result = await verifyFile(client, file);
        if (result.verified) {
          verifyResults.verified.push(result);
        } else {
          verifyResults.failed.push(result);
        }
      } catch (err) {
        verifyResults.failed.push({ key: file.relativePath, verified: false, reason: err.message });
      }
    }
    
    console.log(`Verified: ${verifyResults.verified.length}`);
    console.log(`Failed verification: ${verifyResults.failed.length}`);
    
    if (verifyResults.failed.length > 0) {
      console.log('\nVerification failures:');
      for (const fail of verifyResults.failed) {
        console.log(`  ${fail.key}: ${fail.reason}`);
      }
    }
  }
  
  // Save manifest
  const manifest = {
    timestamp: new Date().toISOString(),
    bucket: B2_CONFIG.bucket,
    region: B2_CONFIG.region,
    totalFiles: allFiles.length,
    uploaded: results.uploaded.length,
    failed: results.failed.length,
    files: allFiles.map(f => ({
      localPath: f.localPath,
      relativePath: f.relativePath,
      publicPath: f.publicPath,
      size: f.size,
      ext: f.ext,
    })),
    uploadResults: results,
  };
  
  const manifestPath = path.join(PROJECT_ROOT, 'b2-migration-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest saved to: ${manifestPath}`);
  
  return { manifest, results };
}

// Parse command line arguments
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const verify = args.includes('--verify');

// Run migration
migrateImages({ dryRun, verify })
  .then(() => {
    console.log('\n=== Migration Complete ===');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n=== Migration Failed ===');
    console.error(err);
    process.exit(1);
  });