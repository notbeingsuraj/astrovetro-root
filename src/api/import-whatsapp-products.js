/* -------------------------------------------------------------------------
   Astrovetro - WhatsApp Products Import API Endpoint
   -------------------------------------------------------------------------
   Imports products from WhatsApp catalogue manifest into production database.
   
   POST /api/import-whatsapp-products
   Body: { dryRun: boolean }
   
   This is a one-time migration tool. Remove after use.
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { defaultSku } from '../models/Product.js';

const router = Router();

/* Simple secret-based auth */
router.use((req, res, next) => {
  const migrationSecret = req.headers['x-migration-secret'] || req.query.secret;
  const expectedSecret = process.env.MIGRATION_SECRET;
  
  if (!expectedSecret) {
    console.warn('[import-whatsapp-products] MIGRATION_SECRET not set, allowing request');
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
const MANIFEST_PATH = path.join(PROJECT_ROOT, 'whatsapp-products-manifest.json');
const IMAGES_MANIFEST_PATH = path.join(PROJECT_ROOT, 'whatsapp-images-manifest.json');

function loadManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw ApiError.notFound('WhatsApp products manifest not found');
  }
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'));
}

function loadImagesManifest() {
  if (!fs.existsSync(IMAGES_MANIFEST_PATH)) {
    throw ApiError.notFound('WhatsApp images manifest not found');
  }
  return JSON.parse(fs.readFileSync(IMAGES_MANIFEST_PATH, 'utf-8'));
}

function createImageMapping(imagesManifest) {
  const mapping = {};
  for (const entry of imagesManifest.mapping) {
    mapping[entry.originalFilename] = entry.publicPath;
  }
  return mapping;
}

/* POST /api/import-whatsapp-products - Import WhatsApp products */
router.post('/', asyncHandler(async (req, res) => {
  const { dryRun = false } = req.body;
  
  console.log(`[import-whatsapp-products] Starting import: dryRun=${dryRun}`);
  
  const manifest = loadManifest();
  const imagesManifest = loadImagesManifest();
  const imageMapping = createImageMapping(imagesManifest);
  
  console.log(`[import-whatsapp-products] Loaded ${manifest.products.length} products from manifest`);
  console.log(`[import-whatsapp-products] Loaded ${imagesManifest.mapping.length} image mappings`);
  
  const results = {
    total: manifest.products.length,
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    errors: [],
    products: [],
  };
  
  // Ensure categories exist
  const categories = new Set(manifest.products.map(p => p.category.toLowerCase()));
  for (const catSlug of categories) {
    const existing = await Category.findOne({ slug: catSlug });
    if (!existing) {
      if (!dryRun) {
        await Category.create({
          name: catSlug.charAt(0).toUpperCase() + catSlug.slice(1),
          slug: catSlug,
          active: true,
        });
        console.log(`[import-whatsapp-products] Created category: ${catSlug}`);
      }
    }
  }
  
  for (const wpProduct of manifest.products) {
    try {
      const slug = wpProduct.slug.toLowerCase();
      const category = wpProduct.category.toLowerCase();
      
      // Map WhatsApp images to B2 paths
      const imagePaths = [];
      const imageAlts = [];
      
      for (const imgFilename of wpProduct.images) {
        const publicPath = imageMapping[imgFilename];
        if (publicPath) {
          imagePaths.push(publicPath);
          imageAlts.push(`${wpProduct.name} — ${imgFilename}`);
        } else {
          console.warn(`[import-whatsapp-products] Image not found in mapping: ${imgFilename}`);
        }
      }
      
      // Check if product already exists
      const existing = await Product.findOne({ slug });
      
      const productData = {
        name: wpProduct.name,
        slug,
        category,
        price: wpProduct.price,
        salePrice: null,
        costPrice: null,
        productType: category === 'jewellery' ? 'jewellery' : 
                     category === 'crystal' ? 'crystal' : 
                     category === 'carved' ? 'object' : 'other',
        currency: 'INR',
        images: imagePaths,
        imageAlts,
        shortDescription: wpProduct.description || '',
        description: wpProduct.description || '',
        intentions: [],
        rating: 5,
        reviewCount: 0,
        availability: true,
        featured: false,
        stone: '',
        metal: '',
        stock: null,
        reorderThreshold: null,
        reorderQuantity: null,
        status: wpProduct.status === 'draft' ? 'draft' : 'active',
        tags: [],
        seoTitle: '',
        seoDescription: '',
        publishedAt: wpProduct.status === 'active' ? new Date() : null,
        previousSlugs: [],
        needsReview: !wpProduct.verified,
        reviewNote: wpProduct.verified ? '' : 'Imported from WhatsApp catalogue - needs review',
        sku: defaultSku(slug),
      };
      
      if (existing) {
        // Update existing product with new images if it doesn't have images
        if (!dryRun) {
          if (existing.images.length === 0 && imagePaths.length > 0) {
            existing.images = imagePaths;
            existing.imageAlts = imageAlts;
            existing.needsReview = !wpProduct.verified;
            existing.reviewNote = wpProduct.verified ? '' : 'Imported from WhatsApp catalogue - needs review';
            await existing.save();
            results.updated++;
            results.products.push({ slug, action: 'updated', imagesAdded: imagePaths.length });
          } else {
            results.skipped++;
            results.products.push({ slug, action: 'skipped', reason: 'Already exists with images' });
          }
        } else {
          results.products.push({ slug, action: 'would_update', imagesWouldAdd: imagePaths.length });
        }
      } else {
        // Create new product
        if (!dryRun) {
          const product = new Product(productData);
          await product.save();
          results.created++;
          results.products.push({ slug, action: 'created', imagesAdded: imagePaths.length });
        } else {
          results.products.push({ slug, action: 'would_create', imagesWouldAdd: imagePaths.length });
        }
      }
    } catch (err) {
      console.error(`[import-whatsapp-products] Failed to import ${wpProduct.name}:`, err.message);
      results.failed++;
      results.errors.push({ product: wpProduct.name, error: err.message });
    }
  }
  
  console.log('[import-whatsapp-products] Import complete');
  console.log(`[import-whatsapp-products] Created: ${results.created}, Updated: ${results.updated}, Skipped: ${results.skipped}, Failed: ${results.failed}`);
  
  return res.json({
    success: true,
    data: results,
  });
}));

/* GET /api/import-whatsapp-products/preview - Preview what would be imported */
router.get('/preview', asyncHandler(async (_req, res) => {
  const manifest = loadManifest();
  const imagesManifest = loadImagesManifest();
  const imageMapping = createImageMapping(imagesManifest);
  
  const preview = manifest.products.map(wpProduct => {
    const imagePaths = wpProduct.images
      .map(img => imageMapping[img])
      .filter(Boolean);
    
    return {
      name: wpProduct.name,
      slug: wpProduct.slug,
      category: wpProduct.category,
      price: wpProduct.price,
      status: wpProduct.status,
      verified: wpProduct.verified,
      imagesInManifest: wpProduct.images.length,
      imagesMapped: imagePaths.length,
      missingImages: wpProduct.images.filter(img => !imageMapping[img]),
      imagePaths,
    };
  });
  
  return res.json({
    success: true,
    data: {
      totalProducts: manifest.products.length,
      totalImagesInManifest: manifest.products.reduce((sum, p) => sum + p.images.length, 0),
      totalImagesMapped: preview.reduce((sum, p) => sum + p.imagesMapped, 0),
      products: preview,
    },
  });
}));

export default router;