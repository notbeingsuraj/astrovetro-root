# PLAN.md — Plan 07-01: Testing Strategy Execution

## Plan Identity
- **Plan Number**: 07-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 7 (Testing, Performance & Final Report)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Execute comprehensive testing strategy using actual browser automation. Test entire application at all 9 viewport sizes. Include visual screenshots, browser console inspection, network request inspection, interaction testing, responsive overflow checks, accessibility checks, regression tests, and full automated test suite.

## Tasks

### Task 1: Playwright Setup
- [ ] Install Playwright: `npm install -D @playwright/test`
- [ ] Create `playwright.config.ts` with:
  - [ ] Projects for each viewport: 320, 360, 375, 390, 430, 540, 768, 1024, 1440
  - [ ] Projects for light/dark color scheme
  - [ ] Project for `prefers-reduced-motion: reduce`
  - [ ] Base URL: `http://localhost:3000` (dev server)
  - [ ] Screenshot on failure
  - [ ] Trace on failure
  - [ ] Video on failure
  - [ ] Console error capture
  - [ ] Network failure capture

### Task 2: Visual Regression Screenshots
- [ ] Capture screenshots for every page at every viewport
- [ ] Organize: `screenshots/{page}/{viewport}.png`
- [ ] Pages: home, shop, product, cart, checkout, signin, signup, account (all panels), wishlist, orders, order, tracking, journal, article, rituals, ritual, about, contact, legal, 404
- [ ] Viewports: 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Compare with baseline (if baseline exists)

### Task 3: Browser Console Inspection
- [ ] Capture all console messages (error, warning, log) per page
- [ ] Fail test on any `console.error`
- [ ] Document `console.warn` for review
- [ ] Save console logs per page/viewport

### Task 4: Network Request Inspection
- [ ] Capture all network requests per page
- [ ] Identify failed requests (4xx, 5xx)
- [ ] Identify duplicate requests (same URL within 500ms)
- [ ] Measure load times
- [ ] Save HAR files per page/viewport

### Task 5: Interaction Testing
- [ ] Homepage: hero CTA, intention cards, product cards, rituals CTA
- [ ] Shop: search, filter drawer, category/intentions/sort, pagination, product cards (add to cart, wishlist)
- [ ] Product: image gallery thumbs, quantity stepper, add to cart, save, related products
- [ ] Cart: quantity steppers, remove, clear, checkout button
- [ ] Checkout: address selection, new address form, payment selection, place order (COD)
- [ ] Auth: sign in, register, sign out, password change
- [ ] Account: panel switching, address CRUD, profile save, password change
- [ ] Wishlist: grid, remove, move to cart
- [ ] Orders: list, view detail, track
- [ ] Journal: listing, article reading
- [ ] Rituals: list, detail, booking
- [ ] Contact: form submit
- [ ] Legal: anchor navigation

### Task 6: Responsive Overflow Checks
- [ ] Automated check: `document.documentElement.scrollWidth > document.documentElement.clientWidth`
- [ ] Run on every page at every viewport
- [ ] Fail on any horizontal overflow
- [ ] Document overflow source (element, CSS rule)

### Task 7: Accessibility Checks
- [ ] Run axe-core on each page
- [ ] Check: color contrast, ARIA labels, focus order, heading hierarchy, landmark regions, form labels, image alt text
- [ ] Keyboard navigation: Tab through entire page, all interactive elements reachable
- [ ] Focus visible: `:focus-visible` styles present
- [ ] Screen reader: live regions for toasts, `aria-live` on dynamic content
- [ ] `prefers-reduced-motion`: animations disabled

### Task 8: Regression Tests
- [ ] Run full `npm test` suite
- [ ] Compare results with BASELINE.md
- [ ] Document any new failures
- [ ] Investigate each failure individually

### Task 9: Test Documentation
- [ ] Create `TEST_RESULTS.md` in phase directory with:
  - [ ] Screenshot inventory
  - [ ] Console error log
  - [ ] Network failure log
  - [ ] Interaction test results (pass/fail per action)
  - [ ] Overflow check results
  - [ ] Accessibility violations
  - [ ] Regression test comparison

## Files to Create
- `playwright.config.ts`
- `tests/e2e/` — Playwright test files
- `.planning/phases/01-5-mobile-rework/TEST_RESULTS.md`
- `.planning/phases/01-5-mobile-rework/screenshots/` — Visual evidence

## Files to Read
- All HTML pages
- `public/assets/app.css`, `public/styles.css`
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Playwright installed and configured
- [ ] Screenshots captured for all pages at all 9 viewports
- [ ] Zero console errors on any page
- [ ] Zero network failures (except expected 404s for missing optional resources)
- [ ] Zero duplicate requests
- [ ] All interactions work as advertised
- [ ] Zero horizontal overflow at any viewport
- [ ] Zero critical accessibility violations
- [ ] `prefers-reduced-motion` respected
- [ ] Regression test suite: no new failures vs baseline
- [ ] TEST_RESULTS.md complete with evidence

## Dependencies
- Requires all Wave 1-6 implementations complete
- Dev server must be running
- Node.js + npm available