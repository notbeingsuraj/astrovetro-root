# PLAN.md — Plan 02-02: Image Delivery & Application Integration

## Plan Identity
- **Plan Number**: 02-02
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 2 (B2 Adapter Implementation & Hardening)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Verify the complete image lifecycle across the application: upload, catalogue rendering, storefront rendering, streaming route, fallback behavior. Fix any integration issues.

## Tasks

### Task 1: Verify Image Upload Flow
- [ ] Admin upload: `POST /api/admin/images/upload` → `adminImageController.uploadImage`
- [ ] Verify raw body parsing (express.raw middleware)
- [ ] Verify storage adapter used: `getStorageAdapter()`
- [ ] Verify audit logging
- [ ] Verify response format: `{ success, data: { image: { original, large, thumb, width, height } } }`

### Task 2: Verify Admin Image Library
- [ ] `GET /api/admin/images/library` → `adminImageController.listLibrary`
- [ ] Verify assigned paths tracking (products, rituals, blog posts)
- [ ] Verify adapter.list() called with assignedPaths
- [ ] Verify response structure: `{ unassigned, library, products }`

### Task 3: Verify Product Image Assignment
- [ ] `PATCH /api/admin/products/:productId/images` → `setProductImages`
- [ ] `POST /api/admin/products/:productId/images` → `addProductImages`
- [ ] `DELETE /api/admin/products/:productId/images/:index` → `removeProductImage`
- [ ] Verify `assertFilesExist()` checks adapter.exists() before assignment
- [ ] Verify image order preserved (primary = index 0)
- [ ] Verify imageAlts handled

### Task 4: Verify Physical Deletion
- [ ] `DELETE /api/admin/images/file?path=...` → `deleteLibraryFile`
- [ ] Verify adapter.exists() check
- [ ] Verify reference check (products, rituals, blog posts)
- [ ] Verify adapter.delete() called
- [ ] Verify audit logging

### Task 5: Verify Image Streaming Route
- [ ] `GET /assets/img/:path(*)` in `server.js`
- [ ] Verify `getStorageAdapter()` called
- [ ] Verify `adapter.getReadStream(publicPath)` called
- [ ] Verify 404 when stream is null
- [ ] Verify content-type from extension (jpg, jpeg, png, webp, avif)
- [ ] Verify Cache-Control: `public, max-age=31536000, immutable`
- [ ] Verify stream error handling
- [ ] Verify stream.pipe(res) for streaming

### Task 6: Verify Product Catalogue Image Rendering
- [ ] Check `public/assets/store.js` → `productCard()` function
- [ ] Verify image URL generation uses adapter paths
- [ ] Verify fallback art when no image (`AV.art()`)
- [ ] Verify `has-photo` class for real images
- [ ] Verify `data-product-id`, `data-slug`, etc. for add-to-cart

### Task 6: Verify Customer Storefront Image Rendering
- [ ] Check product detail page (`public/product.html`)
- [ ] Check shop page (`public/shop.html`)
- [ ] Check homepage featured products
- [ ] Verify image URLs work with B2 paths

### Task 7: Verify Image Fallback Behavior
- [ ] Local adapter fallback art (gradient)
- [ ] B2 adapter missing image behavior
- [ ] Product card fallback (`AV.art()`)
- [ ] Product detail fallback

### Task 8: Verify Responsive Image Behavior
- [ ] Check `public/assets/app.css` for responsive image styles
- [ ] Verify product card images scale correctly
- [ ] Verify product detail gallery
- [ ] Verify thumbnail navigation

### Task 9: Verify Static Catalogue Fallback
- [ ] Check `src/data/catalogue.js` static products
- [ ] Verify static product images work without B2
- [ ] Verify `src/api/staticApi.js` product endpoints

### Task 10: Test End-to-End Image Flow
- [ ] Upload image via admin → verify stored in B2
- [ ] Assign to product → verify product shows image
- [ ] View product on storefront → verify image loads
- [ ] Delete image via admin → verify removed from B2
- [ ] Verify 404 for deleted image

### Task 11: Document Findings
- [ ] Create integration report
- [ ] List any issues found
- [ ] List any fixes applied

## Files to Modify
- `server.js` — image streaming route (if fixes needed)
- `src/controllers/adminImageController.js` — (if fixes needed)

## Files to Read
- `server.js` (lines 396-426)
- `src/controllers/adminImageController.js`
- `public/assets/store.js` (productCard, product detail gallery)
- `public/product.html`
- `public/shop.html`
- `public/home.html`
- `src/data/catalogue.js`
- `src/api/staticApi.js`

## Files to Create
- `.planning/phases/01-6-b2-integration/IMAGE_DELIVERY_REPORT.md`

## Success Criteria
- [ ] Admin upload works with B2
- [ ] Admin library lists B2 images
- [ ] Product image assignment works
- [ ] Image deletion works
- [ ] Image streaming route serves B2 images
- [ ] Product catalogue renders B2 images
- [ ] Customer storefront renders B2 images
- [ ] Fallback behavior works
- [ ] Responsive images work
- [ ] Static catalogue fallback works
- [ ] IMAGE_DELIVERY_REPORT.md created

## Dependencies
- Requires B2 adapter review (Plan 02-01)
- Requires config validation (Plan 01-02)