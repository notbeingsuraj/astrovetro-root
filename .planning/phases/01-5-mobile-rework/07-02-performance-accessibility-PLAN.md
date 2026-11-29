# PLAN.md — Plan 07-02: Performance & Accessibility

## Plan Identity
- **Plan Number**: 07-02
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 7 (Testing, Performance & Final Report)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Review and optimize: image loading and responsive image sizes, lazy loading below the fold, layout shifts, unnecessary JavaScript execution, large bundles, repeated network requests, semantic HTML, accessible names, keyboard navigation, focus visibility, color contrast, reduced-motion behavior. Do not introduce new dependencies without justification. Do not optimize by removing essential functionality.

## Tasks

### Task 1: Image Loading & Responsive Images
- [ ] All product images: serve WebP (`-large.webp`, `-thumb.webp`)
- [ ] Original PNG preserved for quality reference
- [ ] `loading="lazy"` on all images below the fold
- [ ] `fetchpriority="high"` on hero/LPC images
- [ ] `decoding="async"` on all images
- [ ] Aspect ratio preserved: `aspect-ratio` CSS or explicit width/height
- [ ] Responsive images: `srcset` with multiple sizes if needed
- [ ] Fallback art for missing images (gradient placeholders)
- [ ] Image compression: WebP quality ~80%, appropriate dimensions

### Task 2: Lazy Loading
- [ ] Product grid images: lazy (below fold)
- [ ] Journal/ritual images: lazy
- [ ] Hero images: eager (above fold)
- [ ] Logo images: eager
- [ ] IntersectionObserver for custom lazy loading if needed
- [ ] Skeleton placeholders during load

### Task 3: Layout Shifts (CLS)
- [ ] All images have explicit width/height or aspect-ratio
- [ ] Font loading: `font-display: swap` for Google Fonts
- [ ] Preconnect to fonts.googleapis.com, fonts.gstatic.com
- [ ] No late-injected content above fold
- [ ] Skeleton loaders match final content dimensions
- [ ] Ads/third-party: reserved space (N/A but verify)
- [ ] Measure CLS with Playwright/web-vitals

### Task 4: JavaScript Execution
- [ ] No unnecessary work on main thread
- [ ] Event delegation used (not per-element listeners)
- [ ] `AV.boot()` defers non-critical work
- [ ] Hydration runs after paint (not awaited)
- [ ] No heavy computation on scroll/resize
- [ ] Debounced resize/scroll handlers
- [ ] Code splitting: only load what's needed per page

### Task 5: Bundle Size
- [ ] No build step (vanilla ES modules) — already minimal
- [ ] CSS: app.css + styles.css — review for unused rules
- [ ] JS: api.js, store.js, customer.js — review for dead code
- [ ] No external dependencies except Google Fonts
- [ ] Consider modulepreload for critical modules

### Task 6: Network Requests
- [ ] Deduplicate API calls (cart, wishlist, user fetched once via AV.on)
- [ ] Cache headers on static assets
- [ ] Service worker for offline (optional, future)
- [ ] No duplicate requests (loadToken pattern in shop)
- [ ] Failed requests: exponential backoff retry

### Task 7: Semantic HTML
- [ ] Landmarks: `<header>`, `<main>`, `<footer>`, `<nav>`, `<aside>`
- [ ] Headings: h1 → h2 → h3 hierarchy, no skips
- [ ] Lists: `<ul>`/`<ol>` for grouped links
- [ ] Forms: `<label for>` + `<input id>`, `<fieldset>`/`<legend>` for groups
- [ ] Buttons: `<button>` not `<div onclick>`
- [ ] Links: `<a href>` for navigation
- [ ] Tables: `<thead>`, `<tbody>`, `<th scope="col/row">`
- [ ] Articles: `<article>` for product cards, journal cards

### Task 8: Accessible Names
- [ ] All buttons: visible text or `aria-label`
- [ ] All inputs: `<label for>` or `aria-label`/`aria-labelledby`
- [ ] Icon buttons: `aria-label` on button, `aria-hidden="true"` on SVG
- [ ] Links: descriptive text, not "click here"
- [ ] ARIA live regions: toasts, form errors, cart updates
- [ ] `aria-expanded`/`aria-controls` on disclosure widgets

### Task 9: Keyboard Navigation
- [ ] Tab order logical (DOM order)
- [ ] Skip link: first focusable element, jumps to `<main>`
- [ ] Focus trap in modals/drawers
- [ ] Escape closes modals/drawers
- [ ] Arrow keys in tablists, menus, chip groups
- [ ] Roving tabindex in tablists
- [ ] No keyboard traps

### Task 10: Focus Visibility
- [ ] `:focus-visible` styles on all interactive elements
- [ ] Outline: 2px solid `--clay`, offset 3px
- [ ] Never `outline: none` without `:focus-visible` replacement
- [ ] Focus indicator contrast ≥ 3:1

### Task 11: Color Contrast
- [ ] Text: ≥ 4.5:1 (WCAG AA)
- [ ] Large text (≥18pt/14pt bold): ≥ 3:1
- [ ] UI components (borders, focus rings): ≥ 3:1
- [ ] Design tokens already define compliant colors — verify usage
- [ ] Test with axe-core / manual inspection

### Task 12: Reduced Motion
- [ ] `@media (prefers-reduced-motion: reduce)` disables:
  - [ ] Toast drop-in animation
  - [ ] Skeleton shimmer
  - [ ] JS-load/reveal fade
  - [ ] Hover lifts (transform)
  - [ ] Filter drawer slide (already done)
  - [ ] Mobile nav slide (already done)
  - [ ] Scroll-behavior: smooth → auto
- [ ] Animation duration: 0s (not 0.01ms)
- [ ] Test with OS reduced motion setting

### Task 13: Performance Metrics Collection
- [ ] LCP: Largest Contentful Paint (hero image/text)
- [ ] FID/INP: First Input Delay / Interaction to Next Paint
- [ ] CLS: Cumulative Layout Shift
- [ ] TTFB: Time to First Byte
- [ ] Collect via Playwright + web-vitals or Lighthouse CI

## Files to Modify
- `public/assets/app.css` — Image styles, focus styles, reduced motion, semantic tweaks
- `public/styles.css` — Base semantic HTML, focus, reduced motion
- HTML pages — Add missing semantic elements, labels, ARIA

## Files to Read
- All HTML pages
- `public/assets/app.css`, `public/styles.css`
- `public/assets/store.js` (AV.boot, hydration, lazy loading)
- `public/assets/api.js` (request deduplication)
- `.planning/phases/01-5-mobile-rework/TEST_RESULTS.md`

## Success Criteria
- [ ] All images WebP, lazy where appropriate, dimensions set
- [ ] CLS < 0.1 (good)
- [ ] LCP < 2.5s (good)
- [ ] INP < 200ms (good)
- [ ] Zero unused CSS/JS
- [ ] Semantic HTML throughout
- [ ] All interactive elements have accessible names
- [ ] Full keyboard navigation works
- [ ] Focus visible everywhere
- [ ] Contrast AA compliant
- [ ] Reduced motion fully respected
- [ ] No new dependencies added
- [ ] No essential functionality removed

## Dependencies
- Requires Testing Strategy (Plan 07-01) for metrics collection
- Requires all prior implementations complete