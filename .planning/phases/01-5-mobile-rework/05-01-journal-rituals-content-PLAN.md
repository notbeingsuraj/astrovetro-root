# PLAN.md — Plan 05-01: Journal, Rituals & Content Pages

## Plan Identity
- **Plan Number**: 05-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 5 (Specialized Pages)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Audit and fix mobile experience for content pages: Journal listing, Journal article, Ritual pages, About, Contact, FAQ, Policy/Informational pages, Error/Empty states. Ensure readable typography, proper image sizing, working interactions, no horizontal overflow.

## Tasks

### Journal Listing (`public/journal.html`)
- [ ] Grid: 3-col desktop, 2-col tablet, 1-col mobile
- [ ] Journal cards: image (390px desktop, appropriate mobile), category/read time, title
- [ ] Images: aspect ratio preserved, fallback art
- [ ] Titles: not clipped, 2-line clamp
- [ ] Load more/pagination if applicable
- [ ] Empty state handling
- [ ] Mobile: single column, cards not too tall

### Journal Article (`public/article.html`)
- [ ] Article layout: max-width 760px, centered
- [ ] Lead: Cormorant Garamond, 22px, line-height 1.5
- [ ] Prose: 15px, line-height 1.9, color cream
- [ ] Headings: h2 34px, h3 26px, proper spacing
- [ ] Images: full-width, aspect ratio, captions
- [ ] Blockquotes: styled, readable
- [ ] Lists: proper indentation
- [ ] Mobile: comfortable reading width, no horizontal scroll
- [ ] Share/save actions if present

### Rituals Index (`public/rituals.html`)
- [ ] Hero section: heading, description, CTA
- [ ] Ritual list: rows with name, description, price/duration, book button
- [ ] Mobile: rows stack, button full-width
- [ ] Images: proper sizing, not 470px on mobile
- [ ] "What to expect" section: 3-step grid → 1-col mobile
- [ ] "Past voices" testimonials: 3-col → 1-col mobile
- [ ] CTA buttons: touch targets ≥44px

### Ritual Detail (`public/ritual.html`)
- [ ] Hero image + booking form
- [ ] Description readable
- [ ] Booking form: date/time selection, mobile-friendly
- [ ] Price/duration prominent
- [ ] Mobile: form stacks, inputs sized

### About Page (`public/about.html`)
- [ ] Two-column layout (image + copy) → stacks mobile
- [ ] Image: 600px desktop, appropriate mobile height
- [ ] Copy: max-width 520px, readable
- [ ] No excessive whitespace
- [ ] Mobile: image above copy, both full-width

### Contact Page (`public/contact.html`)
- [ ] Two-column (form + info) → stacks mobile
- [ ] Form fields: proper autocomplete, labels, validation
- [ ] Contact info list: clickable phone/email/address
- [ ] Submit button: full-width mobile
- [ ] Success/error states
- [ ] Map/image if present: responsive

### Legal/Policy Pages (`public/legal.html`)
- [ ] Max-width 820px, centered
- [ ] Headings: 40px, proper hierarchy
- [ ] Body: 14px, line-height 1.9
- [ ] Anchor links work (FAQ, Shipping, Returns, Privacy, Terms, Cancellation)
- [ ] Mobile: comfortable reading, no horizontal scroll
- [ ] Table of contents / jump links if long

### Error & Empty States
- [ ] 404 page: centered, search works, CTAs
- [ ] Empty cart: message + shop/wishlist CTAs
- [ ] Empty wishlist: message + shop CTA
- [ ] No search results: message + clear filters
- [ ] No orders: message + shop CTA
- [ ] No addresses: message + add CTA
- [ ] All states: centered, readable, actionable

### Cross-Viewport Testing
- [ ] 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Text readable at all sizes (min 16px body)
- [ ] Images not stretched/squashed
- [ ] Grids responsive
- [ ] No horizontal overflow
- [ ] Desktop preserved

## Files to Modify
- `public/journal.html`, `public/article.html`
- `public/rituals.html`, `public/ritual.html`
- `public/about.html`, `public/contact.html`
- `public/legal.html`
- `public/404.html`
- `public/assets/app.css` — Journal, ritual, prose, legal styles
- `public/styles.css` — Base content styles

## Files to Read
- All HTML pages listed above
- `public/assets/app.css` (journal-list-grid, article, prose, legal, ritual-list, ritual-row, service-grid, contact-form)
- `public/styles.css` (journal, reading, about, contact, legal styles)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md`
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] Journal listing: responsive grid, cards readable, images correct
- [ ] Article: comfortable reading width, typography hierarchy, images responsive
- [ ] Rituals: rows stack mobile, buttons full-width, expect/voices sections responsive
- [ ] Ritual detail: form works mobile, image sized
- [ ] About: stacks mobile, image sized, copy readable
- [ ] Contact: form works, validation, info list clickable
- [ ] Legal: anchors work, reading comfortable, TOC if needed
- [ ] Error/empty states: centered, readable, actionable CTAs
- [ ] No horizontal overflow any viewport
- [ ] Desktop (1440px) visually identical to baseline

## Dependencies
- Requires Mobile Design System (Plan 02-01)
- Requires Header/Nav (Plan 02-02) and Footer (Plan 02-03)