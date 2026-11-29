# BASELINE.md — Phase 1.5 Mobile Rework Baseline

## Git Status
- **Repository**: `/Users/surajkumar/Desktop/Astrovetro-production`
- **Branch**: `main`
- **HEAD Commit**: `e6ae89e` ("final 1f")
- **Working Tree**: 5 modified files, 20 untracked files (image assets)

### Modified Files
- `src/utils/storage.js`
- `tests/concurrent-webhook.test.mjs`
- `tests/crash-recovery.test.mjs`
- `tests/helpers/server.mjs`
- `tests/image-upload-limits.test.mjs`

### Untracked Files (Image Assets)
- `public/assets/img/library/mwzwvx6p-5e05db-large.webp`
- `public/assets/img/library/mwzwvx6p-5e05db-original.png`
- `public/assets/img/library/mwzwvx6p-5e05db-thumb.webp`
- `public/assets/img/library/mwzww2h2-a0a3ed-large.webp`
- `public/assets/img/library/mwzww2h2-a0a3ed-original.png`
- `public/assets/img/library/mwzww2h2-a0a3ed-thumb.webp`
- `public/assets/img/library/mwzwwdet-50b7fc-large.webp`
- `public/assets/img/library/mwzwwdet-50b7fc-original.png`
- `public/assets/img/library/mwzwwdet-50b7fc-thumb.webp`
- `public/assets/img/library/mwzwz0pi-0893b1-large.webp`
- `public/assets/img/library/mwzwz0pi-0893b1-original.png`
- `public/assets/img/library/mwzwz0pi-0893b1-thumb.webp`
- `public/assets/img/library/mwzxxyx1-dc4ea9-large.webp`
- `public/assets/img/library/mwzxxyx1-dc4ea9-original.png`
- `public/assets/img/library/mwzxxyx1-dc4ea9-thumb.webp`
- `public/assets/img/library/mwzy4cz6-fbfdf8-large.webp`
- `public/assets/img/library/mwzy4cz6-fbfdf8-original.png`
- `public/assets/img/library/mwzy4cz6-fbfdf8-thumb.webp`

## Test Baseline (2026-11-29)
- **Total Tests**: 225
- **Suites**: 64
- **Pass**: 212
- **Fail**: 4
- **Skipped**: 9 (all MongoDB unavailable)
- **Duration**: ~2.7s

### Failing Tests (4 - All in Razorpay Webhook Security)
1. `validates a correct webhook signature` — AssertionError: false !== true
2. `handles Buffer and string body correctly` — AssertionError: false !== true
3. `validates correct checkout signature` — AssertionError: false !== true
4. `rejects re-serialized body` — AssertionError: Original body should verify

**Note**: These are pre-existing failures unrelated to mobile work. They are in `tests/razorpay-webhook-security.test.mjs` and appear to be signature verification logic issues.

### Skipped Tests (9 - MongoDB Unavailable)
- Account page database fallback - API behavior
- Capability detection recovery
- Frontend capability state handling
- Customer.js capability logic
- Account page with signed-in user - API behavior
- admin authorization
- admin API flows
- public products include image fields
- Phase 1 — Customer Authentication Validation
- Cancellation & inventory restoration
- Capabilities endpoint
- Phase 2 — Customer Commerce Validation
- Concurrent Webhook Settlement Tests
- Crash-Recovery Fault-Injection Tests
- Database connection recovery
- Image upload size limits
- Studio CMS

## Pages Discovered (Customer-Facing)
1. `public/home.html` — Homepage
2. `public/shop.html` — Shop/Product Catalogue
3. `public/product.html` — Product Detail
4. `public/cart.html` — Shopping Cart
5. `public/checkout.html` — Checkout
6. `public/signin.html` — Sign In
7. `public/account.html` — Account (multi-panel: overview, orders, addresses, wishlist, profile, password, login, register)
8. `public/wishlist.html` — Wishlist
9. `public/orders.html` — Order History
10. `public/order.html` — Order Detail
11. `public/tracking.html` — Order Tracking
12. `public/journal.html` — Journal Listing
13. `public/article.html` — Journal Article
14. `public/rituals.html` — Rituals Index
15. `public/ritual.html` — Ritual Detail
16. `public/about.html` — About
17. `public/contact.html` — Contact
18. `public/legal.html` — Legal/Policies (FAQ, Shipping, Returns, Privacy, Terms, Cancellation)
19. `public/404.html` — Not Found
18. `public/readings.html` — Readings (legacy?)
19. `public/booking.html` — Booking
20. `public/admin.html` — Admin Dashboard

## Shared Components Discovered
### JavaScript Modules (`public/assets/`)
- `api.js` — API layer, auth, cart, wishlist, addresses, orders, checkout
- `store.js` — Header/footer, cart, wishlist, product/journal cards, auth state
- `customer.js` — Customer page utilities (forms, loading, errors, navigation)
- `admin.js` — Admin dashboard

### CSS Files
- `public/styles.css` — Base styles, layout, components, responsive
- `public/assets/app.css` — Design tokens, component styles, responsive overrides

### HTML Components (rendered by store.js)
- Header (logo, nav, actions: search, wishlist, cart, account)
- Footer (4-column grid, responsive)
- Product cards
- Journal cards
- Filter drawer
- Toasts/notifications
- Skeletons

## Existing Mobile-Specific Defects (From Reports)

### From ASTROVETRO_POST_MOBILE_RELEASE_VERIFICATION.md
- ✅ Sliding animations removed on mobile (≤768px) for filter drawer
- ✅ Mobile nav uses instant display (no slide)
- ✅ `prefers-reduced-motion` respected for toasts, skeletons, reveals, hover lifts
- ✅ Footer: 4-col desktop, 2-col tablet, 1-col mobile
- ✅ BRAND.logo() fixed (was using `this.esc` instead of `AV.esc`)
- ❌ B2 Storage: Credentials not configured (blocker)
- ⚠️ 4 pre-existing test failures in razorpay-webhook-security

### From MOBILE_ANIMATION_AND_FOOTER_REWORK_REPORT.md
- ✅ Filter drawer slide animation disabled on ≤768px
- ✅ Footer rebuilt as professional list-based structure
- ✅ All 17 footer links verified working
- ✅ Viewports tested: 320, 375, 430, 768, 1440
- ⚠️ "Cancellation Policy" anchor needs verification in legal.html
- ⚠️ "New Arrivals", "Categories", "Collections" all point to `/shop.html`

## Known Issues to Investigate
1. **Razorpay webhook signature verification** — 4 failing tests, likely test environment issue
2. **B2 Storage credentials** — Not configured, blocks production image hosting
3. **MongoDB unavailable** — 9 tests skipped, need local MongoDB for full coverage
4. **Cancellation policy anchor** — Verify `/legal.html#cancellation` exists
5. **Duplicate test declarations** — 4 test files have syntax errors (pre-existing)

## Next Steps
1. Complete mobile page audit (Plan 01-02)
2. Establish design system (Plan 02-01)
3. Fix header/navigation (Plan 02-02)
4. Fix footer (Plan 02-03)
5. Rework core pages (Wave 3)
6. Fix auth/account (Wave 4)
7. Fix content pages (Wave 5)
8. Functional audit (Wave 6)
9. Testing & final report (Wave 7)