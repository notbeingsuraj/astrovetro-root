# PLAN.md — Plan 02-01: Mobile Design System

## Plan Identity
- **Plan Number**: 02-01
- **Phase**: 1.5 — Complete Mobile-First Rework & Full Application Regression Audit
- **Wave**: 2 (Design System & Core Components)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Establish consistent mobile design rules rather than adding isolated CSS overrides. Create a centralized design system for typography, spacing, layout, controls, and responsive consistency that all mobile fixes will follow.

## Tasks

### Task 1: Typography System
- [ ] Define consistent heading scales using clamp() for fluid typography
- [ ] Set readable body text minimum (16px / 1rem base)
- [ ] Prevent oversized hero headings on mobile (max 48px on 320px)
- [ ] Prevent awkward line breaks with `overflow-wrap: break-word` and `hyphens: auto`
- [ ] Set appropriate line heights (1.7 for body, 1.1 for headings)
- [ ] Preserve Astrovetro's premium typography (Cormorant Garamond for display, DM Sans for body)
- [ ] Ensure `--text-display`, `--text-h1`, `--text-h2`, `--text-h3`, `--text-body` tokens work at all breakpoints

### Task 2: Spacing System
- [ ] Establish consistent horizontal page padding (`--page-pad` via `clamp(20px, 4vw, 56px)`)
- [ ] Define predictable vertical section spacing using 8px base scale (--space-xs through --space-3xl)
- [ ] Remove excessive blank areas (reduce `--space-3xl` on mobile)
- [ ] Prevent cramped content (minimum 16px between cards/controls)
- [ ] Maintain consistent spacing between cards, controls, and sections
- [ ] Use `--gutter` for fluid container padding that matches header/footer

### Task 3: Layout System
- [ ] Use responsive grid/flex layouts with `minmax()` and `auto-fit`
- [ ] Remove unnecessary fixed widths (replace with `max-width` + `width: 100%`)
- [ ] Prevent horizontal scrolling globally (`overflow-x: clip` on html/body)
- [ ] Ensure images preserve aspect ratios (`aspect-ratio` or `height: auto`)
- [ ] Use appropriate mobile content widths (single column < 600px, two-column 600-900px)
- [ ] Prevent fixed headers/sticky elements from covering content (account for `--header-h`)

### Task 4: Controls System
- [ ] Minimum 44px touch targets for all interactive elements
- [ ] Visible interaction feedback (hover, focus, active, disabled states)
- [ ] Clear labels for all form controls
- [ ] Distinguishable states: disabled, loading, success, error
- [ ] Sufficient contrast (WCAG AA: 4.5:1 text, 3:1 UI components)
- [ ] Consistent button heights (`--control-h: 48px` desktop, 44px mobile)
- [ ] Consistent input heights matching buttons

### Task 5: Responsive Breakpoint Strategy
- [ ] Centralized breakpoint tokens in `:root`
- [ ] Test and optimize at: 320, 360, 375, 390, 430, 540, 768, 1024, 1440
- [ ] Do not assume one mobile breakpoint works for every component
- [ ] Use container queries where appropriate for component-level responsiveness
- [ ] Document breakpoint usage per component

### Task 6: Implementation
- [ ] Update `public/assets/app.css` with design tokens
- [ ] Update `public/styles.css` with base responsive rules
- [ ] Ensure tokens cascade correctly (app.css loads last, wins)
- [ ] Test token values at each breakpoint with browser dev tools

## Files to Modify
- `public/assets/app.css` — Primary design tokens and component styles
- `public/styles.css` — Base layout and fallback styles

## Files to Read
- `public/assets/app.css` (current tokens)
- `public/styles.css` (current responsive rules)
- `.planning/phases/01-5-mobile-rework/DEFECT_INVENTORY.md` (from audit)
- `.planning/phases/01-5-mobile-rework/BASELINE.md`

## Success Criteria
- [ ] All design tokens defined and documented
- [ ] Typography scales work at all 9 breakpoints
- [ ] Spacing system consistent across all components
- [ ] Layout system prevents horizontal overflow
- [ ] Controls meet 44px minimum touch target
- [ ] Contrast ratios pass WCAG AA
- [ ] No isolated CSS overrides — all changes via tokens
- [ ] Desktop layout preserved (visual regression test at 1440px)

## Dependencies
- Requires DEFECT_INVENTORY.md from Plan 01-02
- Must complete before Wave 3 page implementations