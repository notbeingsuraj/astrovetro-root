# PLAN.md — Plan 06-01: Functional Audit of Entire Application

## Plan Identity
- **Plan Number**: 06-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 6 (Functional Audit & Regression)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Critical requirement: Do not focus exclusively on appearance. Inspect all interactive elements across the entire application. Every visible interactive control must perform its advertised action. Do not treat HTTP 200 as proof an interaction works.

## Tasks

### Task 1: Button Audit
- [ ] All `<button>` elements have click handlers or native behavior
- [ ] No buttons without actions (except intentionally disabled)
- [ ] Loading states: disabled + spinner/text change during async
- [ ] Disabled state: visually distinct, keyboard inaccessible
- [ ] Success/error feedback after action (toast, UI update)
- [ ] No duplicate event listeners (check `btn.dataset.avBusy` pattern)
- [ ] `this` binding correct in handlers
- [ ] Event delegation where appropriate (add-to-cart, wishlist)

### Task 2: Link Audit
- [ ] All `<a href>` navigate to valid destinations
- [ ] No `href="#"` or `href="javascript:void(0)"` without handler
- [ ] External links open in new tab (`target="_blank" rel="noopener"`)
- [ ] Internal links use correct paths
- [ ] Anchor links (`#section`) work on same page
- [ ] No broken links (404 on click)

### Task 3: Menu/Navigation Audit
- [ ] Desktop nav: all links work, active state correct
- [ ] Mobile nav: opens/closes, all links work, closes after navigation
- [ ] Header actions: search, wishlist, cart, account — all navigate correctly
- [ ] Footer links: all 17 links navigate to real pages
- [ ] Breadcrumbs/back links work

### Task 4: Search Audit
- [ ] Shop search: input → submit → results update
- [ ] Header search icon: `?focus=1` focuses field
- [ ] Search loading state shown
- [ ] Search empty state actionable
- [ ] Search preserves other filters

### Task 5: Filter Audit
- [ ] Filter button opens drawer
- [ ] Category dropdown: change → URL updates → results refetch
- [ ] Intention chips: click → toggles → URL updates → results refetch (on Apply)
- [ ] Sort dropdown: change → URL updates → results refetch
- [ ] Apply: closes drawer, triggers refetch
- [ ] Clear All: resets all, triggers refetch
- [ ] Close: closes without applying
- [ ] Backdrop click closes
- [ ] Escape key closes
- [ ] Focus management correct

### Task 6: Form Audit
- [ ] All forms: submit handler prevents default, validates, submits
- [ ] Required fields: HTML5 `required` + custom validation
- [ ] Email fields: `type="email"` validation
- [ ] Password fields: `type="password"`, minlength enforced
- [ ] Tel fields: `type="tel"`, `inputmode="tel"`, autocomplete="tel"
- [ ] Address fields: proper autocomplete attributes
- [ ] PIN code: `inputmode="numeric"`, `pattern="[0-9]{6}"`, `maxlength=6`
- [ ] Field-level errors: shown near field, announced (aria-live)
- [ ] Form submit: loading state, error handling, success feedback
- [ ] No duplicate submissions (idempotency keys where needed)

### Task 7: Modal/Drawer Audit
- [ ] Filter drawer: open/close, backdrop, escape, focus trap
- [ ] Mobile nav: open/close, escape, focus restore
- [ ] Any other modals: same patterns
- [ ] No overlay blocking unrelated controls (z-index)

### Task 8: Accordion/Carousel Audit
- [ ] Any accordions: keyboard accessible, ARIA expanded
- [ ] Any carousels: navigation works, autoplay pause on hover
- [ ] Touch/swipe support on mobile

### Task 9: Quantity Controls Audit
- [ ] Product detail stepper: −/+/quantity, aria-live
- [ ] Cart line steppers: −/+/quantity, stock limits
- [ ] Wishlist move-to-cart: quantity respected
- [ ] Disabled at limits (0 and max)

### Task 10: Cart Actions Audit
- [ ] Add to cart: guest + signed-in, loading, toast, badge update
- [ ] Update quantity: debounced, server sync, totals update
- [ ] Remove line: confirmation if needed, badge update
- [ ] Clear cart: confirmation, clears guest/server
- [ ] Merge guest cart on sign in: sequential, toast summary

### Task 11: Wishlist Actions Audit
- [ ] Save/unsave: toggle, aria-pressed, toast, badge update
- [ ] Move to cart: removes from wishlist, adds to cart
- [ ] Requires auth: redirects with `next`

### Task 12: Checkout Actions Audit
- [ ] Address selection: radio + form toggle
- [ ] Payment method: radio, COD always, Card conditional
- [ ] Place order: disabled until address, loading, idempotent
- [ ] COD: creates order, clears cart, redirects
- [ ] Card: creates session, opens provider, confirms, redirects
- [ ] Payment failure: error shown, retry possible, bag intact

### Task 13: Authentication Audit
- [ ] Sign in: validates, loads, merges cart, redirects
- [ ] Register: validates, loads, merges cart, redirects
- [ ] Sign out: clears caches, redirects
- [ ] Session refresh: transparent, maintains state
- [ ] Protected pages: redirect to sign in with `next`

### Task 14: Account Navigation Audit
- [ ] Dashboard panels: switch without losing form state
- [ ] Orders: list, view detail, track
- [ ] Addresses: list, add, edit, default, remove
- [ ] Wishlist: list, remove, move to cart
- [ ] Profile: save name/phone/email
- [ ] Password: change, signs out

### Task 15: Admin Interactions Audit (if accessible)
- [ ] Admin dashboard: stats load
- [ ] Product management: CRUD works
- [ ] Category management: CRUD works
- [ ] Order management: status updates
- [ ] Image upload: works with storage adapter

### Task 16: JavaScript Runtime Error Audit
- [ ] Open each page, check console for errors
- [ ] No `Uncaught TypeError`, `ReferenceError`, `SyntaxError`
- [ ] No "Cannot read property of undefined"
- [ ] No "Cannot set property of null"
- [ ] No event handler errors
- [ ] Network errors handled gracefully (toasted, not thrown)

### Task 17: Race Condition Audit
- [ ] Double-click add-to-cart: `dataset.avBusy` guard
- [ ] Rapid quantity changes: debounced/busy guard
- [ ] Rapid filter changes: loadToken pattern
- [ ] Concurrent checkout clicks: `placing` guard + idempotency key

### Task 18: Loading State Audit
- [ ] Skeleton loaders shown during fetch
- [ ] `aria-busy="true"` on loading regions
- [ ] Button loading: spinner + disabled
- [ ] Page transitions: no flash of unstyled content
- [ ] Failed loads: error state, retry button

## Files to Test
- All HTML pages in `public/`
- All JS modules in `public/assets/`
- All API endpoints via UI interactions

## Methodology
1. Start dev server
2. Use Playwright for automated interaction testing
3. Manual testing for complex flows
4. Console monitoring throughout
5. Network tab monitoring for duplicate/failed requests

## Success Criteria
- [ ] Zero JavaScript runtime errors on any page
- [ ] Every button performs its advertised action
- [ ] Every link navigates to valid destination
- [ ] Every form submits and handles success/error
- [ ] Every modal/drawer opens/closes correctly
- [ ] Every filter/search/cart/wishlist/checkout action works
- [ ] No duplicate requests
- [ ] No race conditions
- [ ] Loading states correct
- [ ] Error states handled and announced
- [ ] Desktop behavior unchanged

## Dependencies
- Requires all Wave 3-5 implementations complete
- Dev server must be running