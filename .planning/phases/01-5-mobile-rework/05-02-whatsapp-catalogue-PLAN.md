# PLAN.md — Plan 05-02: WhatsApp Product Catalogue

## Plan Identity
- **Plan Number**: 05-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 5 (Specialized Pages)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Inspect the existing 37-product WhatsApp extraction. Verify product cards render correctly on mobile, product detail pages display correct information, images load through configured storage adapter, search/filtering include imported products correctly, draft products remain unpublished until approved, no duplicate products introduced. Preserve all product names, descriptions, prices, image associations, categories, source references. Do not invent product details.

## Tasks

### Task 1: Catalogue Data Verification
- [ ] Read `whatsapp_products_output/whatsapp-products-manifest.json` — verify 37 products
- [ ] Read `whatsapp_products_output/WHATSAPP_CATALOGUE_EXTRACTION_REPORT.md` — confirm data integrity
- [ ] Verify all products have: name, description, price, images, category, source reference
- [ ] Confirm category distribution: crystal(10), carved(11), jewellery(15), accessory(1) = 37
- [ ] Verify no ambiguous/incomplete records
- [ ] Verify 65 duplicates consolidated
- [ ] Verify price format consistency (INR)

### Task 2: Image Association Verification
- [ ] Check `public/assets/img/library/` for WhatsApp product images
- [ ] Verify each product has: -large.webp, -thumb.webp, -original.png
- [ ] Confirm image references in manifest match actual files
- [ ] Verify storage adapter can serve these images (local adapter for dev)
- [ ] Check for missing images (only labradorite-pendant intentionally photo-less)

### Task 3: Product Card Rendering (Mobile)
- [ ] Products appear in shop grid (`public/shop.html`)
- [ ] Product cards use `AV.productCard()` renderer
- [ ] Images load: `has-photo` class with background-image
- [ ] Fallback art for products without images
- [ ] Name truncation (2 lines max)
- [ ] Price visibility
- [ ] Wishlist control works
- [ ] Add-to-cart works
- [ ] Cards not too small/dense on 320px
- [ ] Touch targets ≥44px for wishlist/cart buttons

### Task 4: Product Detail Pages
- [ ] Product detail (`public/product.html?slug=...`) loads correct data
- [ ] Image gallery: main stage + thumbnails
- [ ] Description, price, meta (stone, metal, category) displayed
- [ ] Intention chips render
- [ ] Quantity stepper works
- [ ] Add to cart works
- [ ] Save to wishlist works
- [ ] Related products include WhatsApp products

### Task 5: Search & Filtering Integration
- [ ] WhatsApp products appear in search results
- [ ] Category filter includes WhatsApp categories (crystal, carved, jewellery, accessory)
- [ ] Intention filter includes WhatsApp intentions
- [ ] Sorting works (newest, price, rating, name)
- [ ] Pagination includes WhatsApp products
- [ ] No duplicate products in results

### Task 6: Draft/Published State
- [ ] WhatsApp products imported as `status: 'draft'` (not published)
- [ ] Admin can review/approve via `/admin.html`
- [ ] Draft products not visible on public shop
- [ ] Published products visible on public shop
- [ ] No automatic publishing without review

### Task 7: Duplicate Prevention
- [ ] Slug uniqueness enforced (SKU auto-generated from slug)
- [ ] Admin create product checks for existing slug/SKU
- [ ] No duplicate products introduced during import

### Task 8: B2 Storage Status
- [ ] Verify B2 adapter code exists (`src/utils/storage.js`)
- [ ] Document that B2 credentials NOT configured (blocker)
- [ ] Local adapter works for development
- [ ] Do not claim B2 operational without evidence
- [ ] Do not write to production database

### Task 9: Cross-Viewport Testing
- [ ] 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Product cards render correctly at all sizes
- [ ] Product detail pages work at all sizes
- [ ] Images load at all sizes
- [ ] No horizontal overflow
- [ ] Desktop preserved

## Files to Read
- `whatsapp_products_output/whatsapp-products-manifest.json`
- `whatsapp_products_output/WHATSAPP_CATALOGUE_EXTRACTION_REPORT.md`
- `whatsapp_products_output/whatsapp-products-review.csv`
- `public/assets/store.js` (productCard renderer)
- `public/shop.html` (grid, filters)
- `public/product.html` (detail page)
- `src/data/catalogue.js` (static catalogue)
- `src/utils/storage.js` (storage adapters)
- `src/models/Product.js` (Product model, draft status)
- `src/controllers/adminProductController.js` (admin product management)
- `public/admin.html` (admin interface)

## Files to Modify (if needed)
- `public/assets/app.css` — Product card/detail styles for WhatsApp products
- `src/data/catalogue.js` — If static catalogue needs WhatsApp products added

## Success Criteria
- [ ] All 37 products verified in manifest
- [ ] All product data preserved (names, descriptions, prices, images, categories, sources)
- [ ] Images load via storage adapter (local for dev)
- [ ] Product cards render correctly on mobile (320px+)
- [ ] Product detail pages display correct information
- [ ] Search/filtering includes WhatsApp products
- [ ] Draft products unpublished until admin approval
- [ ] No duplicates introduced
- [ ] B2 status documented as blocker (not claimed operational)
- [ ] No production database writes
- [ ] No horizontal overflow
- [ ] Desktop preserved

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Shop & Product Discovery (Plan 03-02) for filter integration
- Requires Product Details (Plan 03-03) for detail page
- B2 credentials blocker documented but not blocking mobile work