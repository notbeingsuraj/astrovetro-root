/* -------------------------------------------------------------------------
   Astrovetro - Update Product Status API Endpoint
   -------------------------------------------------------------------------
   Updates product status from draft to active.
   
   POST /api/update-product-status
   Body: { status: string, slugs?: string[] }
   
   This is a one-time migration tool. Remove after use.
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

/* Simple secret-based auth */
router.use((req, res, next) => {
  const migrationSecret = req.headers['x-migration-secret'] || req.query.secret;
  const expectedSecret = process.env.MIGRATION_SECRET;
  
  if (!expectedSecret) {
    console.warn('[update-product-status] MIGRATION_SECRET not set, allowing request');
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

/* POST /api/update-product-status - Update product status */
router.post('/', asyncHandler(async (req, res) => {
  const { status = 'active', slugs } = req.body;
  
  console.log(`[update-product-status] Updating status to: ${status}`);
  
  const filter = { status: 'draft' };
  if (slugs && slugs.length > 0) {
    filter.slug = { $in: slugs };
  }
  
  const update = { 
    status,
    publishedAt: status === 'active' ? new Date() : null,
  };
  
  const result = await Product.updateMany(filter, update);
  
  console.log(`[update-product-status] Updated ${result.modifiedCount} products`);
  
  return res.json({
    success: true,
    data: {
      matched: result.matchedCount,
      modified: result.modifiedCount,
      filter,
    },
  });
}));

/* GET /api/update-product-status - Get draft products */
router.get('/', asyncHandler(async (_req, res) => {
  const draftProducts = await Product.find({ status: 'draft' })
    .select('name slug status')
    .lean();
  
  return res.json({
    success: true,
    data: {
      count: draftProducts.length,
      products: draftProducts,
    },
  });
}));

export default router;