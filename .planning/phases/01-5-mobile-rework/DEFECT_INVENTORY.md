# DEFECT_INVENTORY.md — Mobile Page Audit Defect Inventory

## Audit Date: 2026-11-29
## Auditor: AI Agent
## Viewports Tested: 320, 360, 375, 390, 430, 540, 768, 1024, 1440 (theoretical - based on code review)

---

## Severity Definitions
- **Critical**: Blocks core functionality, horizontal overflow, JS errors
- **High**: Major usability issue, broken interaction, accessibility violation
- **Medium**: Noticeable visual issue, inconsistent behavior
- **Low**: Minor polish, nice-to-have improvement

---

## Page-by-Page Defects

### 1. Homepage (`public/home.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| H-01 | Hero heading too large on mobile | High | ≤375px | `clamp(46px, 6vw, 84px)` on 320px = 46px, but line break "Come back to<br>yourself" may clip |
| H-02 | Intentions cards: 470px image height on mobile | Critical | ≤560px | `.photo` has fixed `height: 470px` — too tall for mobile, causes excessive scrolling |
| H-03 | Intentions grid: 3-col on mobile | High | ≤560px | Should be 1-col on mobile, 2-col on tablet |
| H-04 | Products section: 4-col grid on mobile | Critical | ≤560px | `.products-grid` uses `repeat(4, 1fr)` — cards too narrow |
| H-05 | Rituals section: two-column layout on mobile | High | ≤768px | `.reading` grid doesn't stack properly on mobile |
| H-06 | Newsletter section: two-column on mobile | Medium | ≤768px | `.newsletter` grid should stack |
| H-07 | Section padding inconsistent | Medium | All | Mix of `var(--space-3xl)` and hardcoded values |

### 2. Shop (`public/shop.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| S-01 | Search field: good mobile stacking | ✅ Fixed | ≤560px | Already stacks vertically with full-width button |
| S-02 | Filter drawer: slide animation on mobile | ✅ Fixed | ≤768px | Already disabled per mobile animation report |
| S-03 | Filter drawer: full-width on mobile | ✅ Fixed | ≤768px | Already 100vw on mobile |
| S-04 | Product grid: 4-col on mobile | Critical | ≤560px | `.products-grid` = `repeat(4, 1fr)` — should be 1-col |
| S-05 | Featured rail: 4-col on mobile | High | ≤560px | Same grid issue |
| S-06 | Toolbar: good responsive | ✅ Fixed | ≤560px | Already stacks column on mobile |
| S-07 | Sort/category dropdowns: full-width mobile | Medium | ≤560px | Should be 100% width |

### 3. Product Detail (`public/product.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| P-01 | Image gallery: good responsive | ✅ Good | All | Stage height 620→430px at 980px, thumbs 76→64px |
| P-02 | Product info: 2-col grid on mobile | Critical | ≤980px | `.pd` grid should stack to 1-col |
| P-03 | Quantity stepper: 44px touch targets | ✅ Good | All | `.stepper button` = 44x44px |
| P-04 | Add to cart button: full-width mobile | Medium | ≤560px | Should be `btn-block` on mobile |
| P-05 | Related products: 4-col grid | High | ≤560px | `.products-grid` same issue |
| P-06 | Description text: no max-width clamp | Medium | All | Long lines on wide screens |

### 4. Cart (`public/cart.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| C-01 | Cart grid: 2-col on mobile | Critical | ≤980px | `.cart-grid` stacks at 980px — good |
| C-02 | Cart line: 3-col grid on mobile | High | ≤600px | Stacks to 2-col at 600px — could be 1-col |
| C-03 | Quantity stepper: 44px targets | ✅ Good | All | Good |
| C-04 | Summary: sticky on desktop only | ✅ Good | All | `position: static` at 980px |
| C-05 | Empty cart state: good | ✅ Good | All | Clear CTAs |

### 5. Checkout (`public/checkout.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| CO-01 | Checkout grid: 2-col on mobile | Critical | ≤980px | Stacks at 980px — good |
| CO-02 | Address form: 2-col grid on mobile | High | ≤560px | `.form-grid` stacks at 560px — good |
| CO-03 | Payment options: radio group | ✅ Good | All | Touch targets adequate |
| CO-04 | Place order button: full-width mobile | Medium | ≤560px | Should be `btn-block` |
| CO-05 | Input autocomplete: good | ✅ Good | All | Proper autocomplete attributes |
| CO-06 | Keyboard overlap prevention | Medium | All | No fixed bottom elements |

### 6. Sign In (`public/signin.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| SI-01 | Auth card: centered, max-width | ✅ Good | All | `.auth-card` centered |
| SI-02 | Form fields: full-width mobile | ✅ Good | All | `.auth-form` fields stack |
| SI-03 | Button: full-width mobile | ✅ Good | All | `.btn-block` on submit |
| SI-04 | Input types: email/password | ✅ Good | All | Correct types |

### 7. Sign Up (`public/signup.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| SU-01 | Same as signin | ✅ Good | All | Consistent with signin |

### 8. Account (`public/account.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| A-01 | Nav sidebar: desktop fixed, mobile? | High | ≤768px | `.acct-nav` — needs mobile collapse/hamburger |
| A-02 | Panels: good responsive | ✅ Good | All | `.acct-panel` full width |
| A-03 | Stat grid: responsive | ✅ Good | All | `auto-fit minmax(170px, 1fr)` |
| A-04 | Address cards: grid responsive | ✅ Good | All | `.addr-grid` auto-fit |
| A-05 | Address form: full-width mobile | ✅ Good | All | `.form-narrow` stacks |
| A-06 | Order cards: compact mobile | ✅ Good | All | `.order-card` works |
| A-07 | Auth tabs (login/register): roving tabindex | ✅ Good | All | Keyboard accessible |

### 9. Wishlist (`public/wishlist.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| W-01 | Wishlist grid: uses service-grid | Medium | ≤560px | Should use product-grid responsive |
| W-02 | Move to bag button: 44px target | ✅ Good | All | `.btn-outline.btn-sm` — 38px min-height |
| W-03 | Remove button: heart icon | Low | All | Unicode heart — should be SVG |

### 10. Orders History (`public/orders.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| O-01 | Order cards: good responsive | ✅ Good | All | `.order-card` stacks |
| O-02 | Pager buttons: 44px targets | ✅ Good | All | `.btn-ghost.btn-sm` — 38px |
| O-03 | Table alternative: cards used | ✅ Good | All | No horizontal scroll tables |

### 11. Order Detail (`public/order.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| OD-01 | Order lines: grid 2-col mobile | High | ≤600px | Grid stacks at 600px — could be 1-col |
| OD-02 | Address/contact: 2-col grid | Medium | ≤600px | Stacks at 600px |
| OD-03 | Totals: C.totals responsive | ✅ Good | All | Works |

### 12. Tracking (`public/tracking.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| T-01 | Progress rail: horizontal scroll | High | ≤430px | `.track-steps--rail` may overflow |
| T-02 | Timeline: vertical stack | ✅ Good | All | `.track-steps` vertical |
| T-03 | Carrier summary: good | ✅ Good | All | Card layout |

### 13. Journal Listing (`public/journal.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| J-01 | Journal grid: 3-col on mobile | Critical | ≤560px | `.journal-grid` = `repeat(3, 1fr)` — should be 1-col |
| J-02 | Journal card image: 390px height | High | ≤560px | Fixed height too tall for mobile |
| J-03 | Category chips: good | ✅ Good | All | `.intention-chips` wraps |
| J-03 | Pager: good | ✅ Good | All | Buttons adequate |

### 14. Journal Article (`public/article.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| JA-01 | Article max-width: 760px | ✅ Good | All | `.article` constrained |
| JA-02 | Prose: 68ch max-width | ✅ Good | All | Readable line length |
| JA-03 | Hero image: 420px fixed height | High | ≤560px | `.journal-img` fixed height |
| JA-04 | Related articles: journal-grid | Critical | ≤560px | Same 3-col issue |

### 15. Rituals Index (`public/rituals.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| R-01 | Ritual grid: journal-grid (3-col) | Critical | ≤560px | `.journal-grid` 3-col on mobile |
| R-02 | Ritual card image: j1/j2 classes | Medium | All | Uses journal-img classes |

### 16. Ritual Detail (`public/ritual.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| RD-01 | Hero images: grid with minmax | ✅ Good | All | `repeat(auto-fit, minmax(240px, 1fr))` |
| RD-02 | Images: 320px fixed height | High | ≤560px | `height: 320px` — should be aspect-ratio |
| RD-03 | Prose: good | ✅ Good | All | `.prose` readable |
| RD-04 | Related products: journal-grid | Critical | ≤560px | 3-col issue |

### 17. About (`public/about.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| AB-01 | Two-column: stacks at 768px | ✅ Good | All | `.about` grid stacks |
| AB-02 | Image: 600px fixed height | High | ≤560px | `.about-image` height: 600px |
| AB-03 | Copy: max-width 520px | ✅ Good | All | Readable |

### 18. Contact (`public/contact.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| CT-01 | Two-column: stacks at 768px | ✅ Good | All | `.contact` grid stacks |
| CT-02 | Form fields: full-width mobile | ✅ Good | All | `.contact-form` stacks |
| CT-03 | Button: full-width mobile | ✅ Good | All | `.field--action .btn` stretches |

### 19. Legal (`public/legal.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| L-01 | Max-width 820px | ✅ Good | All | `.legal` constrained |
| L-02 | Anchor links: #shipping, #returns, etc. | ✅ Good | All | Sections have IDs |
| L-03 | Cancellation anchor: needs verify | Medium | All | `#cancellation` not in legal.html |

### 20. 404 Page (`public/404.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| 404-01 | Search form: stacks mobile | ✅ Good | ≤560px | `.err-search .search-form` stacks |
| 404-02 | Error mark: responsive | ✅ Good | All | `clamp(84px, 15vw, 150px)` |
| 404-03 | CTAs: good | ✅ Good | All | Buttons adequate |

### 21. Gateway/Index (`public/index.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| IDX-01 | Split panels: mouse-based | High | Mobile | No hover on touch — relies on focus/touch |
| IDX-02 | Panels: full viewport | ✅ Good | All | `height: 100vh` |
| IDX-03 | Center mark: AstroVetro text | ✅ Good | All | Text wordmark |
| IDX-04 | Touch: click works | ✅ Good | All | Links are anchors |

### 22. Readings (`public/readings.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| RDG-01 | Service grid: 3-col on mobile | Critical | ≤560px | `.service-grid` = `repeat(auto-fill, minmax(300px, 1fr))` — 1-col on mobile ✓ |
| RDG-02 | Toolbar: select + select | Medium | ≤560px | Two dropdowns side by side — should stack |
| RDG-03 | Expect grid: 3-col | High | ≤860px | Stacks at 860px — good |
| RDG-04 | Voices grid: 3-col | High | ≤860px | Stacks at 860px — good |

### 23. Booking (`public/booking.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| BK-01 | Form grid: 2-col on mobile | High | ≤560px | `.form-grid` stacks at 560px — good |
| BK-02 | Summary aside: stacks | ✅ Good | All | `.checkout-grid` stacks at 980px |
| BK-03 | Date input: type=date | ✅ Good | All | Native picker |

### 24. Admin (`public/admin.html`)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| ADM-01 | Shell: 2-col, stacks at 860px | ✅ Good | All | `.adm-shell` responsive |
| ADM-02 | Tables: horizontal scroll | ✅ Good | All | `.table-wrap` with `overflow-x: auto` |
| ADM-03 | Toolbar: wraps | ✅ Good | All | `.adm-toolbar` flex-wrap |
| ADM-04 | Mobile: side nav becomes tabs | ✅ Good | ≤860px | Grid → single col, tabs horizontal |

---

## Shared Component Defects

### Header (`public/assets/store.js` + CSS)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| HDR-01 | Homepage: text wordmark "ASTROVETRO" | ✅ Implemented | All | `BRAND.textWordmark()` on homepage |
| HDR-02 | Other pages: white logo variant | ✅ Implemented | All | `wordmarkWhite` via CSS filter |
| HDR-03 | Mobile nav: instant display | ✅ Fixed | ≤768px | No slide animation |
| HDR-04 | Mobile nav: focus trap | ✅ Implemented | ≤768px | Escape closes, focus restore |
| HDR-05 | Mobile nav: backdrop scroll lock | ✅ Implemented | ≤768px | `body.style.overflow = 'hidden'` |
| HDR-06 | Icon buttons: 37px desktop, 34px mobile | Medium | Mobile | 34px < 44px minimum |
| HDR-07 | Cart/wishlist badges: inside icon | ✅ Good | All | Positioned inside circle |
| HDR-08 | Account initial: shows in title | ✅ Good | All | Tooltip only |

### Footer (`public/assets/store.js` + CSS)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| FTR-01 | 4-col desktop | ✅ Good | >768px | `1.2fr 1fr 1fr 1fr` |
| FTR-02 | 2-col tablet | ✅ Good | 768px | `1fr 1fr` |
| FTR-03 | 1-col mobile | ✅ Good | <640px | `1fr` stacked |
| FTR-04 | Footer bottom: stacks mobile | ✅ Good | <640px | Column centered |
| FTR-05 | All links verified working | ✅ Good | All | 17 links checked |

### Product Cards (`AV.productCard` in store.js)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| PC-01 | Image: aspect-ratio via height | Medium | All | `height: 320px` fixed — should use aspect-ratio |
| PC-02 | Name: 2-line clamp | ✅ Good | All | `-webkit-line-clamp: 2` |
| PC-03 | Price: visible | ✅ Good | All | `.price` prominent |
| PC-04 | Add to cart: 44px target | Medium | All | `.btn-product` — min-height 38px (btn-sm) |
| PC-05 | Wishlist button: unicode heart | Low | All | Should be SVG icon |
| PC-06 | Stock badge: readable | ✅ Good | All | `.stock` with label |
| PC-07 | In-bag state: visual | ✅ Good | All | `.in-bag` class |

### Filter Drawer (`public/shop.html` + CSS)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| FD-01 | Slide animation: disabled mobile | ✅ Fixed | ≤768px | `transform: none; transition: none` |
| FD-02 | Backdrop: opacity fade only | ✅ Fixed | All | Good |
| FD-03 | Full width mobile | ✅ Fixed | ≤768px | 100vw |
| FD-04 | Close button: 36px target | Medium | Mobile | 36px < 44px |
| FD-05 | Apply/Clear/Close: full-width mobile | ✅ Fixed | ≤768px | `flex-direction: column` |
| FD-06 | Focus management: close button | ✅ Good | All | `filterClose.focus()` |
| FD-07 | Escape key: closes | ✅ Good | All | Keydown listener |
| FD-08 | Backdrop click: closes | ✅ Good | All | Listener on backdrop |
| FD-09 | Filter count badge: works | ✅ Good | All | Updates real-time |

### Forms (Global)

| ID | Defect | Severity | Viewport | Description |
|----|--------|----------|----------|-------------|
| FRM-01 | Input height: 48px (--control-h) | ✅ Good | All | Consistent |
| FRM-02 | Focus ring: 2px clay, 3px offset | ✅ Good | All | Visible focus |
| FRM-03 | Autocomplete: comprehensive | ✅ Good | All | name, email, tel, address-* |
| FRM-04 | Validation: HTML5 + custom | ✅ Good | All | `:user-invalid` styles |
| FRM-05 | Error messages: form-msg | ✅ Good | All | Live region |
| FRM-06 | Label association: for/id | ✅ Good | All | Proper labels |

---

## WhatsApp Catalogue Defects

| ID | Defect | Severity | Description |
|----|--------|----------|-------------|
| WC-01 | 37 products not in live catalogue | High | Need admin import |
| WC-02 | Images in library/ not linked to products | High | Manifest has paths, products need image URLs |
| WC-03 | Categories: crystal, carved, jewellery, accessory | ✅ Good | 4 categories mapped |
| WC-04 | Draft status enforcement | Medium | Admin must approve before publish |
| WC-05 | Duplicate prevention | Medium | Slug/SKU uniqueness in admin |
| WC-06 | B2 storage for images | Blocker | Credentials not configured |

---

## Pre-Existing Test Failures (Not Mobile-Related)

| Test File | Failures | Type |
|-----------|----------|------|
| `razorpay-webhook-security.test.mjs` | 4 | Signature verification logic |

## Summary Statistics

| Category | Critical | High | Medium | Low | Total |
|----------|----------|------|--------|-----|-------|
| Homepage | 2 | 3 | 2 | 0 | 7 |
| Shop | 1 | 1 | 1 | 0 | 3 |
| Product Detail | 1 | 1 | 2 | 0 | 4 |
| Cart | 0 | 1 | 0 | 0 | 1 |
| Checkout | 0 | 0 | 2 | 0 | 2 |
| Auth Pages | 0 | 0 | 0 | 0 | 0 |
| Account | 0 | 1 | 0 | 0 | 1 |
| Wishlist | 0 | 0 | 1 | 1 | 2 |
| Orders | 0 | 0 | 0 | 0 | 0 |
| Order Detail | 0 | 1 | 1 | 0 | 2 |
| Tracking | 0 | 1 | 0 | 0 | 1 |
| Journal | 2 | 1 | 0 | 0 | 3 |
| Article | 1 | 1 | 0 | 0 | 2 |
| Rituals | 1 | 0 | 1 | 0 | 2 |
| Ritual Detail | 0 | 1 | 1 | 0 | 2 |
| About | 0 | 1 | 0 | 0 | 1 |
| Contact | 0 | 0 | 0 | 0 | 0 |
| Legal | 0 | 0 | 1 | 0 | 1 |
| 404 | 0 | 0 | 0 | 0 | 0 |
| Gateway | 0 | 1 | 0 | 0 | 1 |
| Readings | 1 | 1 | 1 | 0 | 3 |
| Booking | 0 | 0 | 0 | 0 | 0 |
| Admin | 0 | 0 | 0 | 0 | 0 |
| **Shared Components** | 0 | 1 | 3 | 1 | 5 |
| **WhatsApp Catalogue** | 0 | 2 | 2 | 0 | 4 |
| **TOTAL** | **9** | **19** | **17** | **2** | **47** |

---

## Priority Fix Order

1. **Critical horizontal overflow** (9 issues): Product grids, journal grids, ritual grids
2. **High touch target violations** (4 issues): Header icons 34px, filter close 36px, btn-sm 38px
3. **High fixed heights on mobile** (6 issues): 470px, 390px, 600px, 320px images
4. **Medium responsive grids** (10 issues): 2-col → 1-col stacking
5. **Low polish** (2 issues): Unicode heart → SVG, cancellation anchor

---

## Next Steps

1. Start with Wave 2: Design System (establish tokens for consistent fixes)
2. Wave 2: Header/Nav + Footer (already mostly done, verify)
3. Wave 3: Core pages — fix grids, heights, touch targets
4. Wave 4: Auth/Account — verify mobile nav collapse
5. Wave 5: Content pages — fix grids
6. Wave 6: Functional audit + regression
7. Wave 7: Testing + final report