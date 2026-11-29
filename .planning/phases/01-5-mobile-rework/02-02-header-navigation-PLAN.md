# PLAN.md — Plan 02-02: Header & Navigation Rework

## Plan Identity
- **Plan Number**: 02-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 2 (Design System & Core Components)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Review and improve the entire navigation experience. Fix branding (ASTROVETRO text on homepage, white graphical logo elsewhere), implement compact reliable mobile navigation, ensure all destinations accessible, remove sliding animations on mobile, preserve desktop animations, respect prefers-reduced-motion.

## Tasks

### Task 1: Branding Fixes
- [ ] Homepage top-left header displays text `ASTROVETRO` (not graphical logo)
- [ ] All other pages use white graphical logo variant (`wordmarkWhite`)
- [ ] Preserve existing brand assets (wordmark, symbol, white variants via CSS filter)
- [ ] Ensure consistent logo sizing and alignment across all pages
- [ ] Verify `BRAND.textWordmark()` used on homepage, `BRAND.logo('wordmarkWhite', 'desktop')` elsewhere

### Task 2: Mobile Navigation
- [ ] Compact, reliable navigation experience (hamburger menu → full-screen panel)
- [ ] All destinations accessible (Home, Rituals, Shop, Journal, About, Contact, Account, Wishlist, Cart)
- [ ] Account, wishlist, cart access discoverable in mobile menu
- [ ] Menu opens/closes reliably (no race conditions, no double-tap issues)
- [ ] Background scroll lock when menu open (`document.body.style.overflow = 'hidden'`)
- [ ] Escape key closes menu and returns focus to menu button
- [ ] Focus management (trap focus in menu, restore on close)
- [ ] Keyboard accessibility (Tab navigation, Enter/Space activation)
- [ ] Close menu after navigation (clicking link closes panel)
- [ ] Prevent overlays from blocking unrelated page controls (z-index management)

### Task 3: Animation Requirements
- [ ] Remove sliding animations from mobile navigation (≤768px)
- [ ] Use immediate display changes (`display: flex` / `display: none`) or restrained opacity transitions
- [ ] Preserve desktop animations (>768px)
- [ ] Respect `prefers-reduced-motion` (disable all animations)
- [ ] Ensure failed animations never leave content invisible (fallback to visible state)

### Task 4: Header Actions (Desktop)
- [ ] Search, Wishlist, Cart, Account icons aligned consistently
- [ ] Icon system: inline SVG, same stroke weight, same 24px grid
- [ ] Cart/wishlist badges positioned correctly (inside icon circle)
- [ ] Header auth links: "My account" / "Sign in" + "Create account" button
- [ ] Mobile auth links in nav panel: "My account" or "Sign in" / "Create account"

### Task 5: Implementation
- [ ] Update `public/assets/store.js` — `headerHTML()`, `footerHTML()`, `mount()`, nav toggle logic
- [ ] Update `public/assets/app.css` — header styles, mobile nav panel, animation overrides
- [ ] Update `public/styles.css` — base header styles, responsive breakpoints

## Files to Modify
- `public/assets/store.js` — Header/footer rendering, mobile nav logic
- `public/assets/app.css` — Header/component styles, mobile animations
- `public/styles.css` — Base header styles

## Files to Read
- `public/assets/store.js` (current headerHTML, footerHTML, mount)
- `public/assets/app.css` (current header/nav styles)
- `public/styles.css` (current header styles)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Homepage shows "ASTROVETRO" text wordmark
- [ ] Other pages show white graphical logo
- [ ] Mobile nav opens/closes reliably at all viewports ≤768px
- [ ] No sliding animation on mobile nav (instant display)
- [ ] Desktop nav animations preserved
- [ ] `prefers-reduced-motion` disables all header animations
- [ ] Background scroll lock works
- [ ] Escape key closes menu, focus returns to menu button
- [ ] Clicking nav link closes menu
- [ ] All nav destinations accessible on mobile
- [ ] Cart/wishlist/account badges work on mobile
- [ ] No horizontal overflow from header at any viewport
- [ ] Desktop header unchanged visually

## Dependencies
- Requires Mobile Design System (Plan 02-01) tokens
- Must complete before Wave 3 page implementations