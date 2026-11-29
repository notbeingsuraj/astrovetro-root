# PLAN.md — Plan 01-02: Complete Mobile Page Audit

## Plan Identity
- **Plan Number**: 01-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 1 (Baseline & Discovery)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Identify every customer-facing page and inspect it at mobile widths. Create a comprehensive page-by-page defect inventory covering horizontal overflow, incorrect spacing, overlapping elements, text clipping, oversized headings, unreadable text, poor image sizing, broken grid layouts, inconsistent buttons, tiny touch targets, fixed elements covering content, unnecessary scrolling, empty/broken content areas, and elements that appear visually correct but are not interactive.

## Pages to Audit (Minimum)

### Core Commerce Pages
- [ ] Homepage (`public/home.html`)
- [ ] Shop (`public/shop.html`)
- [ ] Category/Collection pages (shop with filters)
- [ ] Product Detail (`public/product.html`)
- [ ] Search Results (shop with search param)
- [ ] Cart (`public/cart.html`)
- [ ] Checkout (`public/checkout.html`)

### Authentication & Account Pages
- [ ] Sign In (`public/signin.html`)
- [ ] Registration (`public/signup.html`)
- [ ] Password Recovery (part of account)
- [ ] Customer Dashboard (`public/account.html?view=overview`)
- [ ] Account Profile (`public/account.html?view=profile`)
- [ ] Saved Addresses (`public/account.html?view=addresses`)
- [ ] Wishlist (`public/wishlist.html`)
- [ ] Order History (`public/orders.html`)
- [ ] Order Details (`public/order.html`)
- [ ] Order Tracking (`public/tracking.html`)

### Content Pages
- [ ] Journal Listing (`public/journal.html`)
- [ ] Journal Article (`public/article.html`)
- [ ] Ritual Pages (`public/rituals.html`, `public/ritual.html`)
- [ ] About (`public/about.html`)
- [ ] Contact (`public/contact.html`)
- [ ] FAQ (`public/legal.html#faq`)
- [ ] Policy/Informational (`public/legal.html`)
- [ ] Error/Empty States (404, empty cart, empty wishlist, no search results)

### Shared Components
- [ ] Header (desktop + mobile nav)
- [ ] Footer
- [ ] Product Cards
- [ ] Dialogs/Modals
- [ ] Drawers (filter drawer, mobile nav)
- [ ] Notifications/Toasts
- [ ] Reusable UI components (buttons, inputs, selects, steppers, chips, badges)

## Audit Dimensions (Per Page)

### Visual/Layout Defects
- [ ] Horizontal overflow (scrollbars, content wider than viewport)
- [ ] Incorrect spacing (excessive gaps, cramped content, inconsistent padding)
- [ ] Overlapping elements (z-index issues, fixed headers covering content)
- [ ] Text clipping (overflow hidden, text cut off)
- [ ] Oversized headings (too large for mobile, awkward line breaks)
- [ ] Unreadable text (too small, low contrast, poor line height)
- [ ] Poor image sizing (stretched, squashed, wrong aspect ratio, too large/small)
- [ ] Broken grid layouts (cards too narrow, wrong column count, misaligned)
- [ ] Inconsistent buttons (different heights, padding, touch targets)
- [ ] Tiny touch targets (< 44px)
- [ ] Fixed elements covering content (sticky header, footer, modals)
- [ ] Unnecessary scrolling (horizontal, excessive vertical)
- [ ] Empty/broken content areas (skeleton loaders stuck, missing data)

### Functional/Interaction Defects
- [ ] Elements appear correct but not interactive (buttons without handlers, links to nowhere)
- [ ] Missing event listeners
- [ ] Broken event delegation
- [ ] Incorrect `this` binding
- [ ] Duplicate event listeners
- [ ] JavaScript runtime errors (console)
- [ ] Detached DOM references
- [ ] Incorrect `pointer-events`
- [ ] Overlay/z-index problems
- [ ] Buttons without actions
- [ ] Links with invalid destinations
- [ ] Requests triggered multiple times
- [ ] Race conditions
- [ ] Incorrect loading states

## Viewport Test Matrix
Test each page at:
- [ ] 320px (small mobile)
- [ ] 360px (standard mobile)
- [ ] 375px (iPhone SE/standard)
- [ ] 390px (iPhone 12/13/14)
- [ ] 430px (large mobile)
- [ ] 540px (phablet)
- [ ] 768px (tablet portrait)
- [ ] 1024px (tablet landscape/small desktop)
- [ ] 1440px (desktop)

## Methodology
1. Start dev server: `node server.js` (or use existing)
2. Use Playwright/puppeteer for automated viewport testing
3. Capture screenshots at each viewport
4. Inspect console for errors
5. Inspect network for failed requests
6. Manually interact with each control
7. Document every defect with: page, viewport, defect type, description, screenshot reference, severity

## Files to Create
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md` — Page-by-page defect inventory
- `.planning/phases/01-5-mobile-rework/screenshots/` — Visual evidence (organized by page/viewport)

## Success Criteria
- [ ] Every page listed above audited at all 9 viewport sizes
- [ ] Defect inventory created with severity classification (Critical/High/Medium/Low)
- [ ] Screenshots captured for visual defects
- [ ] Console errors documented
- [ ] Network failures documented
- [ ] Interactive defects documented
- [ ] No page skipped without justification

## Dependencies
- Requires BASELINE.md from Plan 01-01
- Dev server must be runnable