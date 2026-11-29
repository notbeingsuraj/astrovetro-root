/* -------------------------------------------------------------------------
   Storage provider abstraction
   -------------------------------------------------------------------------

   A thin interface so the image controller does not depend on the local
   filesystem directly. This allows swapping to S3-compatible, Cloudflare R2,
   Supabase Storage, or any other backend without rewriting the controller.

   The local adapter keeps the existing behaviour (public/assets/img/) so
   development and single-server production deployments work unchanged.

   No provider is mandatory — the local adapter is the default and requires
   no external credentials.
   ------------------------------------------------------------------------- */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { randomBytes } from 'crypto';
import { ApiError } from '../utils/ApiError.js';

const PUBLIC_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');
const IMG_ROOT = path.join(PUBLIC_ROOT, 'assets', 'img');
const LIBRARY_DIR = path.join(IMG_ROOT, 'library');

/* Magic numbers we accept. The content-type header alone proves nothing —
   it is whatever the client claims. */
const MAGIC = [
  { bytes: [0xff, 0xd8, 0xff], ext: 'jpg', mime: 'image/jpeg' },
  { bytes: [0x89, 0x50, 0x4e, 0x47], ext: 'png', mime: 'image/png' },
  { bytes: [0x52, 0x49, 0x46, 0x46], ext: 'webp', mime: 'image/webp' },
];

function detectImage(buffer) {
  // AVIF detection: 'ftypavif' at offset 4
  if (buffer.length >= 12) {
    const avifSig = buffer.subarray(4, 12).toString('ascii');
    if (avifSig === 'ftypavif') {
      return { ext: 'avif', mime: 'image/avif' };
    }
  }
  for (const sig of MAGIC) {
    if (sig.bytes.every((b, i) => buffer[i] === b)) {
      if (sig.ext === 'webp' && buffer.toString('ascii', 8, 12) !== 'WEBP') continue;
      return sig;
    }
  }
  return null;
}

/* Ensure a directory exists. */
function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/* Generate a unique base name for a new upload. */
function generateBaseName() {
  const timestamp = Date.now().toString(36);
  const random = randomBytes(3).toString('hex');
  return `${timestamp}-${random}`;
}

/* ──────────────────────────────────────────────────────────────────────────
   Local storage adapter — the default, zero-configuration implementation.
   ------------------------------------------------------------------------ */
const localAdapter = {
  name: 'local',

  /* Upload raw image bytes, generate derivatives, return public paths. */
  async upload({ buffer, filename }) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw ApiError.badRequest('No image data received.');
    }
    if (buffer.length > 12 * 1024 * 1024) {
      throw ApiError.badRequest('Image exceeds 12MB limit.');
    }

    const sig = detectImage(buffer);
    if (!sig) throw ApiError.badRequest('Unrecognised image format. JPEG, PNG, WebP and AVIF are supported.');

    let meta;
    try {
      meta = await sharp(buffer).metadata();
    } catch {
      throw ApiError.badRequest('File could not be read as an image.');
    }
    if (!meta.width || !meta.height) throw ApiError.badRequest('Image has no readable dimensions.');

    ensureDir(LIBRARY_DIR);

    const base = filename || generateBaseName();
    const originalName = `${base}-original.${sig.ext}`;
    const largeName = `${base}-large.webp`;
    const thumbName = `${base}-thumb.webp`;

    const originalPath = path.join(LIBRARY_DIR, originalName);
    const largePath = path.join(LIBRARY_DIR, largeName);
    const thumbPath = path.join(LIBRARY_DIR, thumbName);

    fs.writeFileSync(originalPath, buffer);

    const large = await sharp(buffer)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const thumb = await sharp(buffer)
      .rotate()
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    fs.writeFileSync(largePath, large);
    fs.writeFileSync(thumbPath, thumb);

    return {
      original: `/assets/img/library/${originalName}`,
      large: `/assets/img/library/${largeName}`,
      thumb: `/assets/img/library/${thumbName}`,
      width: meta.width,
      height: meta.height,
      size: buffer.length,
    };
  },

  /* List all images under assets/img, grouped by photograph (base name). */
  async list({ assignedPaths = new Set() } = {}) {
    const scan = (dir, prefix) => {
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir)
        .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
        .map((f) => {
          const publicPath = `/assets/img/${prefix}/${f}`;
          const stat = fs.statSync(path.join(dir, f));
          return {
            path: publicPath,
            bytes: stat.size,
            assigned: assignedPaths.has(publicPath),
          };
        });
    };

    const library = scan(LIBRARY_DIR, 'library');

    /* Group derivatives by base name so the UI shows one entry per photo. */
    const grouped = new Map();
    for (const file of library) {
      const m = file.path.match(/^(.*)-(large|thumb|original)\.[a-z]+$/i);
      const key = m ? m[1] : file.path;
      if (!grouped.has(key)) grouped.set(key, { base: key, files: [], assigned: false });
      const g = grouped.get(key);
      g.files.push(file.path);
      if (file.assigned) g.assigned = true;
    }

    return [...grouped.values()];
  },

  /* Resolve a public path to an absolute file path, ensuring it stays in IMG_ROOT. */
  resolve(publicPath) {
    if (typeof publicPath !== 'string' || !publicPath.startsWith('/assets/img/')) return null;
    const abs = path.resolve(PUBLIC_ROOT, `.${publicPath}`);
    if (!abs.startsWith(IMG_ROOT + path.sep)) return null;
    return abs;
  },

  /* Check if a file exists. */
  exists(publicPath) {
    const abs = this.resolve(publicPath);
    return abs ? fs.existsSync(abs) : false;
  },

  /* Delete a file and its derivative siblings. Returns count of deleted files. */
  async delete(publicPath) {
    const abs = this.resolve(publicPath);
    if (!abs || !fs.existsSync(abs)) return 0;

    const m = publicPath.match(/^(.*)-(large|thumb|original)\.[a-z]+$/i);
    let siblings;
    if (!m) {
      siblings = [publicPath];
    } else {
      const base = m[1];
      siblings = ['-large.webp', '-thumb.webp'].map((s) => `${base}${s}`);
      if (base.startsWith('/assets/img/library/')) {
        const baseName = path.basename(base);
        const original = fs.existsSync(LIBRARY_DIR)
          ? fs.readdirSync(LIBRARY_DIR).find((f) => f.startsWith(`${baseName}-original.`))
          : null;
        if (original) siblings.push(`/assets/img/library/${original}`);
      }
    }

    let deleted = 0;
    for (const sibling of siblings) {
      const siblingAbs = this.resolve(sibling);
      if (siblingAbs && fs.existsSync(siblingAbs)) {
        fs.unlinkSync(siblingAbs);
        deleted++;
      }
    }
    return deleted;
  },

  /* Get file stats (size, etc.) for a public path. */
  stat(publicPath) {
    const abs = this.resolve(publicPath);
    if (!abs || !fs.existsSync(abs)) return null;
    const stat = fs.statSync(abs);
    return { size: stat.size, mtime: stat.mtime };
  },

  /* Return a readable stream for the given public path. */
  getReadStream(publicPath) {
    const abs = this.resolve(publicPath);
    if (!abs || !fs.existsSync(abs)) return null;
    return fs.createReadStream(abs);
  },
};

/* ──────────────────────────────────────────────────────────────────────────
   S3-compatible storage adapter (Cloudflare R2, AWS S3, MinIO, etc.)
   ------------------------------------------------------------------------ */
import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/* Shared S3 client factory for both S3 and B2 adapters. */
function createS3Client({ region = 'auto', endpoint, accessKeyId, secretAccessKey, bucket, forcePathStyle = false }) {
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw ApiError.internal('S3 adapter requires bucket, accessKeyId, secretAccessKey');
  }
  const client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: forcePathStyle,
  });
  return { client, bucket };
}

function getS3Client() {
  const endpoint = process.env.S3_ENDPOINT; // optional for R2/MinIO
  const region = process.env.S3_REGION || 'auto';
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const bucket = process.env.S3_BUCKET;
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw ApiError.internal('S3 adapter requires S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY');
  }
  const client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: !!endpoint, // needed for R2/MinIO
  });
  return { client, bucket };
}

/* Helper to derive S3 key from public path like /assets/img/library/xxx-large.webp */
function publicPathToKey(publicPath) {
  if (!publicPath.startsWith('/assets/img/')) return null;
  return publicPath.replace('/assets/img/', '');
}

/* Upload helper: put buffer to S3 with content-type. */
async function s3Put({ client, bucket, key, buffer, contentType }) {
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }));
  } catch (err) {
    throw normalizeS3Error(err, 's3Put');
  }
}

/* ──────────────────────────────────────────────────────────────────────────
   S3-compatible storage adapter
   ------------------------------------------------------------------------ */
const s3Adapter = {
  name: 's3',

  async upload({ buffer, filename }) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw ApiError.badRequest('No image data received.');
    }
    if (buffer.length > 12 * 1024 * 1024) {
      throw ApiError.badRequest('Image exceeds 12MB limit.');
    }

    const sig = detectImage(buffer);
    if (!sig) throw ApiError.badRequest('Unrecognised image format. JPEG, PNG, WebP and AVIF are supported.');

    let meta;
    try {
      meta = await sharp(buffer).metadata();
    } catch {
      throw ApiError.badRequest('File could not be read as an image.');
    }
    if (!meta.width || !meta.height) throw ApiError.badRequest('Image has no readable dimensions.');

    const { client, bucket } = getS3Client();
    const base = filename || generateBaseName();
    const originalName = `${base}-original.${sig.ext}`;
    const largeName = `${base}-large.webp`;
    const thumbName = `${base}-thumb.webp`;

    const prefix = 'library/';
    const originalKey = prefix + originalName;
    const largeKey = prefix + largeName;
    const thumbKey = prefix + thumbName;

    const large = await sharp(buffer)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const thumb = await sharp(buffer)
      .rotate()
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    try {
      await Promise.all([
        s3Put({ client, bucket, key: originalKey, buffer, contentType: `image/${sig.ext === 'jpg' ? 'jpeg' : sig.ext}` }),
        s3Put({ client, bucket, key: largeKey, buffer: large, contentType: 'image/webp' }),
        s3Put({ client, bucket, key: thumbKey, buffer: thumb, contentType: 'image/webp' }),
      ]);
    } catch (err) {
      throw normalizeS3Error(err, 'upload');
    }

    const publicBase = process.env.STORAGE_PUBLIC_URL || `/assets/img`;
    return {
      original: `${publicBase}/${originalKey}`,
      large: `${publicBase}/${largeKey}`,
      thumb: `${publicBase}/${thumbKey}`,
      width: meta.width,
      height: meta.height,
      size: buffer.length,
    };
},

  async list({ assignedPaths = new Set() } = {}) {
    const { client, bucket } = getS3Client();
    const prefix = 'library/';
    try {
      const resp = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
      const objects = resp.Contents || [];

      const grouped = new Map();
      for (const obj of objects) {
        const key = obj.Key; // e.g., library/abc-large.webp
        const publicPath = `/assets/img/${key}`;
        const assigned = assignedPaths.has(publicPath);
        const m = key.match(/^library\/(.*)-(large|thumb|original)\.[a-z]+$/i);
        const baseKey = m ? `library/${m[1]}` : key;
        if (!grouped.has(baseKey)) grouped.set(baseKey, { base: `/assets/img/${baseKey}`, files: [], assigned: false });
        const g = grouped.get(baseKey);
        g.files.push(publicPath);
        if (assigned) g.assigned = true;
      }
      return [...grouped.values()];
    } catch (err) {
      throw normalizeS3Error(err, 'list');
    }
  },

  resolve(publicPath) {
    const key = publicPathToKey(publicPath);
    return key ? { bucket: process.env.S3_BUCKET, key } : null;
  },

  async exists(publicPath) {
    const { client, bucket } = getS3Client();
    const key = publicPathToKey(publicPath);
    if (!key) return false;
    try {
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return true;
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return false;
      throw normalizeS3Error(e, 'exists');
    }
  },

  async delete(publicPath) {
    const { client, bucket } = getS3Client();
    const key = publicPathToKey(publicPath);
    if (!key) return 0;

    const m = key.match(/^library\/(.*)-(large|thumb|original)\.[a-z]+$/i);
    let siblings;
    if (!m) {
      siblings = [key];
    } else {
      const base = `library/${m[1]}`;
      siblings = ['-large.webp', '-thumb.webp'].map((s) => `${base}${s}`);
      // original may have various extensions; try to find by listing prefix
      try {
        const listResp = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: base + '-original.' }));
        if (listResp.Contents?.length) {
          siblings.push(listResp.Contents[0].Key);
        }
      } catch (err) {
        throw normalizeS3Error(err, 'delete:listOriginal');
      }
    }

    let deleted = 0;
    for (const sibling of siblings) {
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: sibling }));
        deleted++;
      } catch (e) {
        if (e.name !== 'NotFound' && e.$metadata?.httpStatusCode !== 404) throw normalizeS3Error(e, 'delete:object');
      }
    }
    return deleted;
  },

  async stat(publicPath) {
    const { client, bucket } = getS3Client();
    const key = publicPathToKey(publicPath);
    if (!key) return null;
    try {
      const resp = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return { size: resp.ContentLength, mtime: resp.LastModified };
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
      throw normalizeS3Error(e, 'stat');
    }
  },

  /* Return a readable stream for the given public path. */
  async getReadStream(publicPath) {
    const { client, bucket } = getS3Client();
    const key = publicPathToKey(publicPath);
    if (!key) return null;
    try {
      const resp = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return resp.Body;
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
      throw normalizeS3Error(e, 'getReadStream');
    }
  },
};

/* ──────────────────────────────────────────────────────────────────────────
   S3/B2 error normalization.
   ------------------------------------------------------------------------ */

/**
 * Normalizes S3-compatible storage errors into ApiError instances.
 * Handles common S3/B2 error codes and maps them to appropriate HTTP status codes.
 * Never exposes credentials or sensitive information.
 */
function normalizeS3Error(err, context = '') {
  // AWS SDK v3 errors have $metadata with httpStatusCode
  const statusCode = err.$metadata?.httpStatusCode;
  const errorCode = err.name || err.Code || err.code;
  const errorMessage = err.message?.split('?')[0]; // Strip potential credentials from URLs
  
  // Safe diagnostic info for logging (no credentials)
  const safeDiagnostic = {
    errorCode,
    statusCode,
    context,
    requestId: err.$metadata?.requestId,
    extendedRequestId: err.$metadata?.extendedRequestId,
    cfId: err.$metadata?.cfId,
  };

  // Map S3 error codes to appropriate ApiError types
  switch (errorCode) {
    case 'AccessDenied':
      console.warn('[storage] Access denied', safeDiagnostic);
      return ApiError.forbidden('Storage access denied. Check credentials and bucket permissions.');
      
    case 'InvalidAccessKeyId':
    case 'SignatureDoesNotMatch':
    case 'InvalidToken':
      console.warn('[storage] Invalid credentials', safeDiagnostic);
      return ApiError.unauthorized('Storage authentication failed. Check credentials.');
      
    case 'NoSuchBucket':
      console.warn('[storage] Bucket not found', safeDiagnostic);
      return ApiError.notFound('Storage bucket not found. Check bucket name and region.');
      
    case 'RequestTimeout':
    case 'RequestTimeOut':
      console.warn('[storage] Request timeout', safeDiagnostic);
      return ApiError.serviceUnavailable('Storage request timed out. Please try again.');
      
    case 'SlowDown':
    case 'Throttling':
      console.warn('[storage] Rate limited', safeDiagnostic);
      return ApiError.tooManyRequests('Storage rate limit exceeded. Please retry later.');
      
    case 'NetworkingError':
    case 'TimeoutError':
    case 'ECONNREFUSED':
    case 'ENOTFOUND':
    case 'ETIMEDOUT':
      console.warn('[storage] Network error', safeDiagnostic);
      return ApiError.serviceUnavailable('Storage service temporarily unavailable. Please try again.');
      
    case 'EntityTooLarge':
    case 'ContentTooLarge':
      console.warn('[storage] Upload too large', safeDiagnostic);
      return ApiError.badRequest('Upload exceeds maximum allowed size (12MB).');
      
    case 'InvalidObjectState':
    case 'ObjectLockError':
      console.warn('[storage] Object state error', safeDiagnostic);
      return ApiError.conflict('Storage object is locked or in an invalid state.');
      
    case 'KMS.KeyUnavailable':
    case 'KMS.NotFound':
      console.warn('[storage] KMS key error', safeDiagnostic);
      return ApiError.internal('Storage encryption key unavailable.');
      
    default:
      // Log unexpected errors for diagnostics (no credentials)
      console.error('[storage] Unexpected storage error', {
        ...safeDiagnostic,
        message: errorMessage,
      });
      
      // For specific error names, map appropriately
      if (errorCode === 'UnknownError') {
        // Preserve the original status code for unknown errors
        if (statusCode === 500) return ApiError.internal('Storage operation failed.');
        if (statusCode === 400) return ApiError.badRequest('Invalid storage request.');
      }
      
      // For known status codes, map appropriately
      if (statusCode === 403) return ApiError.forbidden('Storage access denied.');
      if (statusCode === 401) return ApiError.unauthorized('Storage authentication failed.');
      if (statusCode === 404) return ApiError.notFound('Storage resource not found.');
      if (statusCode === 400) return ApiError.badRequest('Invalid storage request.');
      if (statusCode >= 500) return ApiError.serviceUnavailable('Storage service temporarily unavailable.');
      
      // Default: internal server error without exposing internal details
      return ApiError.internal('Storage operation failed.');
  }
}

/* ──────────────────────────────────────────────────────────────────────────
   Backblaze B2 storage adapter (S3‑compatible)
   ------------------------------------------------------------------------ */

/* Validate B2 configuration and return a normalized config object.
   Throws on invalid/missing configuration. */
function validateB2Config() {
  const required = ['B2_BUCKET_NAME', 'B2_KEY_ID', 'B2_APPLICATION_KEY', 'B2_ENDPOINT', 'B2_REGION'];
  
  // Trim all values first to catch whitespace issues (e.g., leading space in bucket name)
  const trimmed = {};
  for (const key of required) {
    trimmed[key] = process.env[key]?.trim();
  }
  
  const missing = required.filter((v) => !trimmed[v]);
  if (missing.length) {
    throw ApiError.internal(`B2 adapter requires environment variables: ${missing.join(', ')}`);
  }
  
  const endpoint = trimmed.B2_ENDPOINT;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:') {
      throw new Error('B2_ENDPOINT must be a valid HTTPS URL');
    }
  } catch {
    throw ApiError.internal('B2_ENDPOINT must be a valid HTTPS URL');
  }

  // Validate region against known B2 regions
  const knownRegions = ['us-west-004', 'us-east-005', 'eu-central-003'];
  if (!knownRegions.includes(trimmed.B2_REGION)) {
    throw ApiError.internal(`B2_REGION must be one of: ${knownRegions.join(', ')}. Got: ${trimmed.B2_REGION}`);
  }

  // Verify endpoint region matches B2_REGION
  try {
    const url = new URL(trimmed.B2_ENDPOINT);
    const endpointRegion = url.hostname.split('.')[1]; // s3.us-west-004.backblazeb2.com → us-west-004
    if (endpointRegion && endpointRegion !== trimmed.B2_REGION) {
      throw ApiError.internal(`B2_ENDPOINT region (${endpointRegion}) does not match B2_REGION (${trimmed.B2_REGION})`);
    }
  } catch {
    // URL parsing already validated above; this is a safeguard
    throw ApiError.internal('B2_ENDPOINT must be a valid HTTPS URL');
  }

  return {
    endpoint: trimmed.B2_ENDPOINT,
    region: trimmed.B2_REGION,
    accessKeyId: trimmed.B2_KEY_ID,
    secretAccessKey: trimmed.B2_APPLICATION_KEY,
    bucket: trimmed.B2_BUCKET_NAME,
  };
}

/* Shared B2 client factory - uses shared S3 client factory with B2-specific settings. */
function getB2Client() {
  const config = validateB2Config();
  return createS3Client({
    region: config.region,
    endpoint: config.endpoint,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    bucket: config.bucket,
    forcePathStyle: true, // required for B2
  });
}

/* ──────────────────────────────────────────────────────────────────────────
   B2-compatible storage adapter
   ------------------------------------------------------------------------ */
const b2Adapter = {
  name: 'b2',

  /* Upload raw image bytes, generate derivatives, return public paths.
     Implements reliable partial-upload cleanup: tracks all three object keys,
     attempts uploads, and on any failure attempts deletion of all keys
     from that upload attempt. Preserves original upload error. */
  async upload({ buffer, filename }) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw ApiError.badRequest('No image data received.');
    }
    if (buffer.length > 12 * 1024 * 1024) {
      throw ApiError.badRequest('Image exceeds 12MB limit.');
    }

    const sig = detectImage(buffer);
    if (!sig) throw ApiError.badRequest('Unrecognised image format. JPEG, PNG, WebP and AVIF are supported.');

    let meta;
    try {
      meta = await sharp(buffer).metadata();
    } catch {
      throw ApiError.badRequest('File could not be read as an image.');
    }
    if (!meta.width || !meta.height) throw ApiError.badRequest('Image has no readable dimensions.');

    const { client, bucket } = getB2Client();
    const base = filename || generateBaseName();
    const ext = sig.ext === 'jpg' ? 'jpeg' : sig.ext;          // MIME normalisation
    const originalName = `${base}-original.${sig.ext}`;
    const largeName = `${base}-large.webp`;
    const thumbName = `${base}-thumb.webp`;

    const prefix = 'library/';                    // logical folder (matches local/S3 adapters)
    const originalKey = prefix + originalName;
    const largeKey = prefix + largeName;
    const thumbKey = prefix + thumbName;

    const large = await sharp(buffer)
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const thumb = await sharp(buffer)
      .rotate()
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 75 })
      .toBuffer();

    // Track all keys for this upload attempt for reliable partial-upload cleanup
    const keys = [originalKey, largeKey, thumbKey];
    const buffers = {
      [originalKey]: buffer,
      [largeKey]: large,
      [thumbKey]: thumb,
    };
    const contentTypes = {
      [originalKey]: `image/${sig.ext === 'jpg' ? 'jpeg' : sig.ext}`,
      [largeKey]: 'image/webp',
      [thumbKey]: 'image/webp',
    };

    try {
      // Upload all three objects sequentially to allow proper cleanup on failure
      for (const key of keys) {
        await s3Put({ client, bucket, key, buffer: buffers[key], contentType: contentTypes[key] });
      }
    } catch (err) {
      // Partial-upload cleanup: attempt to delete all keys from this upload
      const uploadError = err;
      const cleanupErrors = [];
      for (const key of keys) {
        try {
          await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        } catch (cleanupErr) {
          cleanupErrors.push({ key, error: cleanupErr.message });
        }
      }
      // Log cleanup failures without exposing credentials
      if (cleanupErrors.length) {
        console.warn('[storage] Partial upload cleanup failures:', cleanupErrors);
      }
      // Preserve original upload error
      throw normalizeS3Error(uploadError, 'upload');
    }

    const publicBase = process.env.STORAGE_PUBLIC_URL || `/assets/img`;
    return {
      original: `${publicBase}/library/${originalName}`,
      large: `${publicBase}/library/${largeName}`,
      thumb: `${publicBase}/library/${thumbName}`,
      width: meta.width,
      height: meta.height,
      size: buffer.length,
    };
  },

  /* List all images under assets/img/library, grouped by photograph (base name). */
  async list({ assignedPaths = new Set() } = {}) {
    const { client, bucket } = getB2Client();
    const prefix = 'library/';
    try {
      const resp = await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix }));
      const objects = resp.Contents || [];

      const grouped = new Map();
      for (const obj of objects) {
        const key = obj.Key; // e.g., library/abc-large.webp
        const publicPath = `/assets/img/${key}`;
        const assigned = assignedPaths.has(publicPath);
        const m = key.match(/^library\/(.*)-(large|thumb|original)\.[a-z]+$/i);
        const baseKey = m ? `library/${m[1]}` : key;
        if (!grouped.has(baseKey)) grouped.set(baseKey, { base: `/assets/img/${baseKey}`, files: [], assigned: false });
        const g = grouped.get(baseKey);
        g.files.push(publicPath);
        if (assigned) g.assigned = true;
      }
      return [...grouped.values()];
    } catch (err) {
      throw normalizeS3Error(err, 'list');
    }
  },

  /* Resolve a public path to an absolute file path, ensuring it stays in IMG_ROOT. */
  resolve(publicPath) {
    const key = publicPathToKey(publicPath);
    return key ? { bucket: process.env.B2_BUCKET_NAME, key } : null;
  },

  /* Check if a file exists. */
  async exists(publicPath) {
    const { client, bucket } = getB2Client();
    const key = publicPathToKey(publicPath);
    if (!key) return false;
    try {
      await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return true;
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return false;
      throw normalizeS3Error(e, 'exists');
    }
  },

  /* Delete a file and its derivative siblings. Returns count of deleted files. */
  async delete(publicPath) {
    const { client, bucket } = getB2Client();
    const key = publicPathToKey(publicPath);
    if (!key) return 0;

    const m = publicPath.match(/^(.*)-(large|thumb|original)\.[a-z]+$/i);
    let siblings;
    if (!m) {
      siblings = [key];
    } else {
      const base = m[1];
      siblings = ['-large.webp', '-thumb.webp'].map((s) => `${base}${s}`);
      // The uploaded original keeps the source format (png/jpg/webp), so its
      // extension must never be assumed — look for whatever is actually there.
      if (base.startsWith('library/')) {
        const baseName = path.basename(base);
        try {
          const original = await client.send(new ListObjectsV2Command({
            Bucket: process.env.B2_BUCKET_NAME,
            Prefix: `library/${baseName}-original.`
          }));
          if (original.Contents?.length) {
            siblings.push(`/assets/img/${original.Contents[0].Key}`);
          }
        } catch (err) {
          throw normalizeS3Error(err, 'delete:listOriginal');
        }
      }
    }

    let deleted = 0;
    for (const sibling of siblings) {
      const siblingKey = publicPathToKey(sibling);
      if (!siblingKey) continue;
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: siblingKey }));
        deleted++;
      } catch (e) {
        if (e.name !== 'NotFound' && e.$metadata?.httpStatusCode !== 404) throw normalizeS3Error(e, 'delete:object');
      }
    }
    return deleted;
  },

  /* Get file stats (size, etc.) for a public path. */
  async stat(publicPath) {
    const { client, bucket } = getB2Client();
    const key = publicPathToKey(publicPath);
    if (!key) return null;
    try {
      const resp = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return { size: resp.ContentLength, mtime: resp.LastModified };
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
      throw normalizeS3Error(e, 'stat');
    }
  },

  /* Return a readable stream for the given public path. */
  async getReadStream(publicPath) {
    const { client, bucket } = getB2Client();
    const key = publicPathToKey(publicPath);
    if (!key) return null;
    try {
      const resp = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return resp.Body;
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
      throw normalizeS3Error(e, 'getReadStream');
    }
  },
};

/* ──────────────────────────────────────────────────────────────────────────
   Storage health check.
   ------------------------------------------------------------------------ */
/**
 * Checks storage adapter health without performing expensive operations.
 * Returns a promise that resolves to a health object.
 * Never throws; always resolves to a health object.
 */
export async function checkStorageHealth() {
  const adapter = getStorageAdapter();
  const health = {
    provider: adapter.name,
    configured: true,
    available: false,
    details: {},
  };

  try {
    // For local adapter, check if the library directory is accessible
    if (adapter.name === 'local') {
      const fs = await import('fs');
      const path = await import('path');
      const { fileURLToPath } = await import('url');
      const PUBLIC_ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');
      const LIBRARY_DIR = path.join(PUBLIC_ROOT, 'assets', 'img', 'library');
      
      try {
        await fs.promises.access(LIBRARY_DIR, fs.constants.R_OK | fs.constants.W_OK);
        health.available = true;
        health.details.root = LIBRARY_DIR;
        // Warn if using local storage in serverless production
        const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
        if (isServerless && process.env.NODE_ENV === 'production') {
          health.details.warning = 'Local storage on serverless platform is ephemeral; use B2/S3 for persistence';
          console.warn('[storage] Local adapter in serverless production — uploads will be lost on cold start. Set STORAGE_ADAPTER=b2 or STORAGE_ADAPTER=s3 for persistence.');
        }
      } catch {
        health.available = false;
        health.details.error = 'Library directory not accessible (read/write failed)';
      }
    }
    // For S3-compatible adapters (b2, s3), do a lightweight check
    else if (adapter.name === 'b2' || adapter.name === 's3') {
      // Check if credentials are configured (already validated at startup)
      health.configured = true;
      
      // Lightweight check: try to list with a minimal prefix (max 1 object)
      // This is a quick connectivity check without heavy operations
      try {
        if (adapter.name === 'b2') {
          const { client, bucket } = getB2Client();
          await client.send(new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: 'library/',
            MaxKeys: 1,
          }));
          health.available = true;
          health.details.bucket = bucket;
          health.details.region = process.env.B2_REGION || 'us-west-004';
        } else if (adapter.name === 's3') {
          const { S3Client, ListObjectsV2Command } = await import('@aws-sdk/client-s3');
          const endpoint = process.env.S3_ENDPOINT;
          const region = process.env.S3_REGION || 'auto';
          const accessKeyId = process.env.S3_ACCESS_KEY_ID;
          const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
          const bucket = process.env.S3_BUCKET;
          const client = new S3Client({
            region,
            endpoint,
            credentials: { accessKeyId, secretAccessKey },
            forcePathStyle: !!endpoint,
          });
          await client.send(new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: 'library/',
            MaxKeys: 1,
          }));
          health.available = true;
          health.details.bucket = bucket;
          health.details.region = region;
        }
      } catch (e) {
        health.available = false;
        // Don't expose sensitive error details in health response
        health.details.error = 'Storage connectivity check failed';
        // Log safely for diagnostics
        console.warn('[storage] Health check failed:', {
          provider: adapter.name,
          errorCode: e.name,
          errorMessage: e.message?.split('?')[0], // Strip potential credentials from URLs
          // Actionable diagnostics
          hint: e.name === 'InvalidAccessKeyId' || e.name === 'SignatureDoesNotMatch' 
            ? 'Check B2_KEY_ID and B2_APPLICATION_KEY'
            : e.name === 'NoSuchBucket'
              ? 'Check B2_BUCKET_NAME and region'
              : e.name === 'NetworkingError' || e.name === 'ENOTFOUND'
                ? 'Check B2_ENDPOINT and network connectivity'
                : 'Check credentials and bucket configuration',
        });
      }
    }
  } catch (e) {
    health.available = false;
    health.configured = false;
    health.details.error = 'Health check failed';
  }

  return health;
}

/* ──────────────────────────────────────────────────────────────────────────
   Provider registry and selection.
   ------------------------------------------------------------------------ */
const adapters = {
  local: localAdapter,
  s3: s3Adapter,
  b2: b2Adapter,
  // Future adapters can be added here:
  // r2: r2Adapter,
  // supabase: supabaseAdapter,
};

let activeAdapter = localAdapter;

/**
 * Register a custom storage adapter (primarily for testing).
 * @param {string} name - The adapter name
 * @param {Object} adapter - The adapter implementation
 */
export function registerStorageAdapter(name, adapter) {
  adapters[name] = adapter;
}

export function setStorageAdapter(name) {
  const adapter = adapters[name];
  if (!adapter) throw ApiError.internal(`Unknown storage adapter: ${name}`);

  // Validate B2 credentials at startup if B2 adapter selected
  if (name === 'b2') {
    const required = ['B2_BUCKET_NAME', 'B2_KEY_ID', 'B2_APPLICATION_KEY', 'B2_ENDPOINT', 'B2_REGION'];
    const missing = required.filter((v) => !process.env[v]);
    if (missing.length) {
      throw ApiError.internal(`B2 adapter requires environment variables: ${missing.join(', ')}`);
    }
  }

  // Validate S3 credentials at startup if S3 adapter selected
  if (name === 's3') {
    const required = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'];
    const missing = required.filter((v) => !process.env[v]);
    if (missing.length) {
      throw ApiError.internal(`S3 adapter requires environment variables: ${missing.join(', ')}`);
    }
  }

  activeAdapter = adapter;
  console.log(`[storage] adapter set to: ${name}`);
}

export function getStorageAdapter() {
  return activeAdapter;
}

export function getAvailableAdapters() {
  return Object.keys(adapters);
}

/* Re-export the local adapter for direct use if needed. */
export { localAdapter, b2Adapter, normalizeS3Error };