# PLAN.md — Plan 01-01: Landing Page Animation Audit

## Plan Identity
- **Plan Number**: 01-01
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 1 (Inspection & Analysis)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Identify all animation sources on landing pages (CSS, JS, third-party) before making changes. Document every animation source.

## Tasks

### Task 1: Gateway Page CSS Animation Audit (`public/assets/gateway.css`)
- [ ] Panel clip-path transitions (`.panel` — line 76)
- [ ] Panel background transform/filter transitions (`.panel::before` — line 84)
- [ ] Center wordmark opacity/transform transitions (`.center-mark` — line 128)
- [ ] Content opacity/transform transitions (`.content` — line 170)
- [ ] Active state clip-path changes (lines 102-105)
- [ ] Active state background transform/filter (lines 108-112)
- [ ] Active state content opacity/transform (lines 198-213)
- [ ] Center wordmark active state transitions (lines 151-155)
- [ ] Reduced motion media query (lines 253-260) — verify it works on mobile
- [ ] Mobile media query (max-width: 700px) — check if animations already disabled

### Task 2: Doors Page CSS Animation Audit (`public/assets/app.css` and inline)
- [ ] Doors container animation (`.doors` in app.css)
- [ ] Door panel animations (`.door` in app.css)
- [ ] Door background/veil animations
- [ ] Door content reveal animations
- [ ] Any transition/animation properties on doors elements

### Task 3: HTML/JavaScript Animation Audit
- [ ] `astrovetro_landing.html` head script — door display logic
- [ ] `astrovetro_landing.html` body script — door click handling
- [ ] `Astrovetro-landing-page-animation.html` — mouse tracking animations
- [ ] Check for IntersectionObserver usage
- [ ] Check for requestAnimationFrame usage
- [ ] Check for setTimeout/setInterval animation delays
- [ ] Check for GSAP, AOS, Framer Motion, or other animation libraries

### Task 4: Landing Page Variants Inventory
- [ ] `astrovetro_landing.html` — Main gateway with doors animation
- [ ] `Astrovetro-landing-page-animation.html` — Animated split-screen (ported to gateway.css)
- [ ] `public/index.html` — Check if it's a landing page variant
- [ ] Any other landing page variants

### Task 5: Document Findings
- [ ] Create `ANIMATION_AUDIT_REPORT.md` with:
  - Complete inventory of all animation sources
  - CSS animations/transitions with selectors and durations
  - JavaScript animation triggers
  - Mobile-specific issues identified
  - Recommendations for removal

## Files to Read
- `public/assets/gateway.css` — Complete
- `public/assets/app.css` — Doors and landing sections
- `astrovetro_landing.html` — Complete
- `Astrovetro-landing-page-animation.html` — Complete
- `public/index.html` — Check if landing page

## Files to Create
- `.planning/phases/01-7-mobile-landing-animation-removal/ANIMATION_AUDIT_REPORT.md`

## Success Criteria
- [ ] All CSS animations/transitions documented
- [ ] All JavaScript animations documented
- [ ] Mobile-specific animation issues identified
- [ ] Clear recommendations for removal
- [ ] Report created

## Dependencies
- None (first plan in phase)