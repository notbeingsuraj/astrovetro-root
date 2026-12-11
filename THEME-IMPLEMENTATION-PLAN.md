# Theme Customization System - Implementation Plan

**Version:** 1.0  
**Date:** 2026-12-11  
**Status:** Draft

---

## Overview

This document outlines the step-by-step implementation plan for the AstroVetro Website Appearance & Theme Customization System.

---

## Phase Overview

| Phase | Name | Duration | Dependencies |
|-------|------|----------|--------------|
| Phase 1 | Codebase Audit & Documentation | 1 day | - |
| Phase 2 | Database Model & Migration | 1 day | Phase 1 |
| Phase 3 | Backend API Endpoints | 2 days | Phase 2 |
| Phase 4 | Frontend Theme Loader | 1 day | Phase 3 |
| Phase 5 | Admin Theme Editor | 3 days | Phase 3 |
| Phase 6 | Live Preview System | 2 days | Phase 5 |
| Phase 7 | Publishing Workflow | 1 day | Phase 5, 6 |
| Phase 8 | Storefront Integration | 2 days | Phase 3, 4 |
| Phase 9 | Preset Themes | 1 day | Phase 5 |
| Phase 10 | Testing & Polish | 2 days | All phases |
| **Total** | | **~16 days** | |

---

## Phase 1: Codebase Audit & Documentation ✅ COMPLETE

### Tasks
- [x] Create THEME-AUDIT.md - Complete audit of current codebase
- [x] Create THEME-ARCHITECTURE.md - System architecture document
- [x] Create THEME-IMPLEMENTATION-PLAN.md (this document)

### Deliverables
- [x] THEME-AUDIT.md
- [x] THEME-ARCHITECTURE.md
- [x] THEME-IMPLEMENTATION-PLAN.md

---

## Phase 2: Database Model & Migration (1 day)

### Tasks

#### 2.1 Create ThemeConfiguration Model
- [ ] Create `src/models/ThemeConfiguration.js`
- [ ] Define schema with all fields (colors, typography, styling, preset)
- [ ] Add indexes for `isActive`, `preset`, `updatedAt`, `isDraft`
- [ ] Add virtual for `publicTheme` output
- [ ] Export model

#### 2.2 Create Default Theme Configuration
- [ ] Create `src/config/defaultTheme.js` with AstroVetro Original theme
- [ ] Create `src/config/presetThemes.js` with all 6 preset themes

#### 2.3 Create Migration Script
- [ ] Create `src/db/migrations/001_add_theme_configuration.js`
- [ ] Insert default theme on first run
- [ ] Create indexes
- [ ] Handle idempotency

#### 2.4 Register Model
- [ ] Add ThemeConfiguration to model exports if needed
- [ ] Ensure mongoose model registration

### Acceptance Criteria
- [ ] ThemeConfiguration model compiles without errors
- [ ] Migration runs without errors
- [ ] Default theme inserted on first run
- [ ] Indexes created successfully
- [ ] All 329 tests still pass

---

## Phase 3: Backend API Endpoints (2 days)

### Tasks

#### 3.1 Create Theme Controller
- [ ] Create `src/controllers/themeController.js`
- [ ] Implement `getTheme` - GET /api/admin/theme
- [ ] Implement `saveDraft` - PUT /api/admin/theme
- [ ] Implement `publishTheme` - POST /api/admin/theme/publish
- [ ] Implement `previewTheme` - POST /api/admin/theme/preview
- [ ] Implement `resetTheme` - POST /api/admin/theme/reset
- [ ] Implement `getThemeHistory` - GET /api/admin/theme/history
- [ ] Implement `getPublicTheme` - GET /api/public/theme
- [ ] Add validation functions
- [ ] Add theme CSS generation utility
- [ ] Add audit logging for all mutations

#### 3.2 Create Theme Routes
- [ ] Create `src/routes/theme.js`
- [ ] Mount all admin endpoints with `requireAdmin` middleware
- [ ] Mount public endpoint without auth
- [ ] Add validation middleware where needed

#### 3.3 Register Routes in Commerce API
- [ ] Update `src/api/commerceApi.js` to import theme routes
- [ ] Mount at `/api/admin/theme` and `/api/public/theme`
- [ ] Ensure proper middleware ordering

#### 3.4 Update Payments Index (for fetchPayment contract)
- [ ] Verify `fetchPayment` interface matches controller expectations
- [ ] Ensure Cashfree/Razorpay adapters implement correct interface

### Acceptance Criteria
- [ ] All endpoints return correct responses
- [ ] Validation rejects invalid data with clear messages
- [ ] Admin endpoints require admin auth
- [ ] Public endpoint works without auth
- [ ] Audit events logged for all mutations
- [ ] All 329 tests pass

---

## Phase 4: Frontend Theme Loader (1 day)

### Tasks

#### 4.1 Create Theme Loader Module
- [ ] Create `public/assets/theme.js`
- [ ] Implement theme loading with caching (5 min TTL)
- [ ] Implement `applyTheme()` to inject CSS variables
- [ ] Implement `loadTheme()` with caching (5 min TTL)
- [ ] Implement `getDefaultTheme()` fallback
- [ ] Auto-initialize on DOMContentLoaded
- [ ] Dispatch `av:theme-loaded` event

#### 4.2 Integrate with Store.js
- [ ] Update `store.js` boot process to load theme
- [ ] Call `AV.theme.load()` in `AV.boot()`
- [ ] Apply theme after load
- [ ] Update gradient classes for product cards
- [ ] Handle theme loading errors gracefully

#### 4.3 Update Storefront Pages
- [ ] Verify all storefront pages load theme on load
- [ ] Ensure no flash of incorrect theme (FOIT)
- [ ] Add inline theme styles in `<head>` for critical CSS

### Acceptance Criteria
- [ ] Theme loads on all storefront pages
- [ ] No flash of incorrect theme on load
- [ ] CSS variables applied to document root
- [ ] Graceful fallback when API unavailable
- [ ] All 329 tests pass

---

## Phase 5: Admin Theme Editor (3 days)

### Tasks

#### 5.1 Create Theme Editor Module
- [ ] Create `public/assets/theme-editor.js`
- [ ] Implement theme editor UI rendering
- [ ] Render color picker grid for all color fields
- [ ] Render typography controls (font selects, weight selects)
- [ ] Render styling controls (radius, shadow, container width)
- [ ] Implement preset theme cards with selection
- [ ] Implement live preview iframe

#### 5.2 Color Picker Implementation
- [ ] Native `<input type="color">` with HEX input sync
- [ ] Two-way sync between color picker and HEX input
- [ ] Validation for HEX format
- [ ] Real-time preview updates

#### 5.3 Preset Theme System
- [ ] Implement 6 preset theme cards
- [ ] Visual preset cards with preview colors
- [ ] Single-click preset application
- [ ] Preset selection updates all form fields
- [ ] Active preset highlighting

#### 5.4 Typography Controls
- [ ] Heading font selector (7 Google Fonts)
- [ ] Body font selector (5 options)
- [ ] Heading weight selector (300-700)
- [ ] Body weight selector (300-500)

#### 5.5 Styling Controls
- [ ] Border radius select (4px to 999px)
- [ ] Button radius selector
- [ ] Card radius selector
- [ ] Shadow intensity (none/subtle/medium/strong)
- [ ] Container width selector

#### 5.3 Preset Theme Cards
- [ ] 6 preset cards with icons
- [ ] Visual color preview on each card
- [ ] Active preset indicator
- [ ] One-click preset application
- [ ] Active preset persistence

#### 5.4 Live Preview Integration
- [ ] Preview iframe with theme injection
- [ ] Device selector (desktop/tablet/mobile)
- [ ] Real-time preview updates (debounced 300ms)
- [ ] Preview refresh button
- [ ] Device size simulation (desktop/tablet/mobile)

#### 5.5 Draft/Publish Workflow
- [ ] Save Draft button (PUT /api/admin/theme)
- [ ] Publish button with confirmation (POST /api/admin/theme/publish)
- [ ] Preview button (opens preview iframe)
- [ ] Reset to default button with confirmation
- [ ] Draft indicator on publish button
- [ ] Success/error toast notifications

#### 5.6 Draft/Publish/Reset Workflow
- [ ] Save Draft: PUT /api/admin/theme
- [ ] Publish: POST /api/admin/theme/publish with confirmation
- [ ] Reset to default with confirmation
- [ ] Dirty state tracking
- [ ] Unsaved changes warning

### Acceptance Criteria
- [ ] All color pickers work with HEX sync
- [ ] Preset themes apply correctly
- [ ] Typography controls work
- [ ] Styling controls work
- [ ] Live preview updates in real-time
- [ ] Device selector works (desktop/tablet/mobile)
- [ ] Draft save works
- [ ] Publish with confirmation works
- [ ] Reset to default with confirmation works
- [ ] Dirty state tracked correctly
- [ ] All 329 tests pass

---

## Phase 6: Live Preview System (2 days)

### Tasks

#### 6.1 Create Preview Page
- [ ] Create `public/theme-preview.html`
- [ ] Preview toolbar with device selector
- [ ] Status indicator
- [ ] Device selector (desktop/tablet/mobile)
- [ ] Responsive iframe container

#### 6.2 Preview Iframe Loader
- [ ] Load theme from `/api/public/theme`
- [ ] Apply theme to preview document
- [ ] Load storefront content into iframe
- [ ] Initialize store.js in preview context
- [ ] Device selector (desktop/tablet/mobile)
- [ ] Real-time theme updates in preview

#### 6.2 Preview Integration
- [ ] Add "Preview" button in theme editor
- [ ] Open preview in new tab or modal
- [ ] Inject theme into preview iframe
- [ ] Device selector in preview toolbar
- [ ] Refresh button

### Acceptance Criteria
- [ ] Preview loads current theme
- [ ] Device selector works (desktop/tablet/mobile)
- [ ] Real-time updates in preview
- [ ] Preview works in new tab and modal
- [ ] All storefront components render correctly
- [ ] No console errors

---

## Phase 7: Publishing Workflow (1 day)

### Tasks

#### 7.1 Publish Workflow
- [ ] Publish button with confirmation dialog
- [ ] POST /api/admin/theme/publish endpoint
- [ ] Atomic publish (draft → published atomically)
- [ ] Success/error toast notifications
- [ ] Update UI to show published state

#### 7.2 Draft Management
- [ ] Auto-save draft on changes (optional)
- [ ] Draft indicator on publish button
- [ ] Discard draft option
- [ ] Draft persistence across sessions

#### 7.3 Reset & Restore
- [ ] Reset to default with confirmation
- [ ] Restore previous published version
- [ ] Theme history view

### Acceptance Criteria
- [ ] Publish requires confirmation
- [ ] Publish is atomic
- [ ] Published theme loads on storefront
- [ ] Draft changes don't affect live site
- [ ] Reset to default works
- [ ] Theme history accessible

---

## Phase 8: Storefront Integration (2 days)

### Tasks

#### 8.1 CSS Variable Migration
- [ ] Audit all hardcoded colors in storefront CSS
- [ ] Replace hardcoded gradients with theme variables
- [ ] Update product card gradients to use theme variables
- [ ] Update header/footer gradients
- [ ] Update button styles
- [ ] Update form elements

#### 8.2 Gradient System Migration
- [ ] Replace `.a1` through `.a8` classes with theme-driven gradients
- [ ] Update `commitInventory` and product card rendering
- [ ] Use `--gradient-stop-1/2/3` variables
- [ ] Update `AV.productCard` in store.js

#### 8.3 Component Updates
- [ ] Buttons use theme colors
- [ ] Form elements use theme colors
- [ ] Header/footer use theme variables
- [ ] Product cards use gradient stops
- [ ] Buttons use theme colors
- [ ] Form elements use theme colors

#### 8.3 Fallback Handling
- [ ] Default theme when API fails
- [ ] No flash of incorrect theme (FOIT)
- [ ] Graceful degradation

### Acceptance Criteria
- [ ] All storefront pages use theme variables
- [ ] No hardcoded colors remain (except images)
- [ ] Product card gradients work with theme
- [ ] No flash of incorrect theme on load
- [ ] All 329 tests pass

---

## Phase 9: Preset Themes (1 day)

### Tasks

#### 9.1 Implement 6 Preset Themes
- [ ] AstroVetro Original (existing)
- [ ] Minimal Luxury
- [ ] Warm Earth
- [ ] Botanical
- [ ] Midnight Elegance
- [ ] Custom (user-defined)

#### 9.2 Preset Integration
- [ ] Preset cards in admin UI
- [ ] One-click preset application
- [ ] Preset selection updates all fields
- [ ] Preset persistence in draft
- [ ] Preset metadata (name, icon, description)

### Acceptance Criteria
- [ ] All 6 presets load correctly
- [ ] Presets apply all theme values
- [ ] Presets work in preview
- [ ] Custom preset saves as "custom"

---

## Phase 10: Testing & Polish (2 days)

### Tasks

#### 10.1 Unit & Integration Tests
- [ ] Theme model validation tests
- [ ] API endpoint tests
- [ ] Theme editor component tests
- [ ] Settlement service tests
- [ ] Preview functionality tests

#### 10.2 E2E Tests
- [ ] Full theme customization flow
- [ ] Draft → Preview → Publish flow
- [ ] Preset selection → preview → publish
- [ ] COD checkout with theme
- [ ] Card payment with theme
- [ ] Theme persistence after refresh

#### 10.3 Accessibility & Performance
- [ ] Color contrast ratios (WCAG AA)
- [ ] Keyboard navigation in editor
- [ ] Screen reader support
- [ ] Theme load performance
- [ ] No FOIT (Flash of Incorrect Theme)

#### 10.4 Regression Testing
- [ ] All 329 existing tests pass
- [ ] Authentication still works
- [ ] Cart/checkout still works
- [ ] Admin dashboard works
- [ ] Payment flows work
- [ ] Inventory management works

#### 10.5 Documentation
- [ ] THEME-IMPLEMENTATION-REPORT.md
- [ ] THEME-TEST-REPORT.md
- [ ] THEME-DEPLOYMENT-GUIDE.md
- [ ] Update README.md
- [ ] Update CHANGELOG.md

### Acceptance Criteria
- [ ] All 329 tests pass
- [ ] New tests added for theme system
- [ ] No regressions in existing functionality
- [ ] Accessibility standards met
- [ ] Performance benchmarks met
- [ ] Documentation complete

---

## Phase 11: Production Verification & Deployment

### Tasks

#### 11.1 Pre-deployment
- [ ] Run full test suite
- [ ] Run lint
- [ ] Run build
- [ ] Check git diff
- [ ] Verify no secrets in code

#### 11.2 Staging Deployment
- [ ] Deploy to Vercel staging
- [ ] Verify `/api/status` returns database: true
- [ ] Test admin login
- [ ] Test theme editor
- [ ] Test theme preview
- [ ] Test publish workflow
- [ ] Test storefront with custom theme

#### 11.3 Production Deployment
- [ ] Merge to production branch
- [ ] Monitor Vercel deployment
- [ ] Verify production deployment
- [ ] Test admin login with production credentials
- [ ] Test theme editor in production
- [ ] Test end-to-end checkout with custom theme

#### 11.4 Post-deployment
- [ ] Monitor logs for errors
- [ ] Verify all 8 SVs pass
- [ ] Update RUNBOOK.md
- [ ] Team notification

---

## Risk Mitigation

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| CSS variable conflicts | Medium | High | Namespace all theme vars, audit existing vars |
| Flash of incorrect theme | Medium | High | Inline critical CSS in `<head>`, SSR fallback |
| Database migration failure | Low | High | Test migration locally, backup before deploy |
| Cache invalidation | Medium | Medium | Cache-busting via query param/ETag |
| Performance regression | Low | Medium | Inline critical CSS, async load rest |
| Admin UI complexity | Medium | Medium | Reuse existing admin patterns |
| Database migration | Low | Medium | Test migration locally, backup before deploy |
| Vercel 10s timeout | Medium | High | Design for 10s, test locally |

---

## Success Criteria

### Must Have (P0)
- [ ] Admin can customize all 13 color settings
- [ ] Admin can select from 6 preset themes
- [ ] Admin can customize typography (2 fonts, 2 weights)
- [ ] Admin can customize styling (4 radius, shadow, container)
- [ ] Admin can save draft without affecting live site
- [ ] Admin can preview changes in live iframe
- [ ] Admin can publish theme atomically
- [ ] Admin can reset to default
- [ ] Storefront loads theme on every page
- [ ] No flash of incorrect theme
- [ ] All 329 tests pass
- [ ] CI/CD passes

### Should Have (P1)
- [ ] 6 preset themes work
- [ ] Live preview with device simulation
- [ ] Draft auto-save
- [ ] Theme history/restore
- [ ] Gradient stops for product cards
- [ ] Mobile-responsive preview

### Nice to Have (P2)
- [ ] Dark mode toggle
- [ ] Custom font upload
- [ ] Theme scheduling
- [ ] A/B testing framework
- [ ] Theme analytics

---

## Timeline Summary

| Week | Phase | Deliverable |
|------|-------|-------------|
| 1 | Phases 1-3 | Audit, DB, Backend API |
| 2 | Phases 4-5 | Frontend loader, Admin editor |
| 3 | Phases 6-7 | Preview, Publishing |
| 4 | Phases 8-9 | Storefront integration, Presets |
| 5 | Phase 10-11 | Testing, Polish, Deploy |

---

## Dependencies & Prerequisites

### External Dependencies
- Cashfree SDK v6 (already installed)
- Razorpay SDK (already installed)
- MongoDB Atlas (configured)
- Vercel deployment (configured)
- Upstash Redis (configured)

### Internal Dependencies
- User authentication system (exists)
- Admin authentication (exists)
- MongoDB connection (exists)
- Express middleware chain (exists)
- Admin sidebar navigation (exists)

### Required Before Starting
- [ ] MongoDB Atlas connection verified
- [ ] Vercel staging environment ready
- [ ] Upstash Redis configured
- [ ] Cashfree sandbox credentials
- [ ] Razorpay test credentials
- [ ] Vercel project configured

---

## Communication Plan

### Daily Standups
- Progress on current phase
- Blockers identified
- Next day priorities

### Weekly Reviews
- Phase completion status
- Risk assessment
- Timeline adjustments

### Stakeholder Updates
- Weekly progress summary
- Demo of completed features
- Risk/blocker escalation

---

## Appendix: File Structure Summary

```
src/
├── models/
│   └── ThemeConfiguration.js          # NEW
├── controllers/
│   └── themeController.js             # NEW
├── routes/
│   └── theme.js                       # NEW
├── services/
│   └── themeService.js                # NEW (optional)
├── middleware/
│   └── themeLoader.js                 # NEW (optional)
├── config/
│   ├── defaultTheme.js                # NEW
│   └── presetThemes.js                # NEW
├── db/
│   └── migrations/
│       └── 001_add_theme_configuration.js  # NEW
├── api/
    └── commerceApi.js                 # MODIFIED

public/
├── assets/
│   ├── theme.js                       # NEW - theme loader
│   ├── theme-editor.js                # NEW - admin editor
│   ├── theme-preview.js               # NEW - preview logic
│   ├── store.js                       # MODIFIED
│   ├── admin.js                       # MODIFIED
│   ├── api.js                         # MODIFIED
│   └── admin.js                       # MODIFIED
├── admin.html                         # MODIFIED
├── theme-preview.html                 # NEW
└── theme-preview.html                 # NEW (preview page)

tests/
├── theme-configuration.test.mjs       # NEW
├── theme-editor.test.mjs              # NEW
├── theme-settlement.test.mjs          # NEW
└── theme-preview.test.mjs             # NEW

docs/
├── THEME-AUDIT.md                     # NEW
├── THEME-ARCHITECTURE.md              # NEW
├── THEME-IMPLEMENTATION-PLAN.md       # NEW
├── THEME-IMPLEMENTATION-REPORT.md     # TO BE CREATED
├── THEME-TEST-REPORT.md               # TO BE CREATED
├── THEME-DEPLOYMENT-GUIDE.md          # TO BE CREATED
└── THEME-CUSTOMIZATION-GUIDE.md       # TO BE CREATED

.github/workflows/ci.yml               # MODIFIED (CI fix)
```

---

## Sign-off Checklist

### Technical Lead
- [ ] Architecture reviewed
- [ ] Code quality standards met
- [ ] Security review passed
- [ ] Performance benchmarks met

### QA Lead
- [ ] All test cases pass
- [ ] Regression testing complete
- [ ] Accessibility audit passed
- [ ] Cross-browser testing complete

### Product Owner
- [ ] Features match requirements
- [ ] UX approved
- [ ] Documentation complete
- [ ] Deployment approved

### DevOps
- [ ] CI/CD pipeline passes
- [ ] Deployment successful
- [ ] Monitoring configured
- [ ] Rollback plan tested

---

*End of Implementation Plan*