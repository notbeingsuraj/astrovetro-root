# AstroVetro CRM — Professional UI/UX Polish Plan

## Executive Summary

This plan outlines the systematic refinement of the AstroVetro Admin CRM to achieve a cohesive, premium, professionally aligned interface. The work is purely presentational — no functional changes.

## Current State Analysis

### Design System (app.css)
- **Well-structured tokens**: Colors, typography, spacing, radius, motion, layout
- **8px-based spacing scale**: `--space-xs` through `--space-3xl`
- **Consistent typography scale**: `--text-display` through `--text-label`
- **Shared components**: Buttons, forms, tables, cards, chips, badges

### Admin Panel (admin.html + admin.js)
- **Own scoped styles**: 336-line `<style>` block in admin.html
- **Design token gaps**: Doesn't use `--space-*`, `--text-*`, `--radius-*` tokens consistently
- **Inconsistent patterns**: Custom border radii, spacing, typography
- **18 admin views**: dashboard, orders, products, inventory, movements, categories, collections, rituals, suppliers, purchase-orders, images, blog, content, reports, theme, users, audit, settings

## Phase 1: Design Token Extension & Admin Stylesheet (Wave 1)

### 1.1 Create Admin Design Tokens
Extend `:root` in app.css with admin-specific tokens:
```css
/* Admin-specific extensions */
--admin-sidebar-w: 280px;
--admin-sidebar-collapsed-w: 72px;
--admin-header-h: 64px;
--admin-content-pad: var(--space-xl);
--admin-card-pad: var(--space-lg);
--admin-table-cell-pad: var(--space-md) var(--space-lg);
--admin-toolbar-gap: var(--space-md);
--admin-form-gap: var(--space-md);
--admin-dialog-max-w: 640px;
--admin-transition: var(--transition-normal);
```

### 1.2 Extract Admin Styles to Separate CSS File
Move all admin styles from `admin.html` `<style>` block to `public/assets/admin.css`:
- Loads after `app.css` so it can extend/override tokens
- Organized by component category
- Uses design tokens exclusively

## Phase 2: Component Standardization (Wave 2)

### 2.1 Sidebar & Navigation
- Consistent sidebar proportions (280px default, 72px collapsed)
- Unified navigation item styling with design tokens
- Active state: `var(--moss)` background, `var(--white)` text
- Hover state: subtle `rgba(255,255,255,0.04)` background
- Icon + text alignment, consistent padding
- Mobile: collapsible with smooth transition

### 2.2 Page Headers
Standard structure for every admin view:
```html
<header class="adm-page-header">
  <div class="adm-page-header-content">
    <a class="adm-back" href="/admin.html">← Back</a>
    <div class="adm-page-title-group">
      <span class="adm-eyebrow">Section</span>
      <h1 class="adm-page-title">Page Title</h1>
      <p class="adm-page-sub">Concise description of what this page manages.</p>
    </div>
  </div>
  <div class="adm-page-actions">
    <!-- Primary action buttons -->
  </div>
</header>
```

### 2.3 Tables
- Consistent cell padding: `var(--admin-table-cell-pad)`
- Header: `--text-label`, uppercase, `--text-muted`, 500 weight
- Row hover: `rgba(241,234,220,0.04)`
- Border: `var(--border-subtle)`
- Action buttons: consistent sizing, icon + text
- Responsive: horizontal scroll on mobile, stack on < 640px

### 2.4 Forms & Inputs
- Use `app.css` form field styles (boxed, `--control-h`, focus ring)
- Consistent label styling: `--text-label`, uppercase, `--tracking-label`
- Field spacing: `var(--admin-form-gap)`
- Inline validation messages
- Help text: `--text-muted`, `--text-small`

### 2.5 Buttons
Extend existing button system:
- Primary: `.btn-light` (existing)
- Secondary: `.btn-ghost` (existing)
- Destructive: new `.btn-danger` with `--maroon` background
- Icon-only: `.btn-icon` with `--touch-target` (44px)
- Sizes: `.btn-sm`, default, `.btn-lg`
- Loading state: spinner + disabled

### 2.6 Cards & Stat Cards
- Border radius: `var(--radius-md)` (20px)
- Border: `var(--border-subtle)`
- Padding: `var(--admin-card-pad)` (24px)
- Consistent internal spacing
- Stat cards: `.n` value + `.l` label pattern

### 2.7 Modals / Dialogs
- Max width: `var(--admin-dialog-max-w)` (640px)
- Consistent header with title + close button
- Content padding: `var(--space-xl)`
- Action footer: right-aligned, consistent button order
- Focus trap, ESC to close, click backdrop to close

### 2.8 Empty States
- Centered, generous padding
- Icon + title + description + action button
- Consistent across all views

## Phase 3: View-by-View Refinement (Wave 3)

### 3.1 Dashboard
- Stat grid: consistent card dimensions, value/label alignment
- Order totals: consistent row spacing
- Inventory by state: pill consistency
- Recent movements/activity: unified row pattern

### 3.2 Orders
- Table: proper column widths, status pills, action buttons
- Manage dialog: consistent form layout, status transitions
- Tracking: shipment block + event list

### 3.3 Products
- Toolbar: search, filters, sort, new button
- Table: thumbnail, name/link, SKU, category, status, price, stock, photos, actions
- Edit form: organized sections, consistent field sizing
- Images dialog: gallery grid, reorder, alt text, library integration

### 3.4 Inventory
- Table: product, SKU, on hand, threshold, state, value, actions
- Adjust dialog: preview calculation, consistent fields

### 3.5 Stock Movements
- Table: date, product, type, change, balance, reason, actor
- CSV export link

### 3.6 Categories
- Table: name, slug, products, sort, state, actions
- Edit form: consistent fields

### 3.7 Collections
- Table: name, link, products, status, featured, actions
- Products dialog: checkbox grid

### 3.8 Rituals
- Table: title, purpose, duration, steps, status, actions
- Edit form: organized sections, step editor

### 3.9 Suppliers
- Table: name, code, contact, state, actions
- Edit form: consistent fields

### 3.10 Purchase Orders
- Table: PO#, supplier, lines, value, expected, status, actions
- Detail: lines with received/outstanding, receipt history
- Receive dialog: quantity per line

### 3.11 Media Library
- Grid: consistent card dimensions, thumbnail, meta, actions
- Upload: drag-drop zone, progress
- Assign dialog: product select + alt text

### 3.12 Blog
- Table: title, category, published, status, actions
- Edit form: consistent fields

### 3.13 Website Content
- Homepage sections: hero, collections, rituals, journal, announcement
- Contact details
- Consistent form layout

### 3.14 Reports
- Report cards: consistent styling, download links
- Filter fields aligned

### 3.15 Theme (Appearance & Theme)
- Preset cards: visual preview, active state
- Color pickers: native + HEX sync
- Typography selects: consistent styling
- Live preview iframe: device toggle

### 3.16 Admin Users
- Table: name, email, role, joined, last login, role toggle
- Role change: confirmation dialog

### 3.17 Audit Log
- Table: date, actor, action, entity, summary
- Filters: action search, entity type select

### 3.18 Settings
- Read-only display: consistent key/value rows
- Sections: inventory, images, session, currency

## Phase 4: Responsive Design (Wave 4)

### 4.1 Breakpoints
- Desktop: > 1024px (full sidebar)
- Laptop: 768-1024px (compact sidebar)
- Tablet: 560-768px (collapsed sidebar, stacked layouts)
- Mobile: < 560px (drawer sidebar, full-width controls)

### 4.2 Patterns
- Tables: horizontal scroll wrapper on mobile, stacked cards on < 640px
- Forms: single column, full-width inputs
- Toolbars: flex-wrap, stacked on mobile
- Dialogs: full-screen on mobile
- Sidebar: sticky on desktop, drawer on mobile

## Phase 5: Quality Assurance & Report (Wave 5)

### 5.1 Checklist
- [ ] All 18 views inspected
- [ ] Spacing audit: no arbitrary values, all design tokens
- [ ] Typography audit: consistent scale, weights, line heights
- [ ] Color audit: brand palette only, sufficient contrast
- [ ] Component audit: tables, forms, buttons, cards, modals
- [ ] Navigation: all tabs work, active states correct
- [ ] Forms: validation, help text, error states
- [ ] Tables: pagination, sorting, filtering
- [ ] Modals: focus trap, ESC, backdrop close
- [ ] Responsive: no horizontal overflow, touch targets ≥ 44px
- [ ] Console: no errors
- [ ] Functional regression: all CRUD operations work

### 5.2 Report
Create `ASTROVETRO-CRM-UI-POLISH-REPORT.md` with:
- UI issues identified (before/after)
- Design improvements implemented
- Components and pages refined
- Files modified
- Responsive improvements
- Regression testing results
- Confirmation of functional preservation
- Remaining visual inconsistencies

## Files to Modify

### New Files
- `public/assets/admin.css` — Admin design system stylesheet
- `ASTROVETRO-CRM-UI-POLISH-REPORT.md` — Final report

### Modified Files
- `public/admin.html` — Remove inline styles, link admin.css
- `public/assets/admin.js` — Minor HTML updates for new class names
- `public/assets/app.css` — Add admin design tokens

## Implementation Order

1. **Wave 1**: Design tokens + admin.css foundation
2. **Wave 2**: Component library (sidebar, headers, tables, forms, buttons, cards, modals)
3. **Wave 3**: View-by-view refinement (18 views)
4. **Wave 4**: Responsive design
5. **Wave 5**: QA + Report

## Risk Mitigation

- **Functional preservation**: Only HTML class/CSS changes, no JS logic changes
- **Incremental commits**: One view at a time, test after each
- **Design token fallback**: If token missing, use nearest existing value
- **Browser testing**: Chrome, Firefox, Safari (mobile + desktop)