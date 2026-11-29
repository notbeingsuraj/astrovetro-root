# PLAN.md — Plan 03-03: Product Details, Cart & Checkout

## Plan Identity
- **Plan Number**: 03-03
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 3 (Core Pages)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Improve mobile product details (image gallery, thumbnails, readable descriptions, touch-friendly quantity, prominent prices, clear stock status, clear add-to-cart, readable long descriptions/specs, image loading/failure states), cart (correct images/details, usable quantity controls, working remove, validated prices, accurate subtotal/shipping/total, clear checkout action, empty cart state), and checkout (mobile-usable forms, prevent keyboard overlap, appropriate input types/autocomplete, field-level validation, visible order summary, working address selection, preserved payment abstraction, verified payment failure/retry).

## Tasks

### Product Details (`public/product.html`)

#### Task 1: Image Gallery
- [ ] Main stage image: proper height (620px desktop, 430px mobile ≤980px)
- [ ] Thumbnail strip: accessible (keyboard navigable, aria labels)
- [ ] Thumbnail click/tap switches main image
- [ ] Active thumbnail indicated (aria-current, border)
- [ ] Image loading: fetchpriority="high" for main, lazy for thumbs
- [ ] Image failure fallback (onerror → use full-size)
- [ ] Aspect ratio preserved (object-fit: cover)
- [ ] Gallery works with single image (no thumbs shown)

#### Task 2: Product Information
- [ ] Category/stone/meta line readable
- [ ] Product name: appropriate size, not clipped, wraps cleanly
- [ ] Rating display (stars + numeric)
- [ ] Price: prominent, Cormorant Garamond, good size
- [ ] Description: readable line height, max-width constrained
- [ ] Intention chips: wrap, touch targets
- [ ] Meta grid (In brief, etc.): readable

#### Task 3: Quantity & Add to Cart
- [ ] Stepper: − / quantity / + buttons, 44px touch targets
- [ ] Quantity display: aria-live for screen readers
- [ ] Max quantity respects stock
- [ ] Add to Cart button: prominent, 44px minimum height, clear label
- [ ] Loading state on add (spinner, disabled)
- [ ] Success toast appears
- [ ] Out of stock: button disabled, clear "Unavailable" message

#### Task 4: Related Products
- [ ] Grid responsive (4/2/1 columns)
- [ ] Uses shared productCard renderer

### Cart (`public/cart.html`)

#### Task 5: Cart Lines
- [ ] Product images display correctly (aspect ratio, fallback art)
- [ ] Product name, price, quantity visible
- [ ] Quantity stepper: 44px touch targets, works
- [ ] Remove action works (confirmation if needed)
- [ ] Line total updates with quantity
- [ ] Stock limit enforced (max quantity)
- [ ] Flagged items (out of stock) shown clearly

#### Task 6: Cart Summary
- [ ] Subtotal, shipping, total accurate
- [ ] Free shipping threshold shown (if applicable)
- [ ] "Checkout" button: prominent, full-width on mobile
- [ ] Empty cart state: clear message, CTAs to shop/wishlist
- [ ] Guest bag notice: "This is a preview" banner

#### Task 7: Mobile Layout
- [ ] Single column on mobile (grid → flex)
- [ ] Summary below cart lines (not sticky sidebar)
- [ ] Sticky summary on desktop only (≥980px)

### Checkout (`public/checkout.html`)

#### Task 8: Address Selection
- [ ] Saved addresses as radio options
- [ ] "Use different address" expands form
- [ ] Form fields: appropriate autocomplete (name, tel, address-line1, address-line2, address-level2, address-level1, postal-code, country-name)
- [ ] PIN code: inputmode="numeric", pattern="[0-9]{6}", maxlength=6
- [ ] Field-level validation (HTML5 + custom)
- [ ] Keyboard overlap prevented (proper spacing, no fixed bottom elements)

#### Task 9: Payment Methods
- [ ] Cash on Delivery: always available
- [ ] Card/UPI: only when `paymentsLive` true
- [ ] Clear labels, hints for each
- [ ] Selected state visible

#### Task 10: Place Order
- [ ] Button disabled until address selected
- [ ] Button label changes: "Place order · ₹X" (COD) vs "Pay ₹X" (Card)
- [ ] Loading state during order placement
- [ ] Idempotency key preserved across retries
- [ ] Error handling: message shown near button (not in hidden form)
- [ ] Success: toast + redirect to order page

#### Task 11: Order Summary Sidebar
- [ ] Visible on desktop (sticky)
- [ ] Below form on mobile
- [ ] Shows line items, totals
- [ ] "Priced by servers from live stock" note

#### Task 12: Cross-Viewport Testing
- [ ] 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Product gallery: thumbs accessible, stage correct height
- [ ] Cart: single column mobile, two-column desktop
- [ ] Checkout: forms usable, summary visible, no keyboard overlap
- [ ] All touch targets ≥44px
- [ ] No horizontal overflow
- [ ] Desktop preserved

## Files to Modify
- `public/product.html` — Gallery, info, quantity, add-to-cart
- `public/cart.html` — Cart lines, summary, empty state
- `public/checkout.html` — Address, payment, place order
- `public/assets/app.css` — Product gallery, cart grid, checkout grid, form styles
- `public/styles.css` — Base form/control styles

## Files to Read
- `public/product.html`, `public/cart.html`, `public/checkout.html`
- `public/assets/app.css` (pd, cart-grid, checkout-grid, form styles)
- `public/styles.css` (form, input, stepper styles)
- `public/assets/store.js` (AV.bag, stepper logic)
- `public/assets/customer.js` (C.customer utilities)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Product gallery: main image + thumbs work, accessible, loading/failure handled
- [ ] Product info: readable at all viewports, no clipped text
- [ ] Quantity stepper: 44px touch targets, respects stock, aria-live
- [ ] Add to Cart: prominent, loading state, toast feedback
- [ ] Cart: images correct, quantities work, remove works, totals accurate
- [ ] Cart empty state: clear, actionable
- [ ] Checkout forms: autocomplete, validation, no keyboard overlap
- [ ] Address selection: radios + form toggle works
- [ ] Payment: COD always, Card only when live
- [ ] Place order: loading, idempotent, error visible, success redirects
- [ ] Order summary visible at all viewports
- [ ] No horizontal overflow
- [ ] Desktop (1440px) visually identical to baseline

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Header/Nav (Plan 02-02) and Footer (Plan 02-03)
- Uses AV.bag, AV.cart, AV.addresses, AV.checkout from api.js
- Uses C.customer utilities from customer.js