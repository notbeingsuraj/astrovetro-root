# PLAN.md — Plan 04-01: Database/Storage Consistency Check

## Plan Identity
- **Plan Number**: 04-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 4 (Database/Storage Consistency & Regression)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Verify that product image references remain consistent with B2 object keys. Check existing product images, newly uploaded images, replaced images, deleted images, orphaned B2 objects, and database records referencing missing images.

## Tasks

### Task 1: Check Existing Product Images
- [ ] Query all products with images from database
- [ ] For each product image path, verify it matches B2 object key format
- [ ] Check if paths use `/assets/img/library/` prefix
- [ ] Verify image paths in database match actual B2 objects
- [ ] Document any mismatches

### Task 2: Check Newly Uploaded Images
- [ ] Upload test image via admin
- [ ] Assign to product
- [ ] Verify product.images array contains correct B2 path
- [ ] Verify path format: `/assets/img/library/{base}-large.webp` etc.

### Task 3: Check Replaced Images
- [ ] Replace product image
- [ ] Verify old image path removed from product.images
- [ ] Verify new image path added
- [ ] Verify old image file still exists in B2 (unassigned pool)

### Task 4: Check Deleted Images
- [ ] Delete image via admin (when unassigned)
- [ ] Verify file deleted from B2
- [ ] Verify no database references remain
- [ ] Verify derivative siblings deleted

### Task 5: Check Orphaned B2 Objects
- [ ] List all objects in B2 `library/` prefix
- [ ] Compare with all image references in database (products, rituals, blog posts)
- [ ] Identify objects in B2 not referenced in database
- [ ] Document orphaned objects (count, paths, sizes)
- [ ] Do NOT bulk-delete — only report

### Task 6: Check Database Records Referencing Missing Images
- [ ] Query all products with images
- [ ] For each image path, check if exists in B2 (or local)
- [ ] Identify products referencing missing images
- [ ] Document count and affected products

### Task 7: Check Ritual Images
- [ ] Query rituals with images
- [ ] Verify image paths consistent
- [ ] Check for missing/orphaned ritual images

### Task 8: Check Blog Post Images
- [ ] Query blog posts with images
- [ ] Verify image paths consistent
- [ ] Check for missing/orphaned blog images

### Task 9: Produce Consistency Report
- [ ] Create report with:
  - Total products with images
  - Total images referenced
  - Images verified in storage
  - Missing images (database has reference, storage doesn't)
  - Orphaned storage objects (storage has object, database doesn't reference)
  - Orphaned by type (product, ritual, blog)
  - Recommended cleanup actions (safe, non-destructive)
- [ ] Propose safe migration/cleanup plan if required
- [ ] Do NOT auto-delete or bulk-delete anything

### Task 9: Document Findings
- [ ] Create consistency report
- [ ] List all inconsistencies found
- [ ] Propose safe cleanup plan

## Files to Read
- `src/models/Product.js` — images field, imageAlts
- `src/models/Ritual.js` — images field
- `src/models/BlogPost.js` — image field
- `src/controllers/adminImageController.js` — listLibrary assigned paths logic
- `src/utils/storage.js` — adapter.list() implementation

## Files to Create
- `.planning/phases/01-6-b2-integration/CONSISTENCY_REPORT.md`

## Success Criteria
- [ ] All product images checked against B2
- [ ] All ritual images checked
- [ ] All blog post images checked
- [ ] Orphaned B2 objects identified (not deleted)
- [ ] Missing images identified
- [ ] Consistency report created with safe cleanup recommendations
- [ ] No automatic migrations or bulk deletions performed

## Dependencies
- Requires image delivery integration (Plan 02-02)
- Requires B2 adapter working (Plan 02-01)
- Requires database connection (MongoDB)