# PLAN.md — Plan 03-01: Gateway JS Mobile Animation Cleanup

## Plan Identity
- **Plan Number**: 03-01
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 3 (JavaScript Animation Removal)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Remove JavaScript-driven animations on mobile (≤560px) for the gateway page. The animated landing page (`Astrovetro-landing-page-animation.html`) has mouse tracking animations that should be disabled on mobile.

## Tasks

### Task 1: Analyze Gateway Page JavaScript
- [ ] Review `Astrovetro-landing-page-animation.html` script (lines 201-227)
- [ ] Identify mouse tracking animation logic
- [ ] Identify click handling
- [ ] Check for requestAnimationFrame usage
- [ ] Check for setTimeout/setInterval animation delays

### Task 2: Add Mobile Guard to Gateway JS
- [ ] Add mobile detection at start of script
- [ ] Skip animation initialization on mobile (≤560px)
- [ ] Ensure click navigation still works on mobile
- [ ] Ensure panels are clickable links on mobile

### Task 3: Implementation Details

#### Current Gateway JS (from Astrovetro-landing-page-animation.html):
```javascript
const stage = document.getElementById('stage');

stage.addEventListener('mousemove', (event) => {
  const x = event.clientX / window.innerWidth;
  if (x < 0.5) {
    stage.classList.add('crystal-active');
    stage.classList.remove('ritual-active');
  } else {
    stage.classList.add('ritual-active');
    stage.classList.remove('crystal-active');
  }
});

stage.addEventListener('mouseleave', () => {
  stage.classList.remove('crystal-active', 'ritual-active');
});

stage.addEventListener('click', (event) => {
  if (event.clientX < window.innerWidth / 2) {
    window.location.href = 'astrovetro_final_website_combined_name.html#shop';
  } else {
    window.location.href = 'astrovetro_final_website_combined_name.html#rituals';
  }
});
```

#### Mobile Guard Implementation:
```javascript
const stage = document.getElementById('stage');
if (!stage) return;

// Mobile guard: disable animations on ≤560px
const isMobile = window.matchMedia('(max-width: 560px)').matches;

if (!isMobile) {
  // Desktop/Tablet: enable mouse tracking animations
  stage.addEventListener('mousemove', (event) => {
    const x = event.clientX / window.innerWidth;
    if (x < 0.5) {
      stage.classList.add('crystal-active');
      stage.classList.remove('ritual-active');
    } else {
      stage.classList.add('ritual-active');
      stage.classList.remove('crystal-active');
    }
  });

  stage.addEventListener('mouseleave', () => {
    stage.classList.remove('crystal-active', 'ritual-active');
  });
}

// Click navigation works on all devices
stage.addEventListener('click', (event) => {
  if (event.clientX < window.innerWidth / 2) {
    window.location.href = '/shop.html';
  } else {
    window.location.href = '/readings.html';
  }
});

// Keyboard support for accessibility
stage.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    stage.click();
  }
});
```

### Task 4: Verify Gateway Page Integration
- [ ] Check if `astrovetro_landing.html` uses the animated gateway or the doors gateway
- [ ] `astrovetro_landing.html` uses the doors gateway (loads `/assets/doors.css`)
- [ ] `Astrovetro-landing-page-animation.html` is a standalone animated version
- [ ] Determine which is the actual production landing page

### Task 5: Update Correct File
- [ ] Based on analysis, update the correct HTML file
- [ ] `astrovetro_landing.html` is the main landing page (loads doors.css)
- [ ] `Astrovetro-landing-page-animation.html` appears to be a prototype
- [ ] The gateway.css is loaded by the animated version

## Files to Modify
- `Astrovetro-landing-page-animation.html` — Add mobile guard to inline script
- OR `astrovetro_landing.html` — If it uses animated gateway

## Files to Read
- `Astrovetro-landing-page-animation.html` — Complete (already read)
- `astrovetro_landing.html` — Complete (already read)
- `public/assets/gateway.css` — Complete (already read)

## Success Criteria
- [ ] No mouse tracking animations on mobile (≤560px)
- [ ] No requestAnimationFrame loops on mobile
- [ ] No setTimeout/setInterval animation delays on mobile
- [ ] Click/tap navigation works on mobile
- [ ] Keyboard navigation works on mobile
- [ ] Desktop mouse tracking animations preserved
- [ ] No console errors introduced

## Dependencies
- Requires ANIMATION_AUDIT_REPORT.md from Plan 01-01
- Requires gateway CSS mobile removal (Plan 02-01) to be complete