# PLAN.md — Plan 02-02: Doors Animation Mobile Disable

## Plan Identity
- **Plan Number**: 02-02
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 2 (CSS Animation Removal)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Disable the doors animation on mobile (≤560px) for the main landing page (`astrovetro_landing.html`). The doors animation currently runs on desktop/tablet (≥700px) and should be completely disabled on mobile.

## Tasks

### Task 1: Analyze Doors Animation CSS
- [ ] Find doors-related styles in `public/assets/app.css`
- [ ] Identify all animation/transition properties on `.doors`, `.door`, `.door-bg`, `.door-veil`, `.door-body`, `.door-num`, `.door-name`, `.door-copy`, `.door-go`, `.door-arrow`
- [ ] Check for keyframe animations
- [ ] Check for transition properties

### Task 2: Add Mobile Animation Disable for Doors
- [ ] Add `@media (max-width: 560px)` block in `public/assets/app.css` (or create new section)
- [ ] Disable all transitions/animations on doors elements
- [ ] Ensure doors display correctly on mobile (either hidden or shown as simple links)

### Task 3: Handle Doors Display Logic
- [ ] The doors are currently shown only on desktop/tablet (≥700px) via head script
- [ ] On mobile (<700px), doors should not appear at all (current behavior)
- [ ] Verify mobile doesn't show doors at all
- [ ] If doors do show on mobile, ensure no animations

### Task 4: Mobile Media Query Consistency
- [ ] Use 560px breakpoint to match app.css mobile breakpoint
- [ ] Note: Current head script uses 700px for doors display
- [ ] On mobile (≤560px), doors should not display (existing behavior)
- [ ] Ensure no animation artifacts if doors somehow render

## Implementation Details

### Current Doors Logic (from astrovetro_landing.html head script)
```javascript
var wide = window.matchMedia('(min-width:700px)').matches;
if (!seen && wide) el.setAttribute('data-intro', 'show');
```
- Doors only show on ≥700px AND first visit
- On mobile (<700px), doors don't show at all

### CSS to Add in app.css
```css
/* ── Mobile (≤560px): Disable doors animations ─────────────────────────── */
@media (max-width: 560px) {
  .doors,
  .doors-track,
  .door,
  .door-bg,
  .door-veil,
  .door-body,
  .door-num,
  .door-name,
  .door-copy,
  .door-go,
  .door-arrow {
    transition: none !important;
    animation: none !important;
  }
  
  /* Ensure doors don't animate if they somehow render */
  .doors[data-intro="show"] .door {
    transition: none !important;
  }
}
```

### Note
The doors are already hidden on mobile (<700px) by the head script logic. This plan ensures that if doors ever render on mobile (e.g., during testing, or if logic changes), they have no animations.

## Files to Modify
- `public/assets/app.css` — Add mobile doors animation disable media query

## Files to Read
- `public/assets/app.css` — Search for doors styles
- `astrovetro_landing.html` — Head script and doors HTML

## Success Criteria
- [ ] No CSS transitions on doors elements at ≤560px
- [ ] No CSS animations on doors elements at ≤560px
- [ ] Doors remain hidden on mobile (existing behavior)
- [ ] Desktop (≥768px) doors animation preserved
- [ ] No horizontal overflow introduced
- [ ] `prefers-reduced-motion` still works

## Dependencies
- Requires ANIMATION_AUDIT_REPORT.md from Plan 01-01