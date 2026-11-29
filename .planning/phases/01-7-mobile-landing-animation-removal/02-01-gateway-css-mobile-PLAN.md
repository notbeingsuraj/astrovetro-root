# PLAN.md — Plan 02-01: Gateway CSS Mobile Animation Removal

## Plan Identity
- **Plan Number**: 02-01
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 2 (CSS Animation Removal)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Remove all CSS animations and transitions on mobile (≤560px) for the gateway page (`public/assets/gateway.css`) while preserving desktop animations.

## Tasks

### Task 1: Add Mobile Animation Disable Media Query
- [ ] Add `@media (max-width: 560px)` block at end of gateway.css
- [ ] Disable all panel transitions: `.panel`, `.panel::before`
- [ ] Disable center wordmark transitions: `.center-mark`
- [ ] Disable content transitions: `.content`
- [ ] Disable active state transitions (they inherit from base)
- [ ] Ensure clip-path changes still work (instant, no transition)
- [ ] Ensure background transform/filter still work (instant)

### Task 2: Verify Reduced Motion Still Works
- [ ] Ensure `prefers-reduced-motion: reduce` still works on all viewports
- [ ] The existing reduced motion block (lines 253-260) should remain
- [ ] Mobile block should not interfere with reduced motion

### Task 3: Test Mobile Media Query Boundaries
- [ ] Verify 560px is correct breakpoint (matches app.css mobile breakpoint)
- [ ] Test at 560px exactly
- [ ] Ensure no animations at 560px and below

### Task 4: Preserve Desktop Animations
- [ ] Verify animations work at 768px+
- [ ] Check 768px, 1024px, 1280px, 1440px
- [ ] Ensure no regression at 700px (existing mobile breakpoint in gateway.css)

## Implementation Details

### Media Query to Add
```css
/* ── Mobile (≤560px): Disable all animations/transitions ────────────────── */
@media (max-width: 560px) {
  .panel,
  .panel::before,
  .center-mark,
  .content {
    transition: none !important;
    animation: none !important;
  }
  
  /* Ensure clip-path changes are instant */
  .stage.crystal-active .crystal,
  .stage.crystal-active .ritual,
  .stage.ritual-active .crystal,
  .stage.ritual-active .ritual {
    transition: none !important;
  }
  
  /* Ensure background transform/filter are instant */
  .stage.crystal-active .crystal::before,
  .stage.ritual-active .ritual::before {
    transition: none !important;
  }
  
  /* Ensure content opacity/transform are instant */
  .stage.crystal-active .crystal-content,
  .stage.crystal-active .ritual-content,
  .stage.ritual-active .ritual-content,
  .stage.ritual-active .crystal-content {
    transition: none !important;
  }
  
  /* Ensure center wordmark is instant */
  .stage.crystal-active .center-mark,
  .stage.ritual-active .center-mark {
    transition: none !important;
  }
}
```

### Note on Existing Reduced Motion
The existing reduced motion block (lines 253-260) should remain unchanged:
```css
@media (prefers-reduced-motion:reduce) {
  .panel,
  .panel::before,
  .content,
  .center-mark {
    transition:none;
  }
}
```

## Files to Modify
- `public/assets/gateway.css` — Add mobile animation disable media query

## Files to Read
- `public/assets/gateway.css` — Complete (already read)

## Success Criteria
- [ ] All CSS transitions disabled at ≤560px
- [ ] All CSS animations disabled at ≤560px
- [ ] Clip-path state changes still work (instant)
- [ ] Background transform/filter still work (instant)
- [ ] Content opacity/transform still work (instant)
- [ ] Center wordmark fade/scale still work (instant)
- [ ] Desktop (≥768px) animations fully preserved
- [ ] 700px breakpoint animations preserved (existing gateway.css mobile)
- [ ] `prefers-reduced-motion` still works on all viewports
- [ ] No horizontal overflow introduced

## Dependencies
- Requires ANIMATION_AUDIT_REPORT.md from Plan 01-01