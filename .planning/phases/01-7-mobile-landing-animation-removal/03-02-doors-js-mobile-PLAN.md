# PLAN.md — Plan 03-02: Doors JS Mobile Disable

## Plan Identity
- **Plan Number**: 03-02
- **Phase**: 1.7 — Mobile Landing Page Animation Removal & Regression Verification
- **Wave**: 3 (JavaScript Animation Removal)
- **Status**: 🟡 Planned
- **Autonomous**: true
- **Created**: 2026-11-29

## Objective
Ensure the doors animation JavaScript is completely disabled on mobile (≤560px) for the main landing page (`astrovetro_landing.html`). The doors animation currently only runs on desktop/tablet (≥700px) but we need to ensure no animation artifacts on mobile.

## Tasks

### Task 1: Analyze Current Doors JavaScript
- [ ] Review head script in `astrovetro_landing.html` (lines 30-52)
- [ ] Review body script in `astrovetro_landing.html` (lines 247-275)
- [ ] Verify doors only show on ≥700px
- [ ] Verify doors animation is CSS-based (not JS-driven)

### Task 2: Verify Current Mobile Behavior
- [ ] Head script uses `matchMedia('(min-width:700px)')` — doors only show on ≥700px
- [ ] On mobile (<700px), `data-intro` remains "skip" — doors hidden
- [ ] Body script returns early if doors not shown
- [ ] No animation should run on mobile currently

### Task 3: Add Defensive Mobile Guard
- [ ] Add explicit mobile guard in head script for clarity
- [ ] Add viewport check in body script for defense
- [ ] Ensure no animation classes added on mobile

### Task 4: Implementation Details

#### Current Head Script (lines 30-52):
```javascript
(function () {
  var KEY = 'av_intro_seen';
  var el = document.documentElement;
  var seen = true;
  try {
    seen = !!window.localStorage && localStorage.getItem(KEY) === '1';
  } catch (e) { seen = true; }
  var wide = window.matchMedia('(min-width:700px)').matches;
  if (!seen && wide) el.setAttribute('data-intro', 'show');
})();
```

#### Enhanced with Mobile Guard:
```javascript
(function () {
  var KEY = 'av_intro_seen';
  var el = document.documentElement;
  var seen = true;
  try {
    seen = !!window.localStorage && localStorage.getItem(KEY) === '1';
  } catch (e) { seen = true; }
  
  // Mobile guard: doors only on desktop/tablet (≥700px)
  var wide = window.matchMedia('(min-width:700px)').matches;
  var isMobile = window.matchMedia('(max-width: 560px)').matches;
  
  if (!seen && wide && !isMobile) {
    el.setAttribute('data-intro', 'show');
  } else {
    // Explicitly ensure doors are hidden on mobile
    el.setAttribute('data-intro', 'skip');
  }
})();
```

#### Current Body Script (lines 247-275):
```javascript
(function () {
  var KEY = 'av_intro_seen';
  var doors = document.getElementById('doors');
  if (!doors || document.documentElement.getAttribute('data-intro') !== 'show') return;
  // ... click handling
})();
```

#### Enhanced with Mobile Guard:
```javascript
(function () {
  var KEY = 'av_intro_seen';
  var doors = document.getElementById('doors');
  var isMobile = window.matchMedia('(max-width: 560px)').matches;
  
  // Mobile guard: exit early on mobile
  if (isMobile) {
    document.documentElement.setAttribute('data-intro', 'skip');
    return;
  }
  
  if (!doors || document.documentElement.getAttribute('data-intro') !== 'show') return;
  // ... existing click handling
})();
```

### Task 5: Verify No Animation Classes Added on Mobile
- [ ] Ensure `data-intro="skip"` prevents doors display
- [ ] Ensure no animation classes added on mobile
- [ ] Verify doors remain hidden on mobile

## Files to Modify
- `astrovetro_landing.html` — Add mobile guards to head and body scripts

## Files to Read
- `astrovetro_landing.html` — Complete (already read)

## Success Criteria
- [ ] Doors completely hidden on mobile (≤560px)
- [ ] No animation classes added on mobile
- [ ] No JavaScript animation logic runs on mobile
- [ ] Desktop (≥768px) doors animation preserved
- [ ] Tablet (700px-768px) doors animation preserved (current behavior)
- [ ] No console errors introduced
- [ ] First-visit logic still works on desktop

## Dependencies
- Requires CSS mobile animation removal (Plans 02-01, 02-02) to be complete