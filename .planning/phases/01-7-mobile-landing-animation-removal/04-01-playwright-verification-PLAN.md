# PLAN.md — Plan 04-01: Playwright Mobile Verification

## Plan Identity
- **Plan Number**: 04-01
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 4 (Verification & Testing)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Use Playwright to verify mobile landing page has zero animations at all required viewport widths, and desktop animations are preserved.

## Tasks

### Task 1: Setup Playwright Test Suite
- [ ] Install Playwright if not present: `npm install -D @playwright/test`
- [ ] Create `playwright.config.ts` with:
  - Test project for each viewport: 320, 360, 375, 390, 414, 430, 540, 560, 768, 1024, 1280, 1440
  - Base URL: `http://localhost:5173` (dev server)
  - Screenshot on failure
  - Trace on failure
  - Video on failure

### Task 2: Create Mobile Animation Tests
- [ ] Create `tests/landing-mobile-animation.test.ts`
- [ ] Test each mobile viewport (320, 360, 375, 390, 414, 430, 540, 560):
  - [ ] No active CSS animations (`getComputedStyle(element).animationName === 'none'`)
  - [ ] No active CSS transitions (`getComputedStyle(element).transitionDuration === '0s'`)
  - [ ] No scroll-triggered animation behavior
  - [ ] No parallax movement
  - [ ] No carousel autoplay
  - [ ] No delayed text or image reveals
  - [ ] All landing-page content immediately visible
  - [ ] No JavaScript animation loops running
  - [ ] Interactive elements functional
  - [ ] No horizontal overflow
  - [ ] No console errors
  - [ ] No failed network requests

### Task 3: Create Desktop Regression Tests
- [ ] Test each desktop viewport (768, 1024, 1280, 1440):
  - [ ] Gateway page animations work (clip-path transitions, background transforms, content transitions, wordmark fade)
  - [ ] Doors animation works (on first visit, ≥700px)
  - [ ] Hover/tap interactions work
  - [ ] No horizontal overflow
  - [ ] No console errors

### Task 4: Test Specific Landing Pages
- [ ] `astrovetro_landing.html` (main landing page with doors)
- [ ] `Astrovetro-landing-page-animation.html` (animated gateway)
- [ ] Verify both have no mobile animations

### Task 5: Accessibility Tests
- [ ] Test `prefers-reduced-motion: reduce` on mobile and desktop
- [ ] Verify animations disabled when reduced motion enabled
- [ ] Verify content still accessible

### Task 6: Run Tests and Document Results
- [ ] Run Playwright tests
- [ ] Capture screenshots at each viewport
- [ ] Document any failures
- [ ] Create `PLAYWRIGHT_RESULTS.md`

## Test Implementation Details

### Animation Detection Helper
```javascript
async function checkNoAnimations(page, selector) {
  const element = await page.$(selector);
  if (!element) return { hasAnimations: false, details: 'Element not found' };
  
  const styles = await element.evaluate(el => {
    const computed = window.getComputedStyle(el);
    return {
      animationName: computed.animationName,
      animationDuration: computed.animationDuration,
      transitionDuration: computed.transitionDuration,
      transitionProperty: computed.transitionProperty,
    };
  });
  
  const hasAnimations = styles.animationName !== 'none' || 
                        styles.transitionDuration !== '0s' ||
                        styles.transitionProperty !== 'none';
  
  return { hasAnimations, details: styles };
}
```

### Viewport Test Matrix
| Viewport | Page | Expected Animations |
|----------|------|---------------------|
| 320px | Gateway | None |
| 320px | Doors | None (hidden) |
| 360px | Gateway | None |
| 320px | Doors | None (hidden) |
| 375px | Gateway | None |
| 375px | Doors | None (hidden) |
| 390px | Gateway | None |
| 390px | Doors | None (hidden) |
| 414px | Gateway | None |
| 414px | Doors | None (hidden) |
| 430px | Gateway | None |
| 430px | Doors | None (hidden) |
| 540px | Gateway | None |
| 540px | Doors | None (hidden) |
| 560px | Gateway | None |
| 560px | Doors | None (hidden) |
| 768px | Gateway | Full animations |
| 768px | Doors | Full animations (if first visit) |
| 1024px | Gateway | Full animations |
| 1024px | Doors | Full animations (if first visit) |
| 1280px | Gateway | Full animations |
| 1280px | Doors | Full animations (if first visit) |
| 1440px | Gateway | Full animations |
| 1440px | Doors | Full animations (if first visit) |

## Files to Create
- `playwright.config.ts`
- `tests/landing-mobile-animation.test.ts`
- `tests/landing-desktop-regression.test.ts`

## Files to Read
- `astrovetro_landing.html`
- `Astrovetro-landing-page-animation.html`
- `public/assets/gateway.css`
- `public/assets/app.css`

## Success Criteria
- [ ] All 8 mobile viewports pass (zero animations)
- [ ] All 4 desktop viewports pass (animations preserved)
- [ ] Both landing pages tested
- [ ] `prefers-reduced-motion` tested
- [ ] No horizontal overflow at any viewport
- [ ] No console errors
- [ ] Results documented in `PLAYWRIGHT_RESULTS.md`

## Dependencies
- Requires all Wave 2-3 implementations complete
- Requires dev server running on port 5173