# PLAN.md — Plan 02-03: Footer & Information Architecture

## Plan Identity
- **Plan Number**: 02-03
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 2 (Design System & Core Components)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Maintain the professional list-based footer with proper responsive behavior: 4-column desktop, 2-column tablet, 1-column stacked mobile. Ensure all links work, touch targets adequate, no horizontal scrolling, no oversized graphics, no broken/invented destinations.

## Tasks

### Task 1: Footer Structure (Desktop >768px)
- [ ] Four-column grid: Brand (1.2fr), Explore (1fr), Customer Support (1fr), Information (1fr)
- [ ] Clear link grouping with semantic `<ul>` lists
- [ ] Consistent alignment (left-aligned, consistent gaps)
- [ ] Brand column: logo + tagline "Objects, rituals and symbols for coming back to yourself."
- [ ] Explore: Shop All, New Arrivals, Categories, Collections
- [ ] Customer Support: Contact Us, FAQs, Shipping Information, Returns & Refunds, Order Tracking
- [ ] Information: About Us, Privacy Policy, Terms & Conditions, Cancellation Policy
- [ ] Footer bottom: Copyright + "Made slowly, in small batches" (left), "Secure payments" (right)

### Task 2: Footer Structure (Tablet 768px)
- [ ] Two-column grid: Brand+Explore (1fr), Customer Support+Information (1fr)
- [ ] Footer bottom remains row layout
- [ ] Consistent vertical rhythm

### Task 3: Footer Structure (Mobile <640px)
- [ ] One-column stacked: Brand → Explore → Customer Support → Information
- [ ] Footer bottom stacked, centered
- [ ] Adequate touch targets (44px minimum for links)
- [ ] No horizontal scrolling
- [ ] No unnecessary oversized graphics

### Task 4: Link Verification
- [ ] All links navigate to real routes
- [ ] No broken destinations
- [ ] No invented destinations
- [ ] Anchor links (FAQ, Shipping, Returns, Privacy, Terms, Cancellation) work on legal.html

### Task 5: Implementation
- [ ] Update `public/assets/store.js` — `footerHTML()` function
- [ ] Update `public/assets/app.css` — footer grid, responsive breakpoints, link styles
- [ ] Update `public/styles.css` — base footer styles

## Files to Modify
- `public/assets/store.js` — Footer rendering
- `public/assets/app.css` — Footer responsive styles
- `public/styles.css` — Base footer styles

## Files to Read
- `public/assets/store.js` (current footerHTML)
- `public/assets/app.css` (current footer styles)
- `public/styles.css` (current footer styles)
- `public/legal.html` (verify anchor links exist)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Desktop: 4-column grid with correct content
- [ ] Tablet: 2-column grid
- [ ] Mobile: 1-column stacked
- [ ] All 17 footer links work (4 brand + 4 explore + 5 support + 4 info)
- [ ] Footer bottom: copyright left, secure payments right (desktop/tablet), stacked centered (mobile)
- [ ] Touch targets ≥ 44px on mobile
- [ ] No horizontal overflow at any viewport
- [ ] Consistent vertical spacing using design tokens
- [ ] Legal anchor links verified working

## Dependencies
- Requires Mobile Design System (Plan 02-01) tokens
- Must complete before Wave 3 page implementations