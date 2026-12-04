# AstroVetro Production Catalogue Failure - Investigation Report

## Executive Summary

**Root Cause**: The production deployment on Vercel is connected to a MongoDB database named **"test"** instead of the intended **"astrovetro"** (or "astrovetro_staging") database. The "test" database is empty, causing the product catalogue API to return an empty array, resulting in a blank product grid on the shop page.

**Evidence**: Production logs show:
```
event: db_connection_attempt_succeeded
database: test
host: astrovetro-cluster.tlijush.mongodb.net
```

While the local `.env` connection string specifies `astrovetro_staging` as the database name.

---

## Investigation Phases

### Phase 1: Database Investigation ✅

**Database Connection Configuration**
- **Local `.env`**: `DATABASE_URL=mongodb+srv://.../astrovetro_staging`
- **Production (Vercel)**: `DATABASE_URL` appears to point to a database named `"test"`
- **Log Evidence**: 
  ```
  event: db_connection_attempt_succeeded
  database: test
  host: astrovetro-cluster.tlijush.mongodb.net
  ```

**Product Model Collection**: 
- Model: `Product` (in `src/models/Product.js`)
- Default collection name: `"products"` (lowercase plural)
- Filter: `status: 'active'` (only active products shown)

**Seed Script Behavior** (`src/db/seed.js`):
```javascript
const count = await Product.countDocuments();
if (count > 0) {
  return { created: 0, updated: 0, total: count, skipped: true };
}
```
**Critical Issue**: The seed script only runs if `Product.countDocuments() === 0`. If the "test" database has ANY products (even 0 or wrong data), seeding is skipped.

**Static Catalogue**: 12 products defined in `src/data/catalogue.js` (e.g., `amethyst-ring`, `raw-black-tourmaline-ring`, `rose-quartz-bracelet`, etc.)

---

### Phase 2: Catalogue API Investigation ✅

**API Endpoint**: `GET /api/products` (with query params: `limit`, `page`, `sort`, `order`, `search`, `category`, `featured`, `availability`, `collection`, `minPrice`, `maxPrice`)

**Request Flow**:
```
shop.html → AV.api.get('/api/products?...') 
  → /api/products route (commerceApi.js:86)
  → dbProvider.listProducts(query)
  → Product.find(filter).sort().skip().limit()
  → product.toPublic() → JSON response
```

**Static Fallback** (`staticProvider.js`):
- Used when `DATABASE_URL` not configured
- Serves 12 products from `src/data/catalogue.js`
- Same filtering/sorting logic as `dbProvider`

**Provider Selection** (`src/providers/index.js:27`):
```javascript
const hasDatabase = Boolean(process.env.DATABASE_URL || process.env.MONGODB_URI);
cached = hasDatabase ? dbProvider : staticProvider;
```

**Key Finding**: The API IS being called (logs show 200 responses), but returns empty array because the "test" database has no active products.

---

### Phase 3: Frontend Investigation ✅

**Shop Page Request Flow** (`public/shop.html`):
```javascript
// Line 216: const env = await AV.api.get(`/api/products?${q.toString()}`);
// Line 218: const items = env.data || [];
// Line 222: grid.innerHTML = items.length ? items.map((p, i) => AV.productCard(p, i)).join('') : emptyMessage;
```

**Product Card Renderer** (`public/assets/store.js:782`):
```javascript
AV.productCard = (p, i = 0) => { ... returns HTML string ... }
```

**Error Handling**: 
- Line 243-252: Shows "The collection could not be loaded" on API error
- Line 222-224: Shows "Nothing matches that search" if `items.length === 0`

**Critical Finding**: The frontend correctly handles empty responses but shows "Nothing matches that search" instead of "The collection could not be loaded" - indicating the API returns 200 with empty array, not an error.

---

### Phase 4: Root Cause Analysis

**Primary Root Cause**: 
> **Vercel Production `DATABASE_URL` points to a MongoDB database named `"test"` instead of `"astrovetro"` (or `astrovetro_staging`). The "test" database is empty, causing the product catalogue API to return an empty array.**

**Evidence Chain**:
1. Local `.env`: `DATABASE_URL=.../astrovetro_staging` ✓
2. Vercel Production `DATABASE_URL`: Points to database named `"test"` ❌
3. Logs confirm: `database: test` 
4. Seed script skipped because `Product.countDocuments() > 0` (or returns 0 but seed fails silently)
4. API returns empty array → Frontend shows "Nothing matches that search"

**Why the seed doesn't run**:
- `seedIfEmpty()` checks `Product.countDocuments()`
- If "test" database has ANY documents (even 1), seeding is skipped
- Or the database is truly empty but seed fails silently (quiet: true)

---

## Required Fixes

### 1. Critical: Fix Vercel Production DATABASE_URL
**File**: Vercel Dashboard → Project Settings → Environment Variables
**Change**: Update `DATABASE_URL` to use correct database name
```
Current (broken): mongodb+srv://.../test
Fixed: mongodb+srv://.../astrovetro  (or astrovetro_production)
```

### 2. Add Defensive Logging to Catalogue API
**File**: `src/api/commerceApi.js` (line 86-93)
```javascript
router.get('/products', async (req, res, next) => {
  try {
    const { data, meta } = await dbProvider.listProducts(req.query);
    console.log(`[catalogue] products returned: ${data.length}, total: ${meta.total}, provider: ${meta.provider}`);
    return ok(res, data, meta);
  } catch (err) {
    return next(err);
  }
});
```

### 3. Add Diagnostic Endpoint for Debugging
**File**: `src/api/commerceApi.js` (after line 93)
```javascript
router.get('/products/debug', async (req, res, next) => {
  try {
    const count = await Product.countDocuments();
    const active = await Product.countDocuments({ status: 'active' });
    const sample = await Product.find().limit(3).lean();
    res.json({ success: true, data: { total: count, active, sample: sample.map(p => ({ slug: p.slug, status: p.status })) }});
  } catch (err) { next(err); }
});
```

### 4. Make Seed Script More Robust
**File**: `src/db/seed.js` - `seedIfEmpty` function
```javascript
export async function seedIfEmpty({ quiet = false, force = false } = {}) {
  if (!isConnected()) return null;
  
  const count = await Product.countDocuments({ status: 'active' });
  const totalCount = await Product.countDocuments();
  
  if (!force && totalCount > 0) {
    if (!quiet) console.log(`[seed] ${totalCount} products exist (${count} active) — skipping catalogue seed`);
    return { created: 0, updated: 0, total: totalCount, skipped: true };
  }
  return seedCatalogue({ quiet });
}
```

---

## Phase 5: Verification Tests Required

| Test Scenario | Expected Result |
|--------------|-----------------|
| 1. Production DB with products | Products displayed on shop page |
| 2. Production DB with 0 products | Seed runs, products appear |
| 3. DB disconnected | Static catalogue served (12 products) |
| 4. API returns 500 | Frontend shows "could not be loaded" |
| 5. API returns empty array | "Nothing matches that search" message |
| 6. API returns populated array | Products rendered with images/prices |
| 6. Search/filter works | Results filter correctly |
| 7. Product images load | Images display correctly |

---

## Files to Modify (Priority Order)

| Priority | File | Change |
|----------|------|--------|
| **CRITICAL** | Vercel Dashboard | Update `DATABASE_URL` to use correct database name (not `test`) |
| HIGH | `src/db/seed.js` | Improve `seedIfEmpty` to check active products only, add `force` option |
| HIGH | `src/api/commerceApi.js` | Add logging to `/api/products` endpoint |
| MEDIUM | `src/api/commerceApi.js` | Add `/api/products/debug` endpoint |
| MEDIUM | `src/db/seed.js` | Improve `seedIfEmpty` to check active products, add `force` option |
| LOW | `public/assets/store.js` | Verify `AV.productCard` handles edge cases |

---

## Deployment Checklist

- [ ] Update Vercel `DATABASE_URL` to use correct database name (not `test`)
- [ ] Deploy and verify `/api/products` returns products
- [ ] Verify `/api/products/debug` shows correct counts
- [ ] Test shop page loads products
- [ ] Test search, filter, sort functionality
- [ ] Verify product images load
- [ ] Test pagination
- [ ] Verify mobile responsiveness
- [ ] Run full test suite: `npm test`
- [ ] Deploy to Vercel production

---

## Files Requiring Changes

1. **Vercel Dashboard** → Environment Variables → `DATABASE_URL` (CRITICAL)
2. `src/db/seed.js` - Improve `seedIfEmpty` logic
3. `src/api/commerceApi.js` - Add logging and debug endpoint
4. `tests/storefront-pages.test.mjs` - Update test to match new implementation
5. `src/providers/dbProvider.js` - Add logging (optional)

---

## Appendix: Quick Debugging Commands

```bash
# Check database connection and product count (run locally with production env)
DATABASE_URL="mongodb+srv://..." node -e "
const { connectDB, Product } = require('./src/db/connect.js');
const { Product } = require('./src/models/Product.js');
async function check() {
  await connectDB();
  const count = await Product.countDocuments();
  const active = await Product.countDocuments({ status: 'active' });
  const sample = await Product.find().limit(3).select('slug name status').lean();
  console.log({ total: count, active, sample });
  process.exit(0);
}
check();
"

# Force reseed (if needed)
FORCE_SEED=true node -e "
const { connectDB, seedCatalogue } = require('./src/db/seed.js');
const { connectDB: c } = require('./src/db/connect.js');
async function run() {
  await c();
  await require('./src/db/seed.js').seedCatalogue();
  console.log('Reseeded');
  process.exit(0);
}
run();
"
```

---

## Conclusion

**Root Cause**: Vercel production `DATABASE_URL` points to database `"test"` instead of `"astrovetro"` (or `"astrovetro_production"`). The `"test"` database is empty, causing the catalogue API to return an empty array, which the frontend renders as "Nothing matches that search".

**Immediate Action Required**: Update Vercel Production Environment Variable `DATABASE_URL` to use the correct database name (e.g., `astrovetro` or `astrovetro_production` instead of `test`).

**Verification**: After fixing the DATABASE_URL, deploy and verify:
1. `/api/products` returns products
2. `/api/products/debug` shows correct counts
3. Shop page displays products
4. All tests pass (`npm test`)