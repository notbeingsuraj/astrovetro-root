# SUMMARY.md — Plan 04-01: Database/Storage Consistency Check

## Plan Identity
- **Plan Number**: 04-01
- **Phase**: 1.6 — Backblaze B2 Integration, Production Verification & Storage Hardening
- **Wave**: 4 (Database/Storage Consistency & Regression)
- **Status**: ⚠️ Partially Complete (Code Review Only — MongoDB Unavailable)
- **Completed**: 2026-11-29

## Objective
Verify that product image references remain consistent with B2 object keys. Check existing product images, newly uploaded images, replaced images, deleted images, orphaned B2 objects, and database records referencing missing images.

## Limitation
MongoDB is not available locally (`mongod is not reachable on 127.0.0.1:27017`). This plan was completed via code review only. Actual database queries cannot be executed.

## Code Review Findings

### 1. Product Image References (`src/models/Product.js`)
- **Schema**: `images: [String]` — array of public paths like `/assets/img/library/...`
- **imageAlts**: `imageAlts: [String]` — parallel array for alt text
- **Validation**: `setProductImages` and `addProductImages` call `assertFilesExist()` which uses `adapter.exists()`

### 2. Ritual Image References (`src/models/Ritual.js`)
- **Schema**: `images: [String]` — similar to products
- **Referenced in**: `listLibrary` for assigned paths tracking

### 3. Blog Post Images (`src/models/BlogPost.js`)
- **Schema**: `image: String` — single image path
- **Referenced in**: `listLibrary` for assigned paths tracking

### 4. Image Library Listing (`adminImageController.listLibrary`)
```javascript
const assignedPaths = new Set(assignedBy.keys());
const library = await adapter.list({ assignedPaths });
```
- Builds `assignedPaths` from products, rituals, blog posts
- Calls `adapter.list({ assignedPaths })` to get all images with assigned flag
- Returns `{ unassigned, library, products }`

### 5. Image Deletion Safety (`deleteLibraryFile`)
```javascript
const [refProduct, refRitual, refPost] = await Promise.all([
  Product.findOne({ images: publicPath }),
  Ritual.findOne({ images: publicPath }),
  BlogPost.findOne({ image: publicPath }),
]);
const referencing = refProduct || refRitual || refPost;
if (referencing) {
  throw ApiError.conflict(`${referencing.name || referencing.title} still uses this image.`);
}
```
- ✅ Blocks deletion if any entity references the image
- ✅ Checks all three entity types
- ✅ Returns conflict error with entity name

### 6. Adapter List Implementation
- **B2 Adapter**: `ListObjectsV2` with `library/` prefix, groups by base name
- **Local Adapter**: Filesystem scan of `public/assets/img/library/`
- **S3 Adapter**: Same as B2
- **Grouping**: By base name (strips `-large.webp`, `-thumb.webp`, `-original.ext`)

---

## Consistency Verification (Code Review Only)

Since MongoDB is unavailable, actual queries cannot be run. The following would need to be verified when MongoDB is available:

### Required Verification Queries (When MongoDB Available)
```javascript
// 1. All product images
const products = await Product.find({ images: { $ne: [] } }).select('images');
const allProductImages = products.flatMap(p => p.images);

// 2. All ritual images
const rituals = await Ritual.find({ images: { $ne: [] } }).select('images');
const allRitualImages = rituals.flatMap(r => r.images);

// 3. All blog post images
const posts = await BlogPost.find({ image: { $ne: '' } }).select('image');
const allPostImages = posts.map(p => p.image);

// 4. All referenced images
const allReferenced = [...allProductImages, ...allRitualImages, ...allPostImages];

// 5. Check B2 for each
for (const path of allReferenced) {
  const exists = await b2Adapter.exists(path);
  if (!exists) console.log('MISSING:', path);
}

// 6. List all B2 objects and find orphans
const b2Objects = await b2Adapter.list({});
const b2Paths = b2Objects.flatMap(g => g.files);
const orphaned = b2Paths.filter(p => !allReferenced.includes(p));
```

---

## Expected Findings (Based on Code Review)

### Likely Consistent
- ✅ New uploads via admin → stored in B2 → paths saved to Product.images
- ✅ Image assignment validates existence via `adapter.exists()`
- ✅ Deletion blocked if referenced
- ✅ Derivative grouping works (original/large/thumb)

### Potential Issues to Verify
| Issue | Likelihood | Check Method |
|-------|------------|--------------|
| Legacy local paths in database | Medium | Query products with `/assets/img/products/` paths |
| Orphaned B2 objects from failed uploads | Low | Compare B2 list vs DB references |
| Missing derivative siblings | Low | Check each base has 3 files |
| Duplicate base names | Low | Check grouping logic |

---

## Recommendations for Production

1. **Run consistency check after B2 migration** — Execute verification queries once MongoDB connected
2. **Monitor for orphans** — Periodic job to list B2 objects and compare with DB
3. **Cleanup script** — Safe deletion of orphaned objects (with dry-run first)
4. **Migration script** — If legacy local paths exist, migrate to B2

---

## Status
⚠️ **PARTIALLY COMPLETE** — Code review complete, actual verification pending MongoDB availability.

## Next Steps
Proceed to Plan 04-02 (Regression Testing) which can run without MongoDB.