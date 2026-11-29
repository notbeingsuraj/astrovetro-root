# PLAN.md — Plan 03-02: Shop & Product Discovery

## Plan Identity
- **Plan Number**: 03-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 3 (Core Pages)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
The Shop experience must work naturally on mobile. Fix search (full-width field, clear action, mobile keyboard, loading/empty states), filters (single filter icon button, drawer with categories/intentions/sort/apply/clear/close), and product cards (image ratios, name length, price visibility, discount display, wishlist, add-to-cart, loading/out-of-stock states, card spacing, touch behavior).

## Tasks

### Task 1: Search Field
- [ ] Full-width search field on mobile (≤560px)
- [ ] Clear search action (submit button visible)
- [ ] Proper mobile keyboard behavior (`type="search"`, `inputmode="search"`)
- [ ] Search loading state (skeleton/spinner)
- [ ] Search empty state ("Nothing matches — try different intention/filter" + Clear filters button)
- [ ] Preserve existing API behavior (`/api/products?search=`)
- [ ] Header search icon deep-links with `?focus=1` — focuses field on load

### Task 2: Filter System
- [ ] Single filter icon button (not scattered controls)
- [ ] Filter drawer panel (slide-in on desktop, instant on mobile ≤768px)
- [ ] Drawer contains:
  - [ ] Categories dropdown (populated from API)
  - [ ] Intentions as chips (populated from API, "All" option)
  - [ ] Sorting dropdown (Newest, Price low-high, Price high-low, Top rated, Name)
  - [ ] Apply button (closes drawer, triggers refetch)
  - [ ] Clear All button (resets all filters, triggers refetch)
  - [ ] Close button (closes drawer without applying)
- [ ] Background scroll lock when drawer open
- [ ] Escape key closes drawer
- [ ] Backdrop click closes drawer
- [ ] Focus management (focus close button on open, return to filter button on close)
- [ ] Correct filter state reflected in URL params
- [ ] No duplicate requests (debounced/refetch token)
- [ ] Correct pagination (page resets to 1 on filter change)
- [ ] Sorting and filtering work together

### Task 3: Filter Count Badge
- [ ] Badge on filter button shows active filter count
- [ ] Updates in real-time
- [ ] Hidden when zero

### Task 4: Product Cards
- [ ] Image ratios consistent (square or 4:5, not stretched)
- [ ] Product name: max 2 lines, ellipsis overflow
- [ ] Price always visible, prominent
- [ ] Discount display only where genuine (compareAtPrice > price)
- [ ] Wishlist control (heart icon, aria-pressed, touch target ≥44px)
- [ ] Add-to-cart action (button, touch target ≥44px, loading state)
- [ ] Loading states (skeleton while grid loads)
- [ ] Out-of-stock state (disabled button, "Unavailable" label)
- [ ] Card spacing consistent (16px gap)
- [ ] Touch behavior: tap card → navigate to product, tap buttons → action
- [ ] Cards not too small/dense on narrow screens (min-width 160px, max 1fr)

### Task 5: Featured Rail
- [ ] "Most chosen / Where to begin" rail shows when no filters active
- [ ] Hidden when any filter applied
- [ ] 4 products max
- [ ] Responsive grid

### Task 6: Pagination
- [ ] Prev/Next buttons with page indicator
- [ ] Touch targets ≥44px
- [ ] Smooth scroll to top on page change
- [ ] Correct `hasMore` handling

### Task 7: Result Count
- [ ] Shows "X pieces" or "X piece"
- [ ] Updates with filter/search

### Task 8: Cross-Viewport Testing
- [ ] 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Search field stacks vertically on mobile
- [ ] Filter drawer full-width on mobile
- [ ] Product grid columns: 1 (mobile), 2 (tablet), 4 (desktop)
- [ ] No horizontal overflow

## Files to Modify
- `public/shop.html` — Structure, filter drawer markup, search form
- `public/assets/app.css` — Shop toolbar, filter drawer, product grid, card styles
- `public/assets/store.js` — Product card renderer (if changes needed)
- `public/styles.css` — Base toolbar/search styles

## Files to Read
- `public/shop.html` (current implementation)
- `public/assets/store.js` (productCard, filter drawer logic)
- `public/assets/app.css` (current shop/filter styles)
- `public/styles.css` (toolbar, search-field styles)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md` (shop defects)
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Search works on mobile: full-width, keyboard, loading, empty states
- [ ] Filter drawer: single button, all controls inside, apply/clear/close work
- [ ] Filter drawer: no slide animation on mobile, slide on desktop
- [ ] Background scroll lock, Escape, backdrop click, focus management all work
- [ ] Filter state in URL, pagination resets, sorting + filtering combined
- [ ] Product cards: images correct ratio, names truncated, prices visible, wishlist/cart work
- [ ] Cards not too dense on 320px (min 160px width)
- [ ] Featured rail shows/hides correctly
- [ ] Pagination works, scroll to top
- [ ] Result count updates
- [ ] No horizontal overflow at any viewport
- [ ] Desktop (1440px) visually identical to baseline

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Header/Nav (Plan 02-02) and Footer (Plan 02-03)
- Uses shared `AV.productCard()` from store.js
- Filter drawer animation fixes from mobile animation work (already done)