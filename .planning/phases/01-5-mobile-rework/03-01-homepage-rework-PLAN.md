# PLAN.md — Plan 03-01: Homepage Rework

## Plan Identity
- **Plan Number**: 03-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 3 (Core Pages)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Audit every homepage section independently and improve: hero composition, heading sizes, primary/secondary actions, background images, category sections, product collections, brand storytelling, editorial content, promotional sections, newsletter/contact sections, footer transition. Prioritize content hierarchy, avoid excessive whitespace, ensure important products/shopping actions appear naturally, keep image crops consistent, avoid oversized sections forcing unnecessary scrolling, ensure every CTA works, preserve desktop layout and visual identity.

## Tasks

### Task 1: Hero Section (`#intro`)
- [ ] Heading "Come back to yourself" — appropriate size on mobile (clamp 32-48px)
- [ ] Sub-headline readable, not clipped
- [ ] CTA visibility and touch target size
- [ ] Background image (if any) properly sized, not causing overflow
- [ ] Vertical spacing balanced (not excessive)
- [ ] Text contrast on gradient background

### Task 2: Intentions Section (`#intentions` — "Pick what you need")
- [ ] Three cards: Crystals, Bracelets, Rituals
- [ ] Card images: 470px height on desktop, appropriate on mobile (not 470px on 320px!)
- [ ] Card text readable, not overflowing
- [ ] Card touch targets work (entire card is link)
- [ ] Grid: 3-col desktop, 2-col tablet, 1-col mobile
- [ ] Hover/touch feedback on cards

### Task 3: Products Section (`#products` — "What we have in stock")
- [ ] Section heading size appropriate
- [ ] Product grid: 4-col desktop, 2-col tablet, 1-col mobile
- [ ] Product cards use shared `AV.productCard()` renderer
- [ ] "View the full collection" CTA works
- [ ] Skeleton loaders while fetching
- [ ] Empty state handling

### Task 4: Rituals Section (`#rituals` — "A moment to look inward")
- [ ] Copy column: heading, body, CTA button
- [ ] Image column: background image, appropriate height
- [ ] Mobile: stacks correctly (image above copy or vice versa)
- [ ] "Enter rituals" CTA works, navigates to `/rituals`
- [ ] Text readable on gradient background

### Task 5: Newsletter/Contact (if present)
- [ ] Newsletter signup form usable on mobile
- [ ] Input fields sized correctly
- [ ] Submit button touch target
- [ ] Success/error states visible

### Task 6: Footer Transition
- [ ] Smooth visual transition from last section to footer
- [ ] No excessive whitespace gap
- [ ] Footer renders correctly (handled by Plan 02-03)

### Task 7: Cross-Viewport Testing
- [ ] Test at 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] No horizontal overflow at any viewport
- [ ] Desktop layout preserved (visual regression at 1440px)
- [ ] Content hierarchy clear at all sizes

## Files to Modify
- `public/home.html` — Section structure, content
- `public/assets/app.css` — Homepage-specific component styles
- `public/styles.css` — Base section styles (if needed)

## Files to Read
- `public/home.html` (current structure)
- `public/assets/store.js` (productCard renderer)
- `public/assets/app.css` (current homepage styles)
- `public/styles.css` (section styles)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md` (homepage defects)
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Hero heading readable at 320px (no clipping, appropriate size)
- [ ] Intentions cards: images not 470px tall on mobile, text readable, touch works
- [ ] Products grid: responsive columns, cards not too small/dense
- [ ] Rituals section: stacks correctly, CTA works
- [ ] All CTAs functional
- [ ] No horizontal overflow
- [ ] Desktop (1440px) visually identical to baseline
- [ ] Vertical spacing consistent using design tokens
- [ ] Skeleton loaders work
- [ ] Empty states handled gracefully

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Header/Nav (Plan 02-02) and Footer (Plan 02-03)
- Uses shared `AV.productCard()` from store.js