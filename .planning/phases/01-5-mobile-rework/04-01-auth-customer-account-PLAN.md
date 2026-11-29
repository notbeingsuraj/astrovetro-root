# PLAN.md — Plan 04-01: Authentication & Customer Account

## Plan Identity
- **Plan Number**: 04-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 4 (Auth & Account)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Test every authentication and account workflow on mobile: registration, login, logout, password recovery, session persistence, token refresh, profile updates, address management, wishlist, cart persistence, order history, order tracking. Ensure forms fit mobile viewports, validation errors readable, buttons accessible, loading states work, successful/failed responses handled correctly, navigation after authentication works. Do not weaken security or authentication validation.

## Tasks

### Task 1: Sign In Page (`public/signin.html`)
- [ ] Form fits mobile viewport (no horizontal overflow)
- [ ] Email field: `type="email"`, `autocomplete="email"`, `autofocus`
- [ ] Password field: `type="password"`, `autocomplete="current-password"`
- [ ] Submit button: full-width on mobile, 44px minimum height
- [ ] Validation errors: readable, near field, announced to screen readers
- [ ] Loading state on submit (spinner, disabled)
- [ ] Error toast for invalid credentials
- [ ] Success: toast + redirect to `next` param or `/account.html`
- [ ] "Create account" link navigates to signup with `next` preserved
- [ ] "Continue browsing" link works
- [ ] Already signed in → redirect to `next`

### Task 2: Registration Page (`public/signup.html` — part of account.html?view=register)
- [ ] Form fits mobile viewport
- [ ] Fields: Full name (required), Email (required, email type), Phone (optional, tel), Password (required, minlength=8, new-password autocomplete)
- [ ] Submit button: full-width mobile, 44px height
- [ ] Validation errors readable
- [ ] Loading state on submit
- [ ] Error handling (duplicate email, weak password, etc.)
- [ ] Success: toast + guest cart merge + redirect to `next`
- [ ] "Sign in instead" link works with `next` preserved

### Task 3: Account Page — Auth Mode (`public/account.html?view=login|register`)
- [ ] Tabs for Sign In / Create Account (roving tabindex, arrow keys)
- [ ] Active panel shown, inactive hidden
- [ ] Form validation same as standalone pages
- [ ] `next` parameter preserved through tab switch
- [ ] Mobile: tabs stack or scroll, touch targets adequate

### Task 4: Signed-In Account Dashboard (`public/account.html?view=overview`)
- [ ] Navigation sidebar: Overview, Orders, Addresses, Saved, Profile, Password
- [ ] Mobile: nav collapses or stacks, accessible
- [ ] Stat cards: Orders, Dispatched, Saved, In your bag — counts displayed
- [ ] Latest order card: order number, date, items, total, status badge, View/Track actions
- [ ] Default address display or "add address" CTA
- [ ] Welcome message
- [ ] All touch targets ≥44px
- [ ] No horizontal overflow

### Task 5: Orders Panel (`?view=orders`)
- [ ] List of recent orders (5 most recent)
- [ ] Each row: order number, date, item count, total, status badge
- [ ] Link to full order history (`/orders.html`)
- [ ] Mobile: compact rows, touch targets

### Task 6: Addresses Panel (`?view=addresses`)
- [ ] List saved addresses as cards
- [ ] Each card: label, name, formatted address, phone
- [ ] Actions: Edit, Make Default (if not default), Remove
- [ ] "Add an address" button → inline form
- [ ] Address form: all fields with proper autocomplete
- [ ] Save/Update works, toast feedback
- [ ] Make default: server call, re-renders from response
- [ ] Remove: confirmation, toast, re-renders
- [ ] Mobile: form full-width, cards stack

### Task 7: Wishlist Panel (`?view=wishlist`)
- [ ] Count display
- [ ] Link to full wishlist page (`/wishlist.html`)
- [ ] "Find something to save" CTA to shop

### Task 8: Profile Panel (`?view=profile`)
- [ ] Fields: Full name, Phone, Email (changing email requires confirmation)
- [ ] Current email shown, new email input with hint
- [ ] Save changes: loading, toast, re-renders from server response
- [ ] Email change held for confirmation — UI reflects pending state

### Task 9: Password Panel (`?view=password`)
- [ ] Current password, New password (min 8 chars), Confirm
- [ ] Change password: loading, toast, signs out everywhere
- [ ] Redirect to sign in after 1.8s

### Task 10: Sign Out
- [ ] Button in nav sidebar
- [ ] Loading state, clears local caches
- [ ] Toast "You are signed out"
- [ ] Redirect to `/account.html`

### Task 11: Full Wishlist Page (`public/wishlist.html`)
- [ ] Grid of saved products
- [ ] Each card: image, name, price, move to cart, remove
- [ ] Move to cart: uses `AV.wishlist.moveToCart()`
- [ ] Empty state: clear message, shop CTA
- [ ] Mobile: single column grid

### Task 12: Order History (`public/orders.html`)
- [ ] Paginated list of all orders
- [ ] Each order: number, date, status, total, items, View/Track actions
- [ ] Mobile: compact cards

### Task 13: Order Detail (`public/order.html`)
- [ ] Order header: number, date, status badge
- [ ] Delivery address
- [ ] Line items: image, name, quantity, price, line total
- [ ] Totals: subtotal, shipping, tax, total
- [ ] Tracking link if trackable
- [ ] Mobile: stacked layout, readable

### Task 14: Order Tracking (`public/tracking.html`)
- [ ] Tracking timeline
- [ ] Current status highlighted
- [ ] Carrier info, tracking number
- [ ] Mobile: vertical timeline

### Task 15: Cross-Cutting Concerns
- [ ] Session persistence: page refresh maintains auth state
- [ ] Token refresh: automatic, transparent
- [ ] Cart persistence: guest → signed-in merge works
- [ ] Wishlist persistence: requires auth, redirects to sign in with `next`
- [ ] Form validation: HTML5 + server errors displayed
- [ ] Loading states: all async actions show busy state
- [ ] Error toasts: announced via live region
- [ ] `prefers-reduced-motion` respected
- [ ] No security weakening

### Task 16: Cross-Viewport Testing
- [ ] 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Forms never overflow
- [ ] Buttons full-width on mobile, appropriate on desktop
- [ ] Nav sidebar: desktop fixed, mobile collapsible
- [ ] Tables (orders/addresses): horizontal scroll container on mobile
- [ ] No horizontal overflow on page
- [ ] Desktop preserved

## Files to Modify
- `public/account.html` — All panels, auth mode, dashboard
- `public/signin.html` — Sign in form
- `public/wishlist.html` — Full wishlist page
- `public/orders.html` — Order history
- `public/order.html` — Order detail
- `public/tracking.html` — Order tracking
- `public/assets/app.css` — Account layout, forms, panels, tables
- `public/assets/customer.js` — C.customer utilities (form handling, loading, errors)
- `public/assets/store.js` — AV.auth, AV.bag.mergeGuestCart, AV.toggleSaved

## Files to Read
- `public/account.html`, `public/signin.html`, `public/wishlist.html`, `public/orders.html`, `public/order.html`, `public/tracking.html`
- `public/assets/customer.js`
- `public/assets/store.js` (auth, bag, wishlist)
- `public/assets/api.js` (AV.auth, AV.account, AV.addresses, AV.orders, AV.wishlist)
- `public/assets/app.css` (acct-layout, acct-nav, acct-panel, form-narrow, stat-grid, order-card, addr-grid)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Sign in: form fits, validates, loads, succeeds, redirects with cart merge
- [ ] Register: form fits, validates, loads, succeeds, redirects with cart merge
- [ ] Account dashboard: stats, latest order, address, welcome — all readable mobile
- [ ] Orders panel: list works, links to full history
- [ ] Addresses: list, add, edit, default, remove — all work mobile
- [ ] Wishlist panel: count, link to full page
- [ ] Profile: name/phone/email save works, email change flow
- [ ] Password: change works, signs out
- [ ] Sign out: works, clears caches
- [ ] Full wishlist: grid, move to cart, remove, empty state
- [ ] Order history: paginated, compact mobile cards
- [ ] Order detail: all info readable mobile
- [ ] Tracking: timeline works mobile
- [ ] Session persists refresh
- [ ] Cart merges on sign in
- [ ] No horizontal overflow any viewport
- [ ] Desktop preserved
- [ ] Security not weakened

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Header/Nav (Plan 02-02) and Footer (Plan 02-03)
- Uses AV.auth, AV.account, AV.addresses, AV.orders, AV.wishlist, AV.bag
- Uses C.customer utilities