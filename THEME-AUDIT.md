# AstroVetro Theme Customization System - Audit Report

**Date:** 2026-12-11  
**Auditor:** Senior Full-Stack Engineer  
**Repository:** notbeingsuraj/astrovetro-root  
**Commit:** 0f02e2b

---

## 1. Executive Summary

The AstroVetro codebase is a well-structured e-commerce application with a clean separation between the public storefront and the admin CRM. The current styling system uses CSS custom properties (CSS variables) defined in `public/styles.css` with a cohesive design system based on a "ritual" color palette. The admin dashboard is a separate SPA-like interface at `/admin.html` with its own scoped styles.

**Current State:**
- ✅ CSS custom properties (CSS variables) already in use in `public/styles.css`
- ✅ Cohesive design system with semantic color naming (`--forest`, `--deep`, `--moss`, etc.)
- ✅ Admin dashboard is a separate SPA at `/admin.html` with scoped styles
- ✅ Admin dashboard uses the same CSS variables as the storefront
- ❌ No centralized theme configuration system
- ❌ No admin UI for theme customization
- ❌ No theme persistence in database
- ❌ No live preview functionality
- ❌ No preset theme system

---

## 2. Current Architecture Analysis

### 2.1 Storefront Architecture

**Public Pages (HTML files in `/public/`):**
- `index.html` - Gateway/landing page
- `home.html` - Main homepage
- `shop.html` - Product catalog
- `product.html` - Product detail page
- `cart.html` - Shopping cart
- `checkout.html` - Checkout flow
- `account.html` - User account dashboard
- `orders.html` - Order history
- `rituals.html` - Rituals listing
- `ritual.html` - Individual ritual page
- `journal.html` - Blog/journal listing
- `article.html` - Individual article page
- `about.html` - About page
- `contact.html` - Contact page
- `readings.html` - Rituals/readings listing
- `signup.html`, `signin.html` - Authentication
- `cart.html`, `checkout.html` - Commerce flows
- `admin.html` - Admin dashboard (separate SPA)

**CSS Architecture:**
- `public/styles.css` - Main stylesheet with CSS custom properties (root variables)
- `public/assets/app.css` - Additional component styles
- `public/assets/gateway.css` - Gateway page specific styles
- `public/assets/admin.css` - Admin dashboard scoped styles

### 2.2 CSS Variable System (Current)

**Root Variables in `styles.css`:**
```css
:root {
  --header-h: 78px;
  --forest: #18372c;
  --deep: #10261f;
  --moss: #536b4e;
  --sage: #87947b;
  --olive: #9a9b69;
  --cream: #f1eadc;
  --sand: #d9cbb5;
  --clay: #a76d4d;
  --ink: #17221d;
  --white: #faf8f1;
  --brown: #3f3026;
  --espresso: #2d241f;
  --maroon: #4b2727;
  --walnut: #5a4031;
  --line: rgba(217,203,181,.24);
  --ritual-gradient: linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%);
  /* ... spacing, typography, radius tokens ... */
}
```

**Color Palette Analysis:**
| Variable | Hex | Purpose |
|----------|-----|---------|
| `--forest` | #18372c | Primary brand color (dark green) |
| `--deep` | #10261f | Dark background (near black) |
| `--moss` | #536b4e | Secondary brand color (muted green) |
| `--sage` | #87947b | Accent/interactive elements |
| --cream: #f1eadc; | Light background |
| --sand: #d9cbb5; | Secondary light background |
| --clay: #a76d4d; | Accent/warm tone |
| --ink: #17221d; | Dark text |
| --white: #faf8f1; | Light text |
| --line: rgba(217,203,181,.24); | Border/divider color |

**Design Tokens (Spacing, Typography, Radius):**
```css
:root {
  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;
  --space-3xl: 64px;
  --space-4xl: 96px;
  --font-display: 'Cormorant Garamond', serif;
  --font-body: 'DM Sans', sans-serif;
  --text-display: clamp(48px, 6vw, 80px);
  --text-h3: clamp(28px, 3vw, 36px);
  --text-body: 16px;
  --text-label: 11px;
  --radius-pill: 999px;
  --radius-card: 12px;
  --control-h: 48px;
  /* ... more tokens */
}
```

### 2.3 Hardcoded Colors Analysis

**Files with hardcoded colors that should use CSS variables:**

1. **`public/styles.css`** - Already uses CSS variables extensively (GOOD)
2. **`public/assets/app.css`** - Uses CSS variables extensively (GOOD)
3. **`public/assets/gateway.css`** - Uses CSS variables (GOOD)
4. **`public/assets/admin.css`** - Uses CSS variables from parent (GOOD)
5. **`public/admin.html`** - Inline styles use CSS variables (GOOD)
6. **`public/assets/admin.js`** - Some hardcoded colors in JS-generated HTML (NEEDS REVIEW)

**Files needing review for hardcoded colors:**
- `public/assets/admin.js` - Contains some hardcoded colors in dynamically generated HTML
- `public/assets/store.js` - Product card rendering may have hardcoded fallbacks

### 2.4 Storefront JavaScript Architecture

**Key Files:**
- `public/assets/api.js` - API client with auth, cart, wishlist
- `public/assets/store.js` - Shared app shell, product/journal card renderers, cart
- `public/assets/api.js` - API client
- `public/assets/admin.js` - Admin dashboard logic
- `public/assets/customer.js` - Customer area logic
- `public/assets/store.js` - Product/journal card renderers

**Product Card Rendering (in store.js):**
```javascript
AV.productCard = (p, i = 0) => {
  // Uses CSS classes: .product-card, .art, .art.has-photo, .a1-.a8 gradients
  // Gradient classes .a1-.a8 are hardcoded in styles.css
}
```

**Gradient Classes (Hardcoded in styles.css):**
```css
.a1 { background: linear-gradient(135deg,var(--sand),var(--moss),var(--cream)); }
.a2 { background: linear-gradient(135deg,var(--cream),var(--sage),var(--sand)); }
... through .a8
```

### 2.5 Admin Dashboard Architecture

**Admin Dashboard (`/admin.html`):**
- Separate SPA loaded at `/admin.html`
- Loads: `/assets/api.js`, `/assets/store.js`, `/assets/admin.js`
- Uses `adm-shell` layout with sidebar navigation
- Scoped styles in `<style>` block within `admin.html`
- Loads `admin.js` for all admin functionality

**Admin JavaScript (`public/assets/admin.js`):**
- ~2600 lines
- Handles: Products, Inventory, Orders, Collections, Rituals, Blog, Content, Reports, Users, Settings
- Uses `AV.api` for API calls
- Uses `AV.api.get/put/post/del` for CRUD operations
- Dialog-based forms for CRUD operations

---

## 3. Database & Backend Analysis

### 3.1 Database Models (Mongoose)

**Key Models:**
- `User` - Authentication, roles (customer/admin)
- `Product` - Products with inventory, images, categories
- `Order` - Orders with payment status, inventory state
- `Category` - Product categories
- `Collection` - Merchandising collections
- `Ritual` - Editorial content
- `BlogPost` - Journal posts
- `SiteContent` - Homepage/content management
- `StockMovement` - Inventory ledger
- `StockReceipt` - Stock receipts
- `PurchaseOrder` - Supplier orders
- `Category` - Product categories
- `Shipment` - Shipping tracking
- `Address` - Customer addresses
- `Cart` - Shopping cart
- `Wishlist` - Customer wishlists
- `Shipment` - Shipping tracking
- `AuditLog` - Security audit trail

### 3.2 API Routes

**Admin Routes (`src/routes/admin.js`):**
- `/api/admin/dashboard` - Dashboard stats
- `/api/admin/products` - Product CRUD
- `/api/admin/inventory` - Inventory management
- `/api/admin/collections` - Collection management
- `/api/admin/rituals` - Ritual CRUD
- `/api/admin/blog` - Blog post management
- `/api/admin/content/homepage` - Homepage content
- `/api/admin/users` - User management (role changes)
- `/api/admin/audit` - Audit log
- `/api/admin/settings` - System settings
- `/api/admin/images` - Image library

**Public API Routes:**
- `/api/products` - Product listing with filters
- `/api/products/:slug` - Product detail
- `/api/products/intentions` - Filter intentions
- `/api/collections` - Collections
- `/api/rituals` - Rituals
- `/api/articles` - Blog articles
- `/api/status` - System status
- `/api/auth/*` - Authentication

---

## 4. Admin Dashboard Architecture

### 4.1 Current Admin Structure

**Admin HTML (`public/admin.html`):**
- Loads: `/assets/api.js`, `/assets/store.js`, `/assets/admin.js`
- Scoped styles in `<style>` block
- `adm-shell` layout with sidebar navigation
- `adm-main` content area dynamically populated by `admin.js`

**Admin Navigation (Sidebar):**
```javascript
const MODULES = [
  { id: 'dashboard', label: 'Dashboard', fn: dashboard },
  { id: 'orders', label: 'Orders', fn: orders },
  { id: 'products', label: 'Products', fn: products },
  { id: 'inventory', label: 'Inventory', fn: inventory },
  { id: 'collections', label: 'Collections', fn: collections },
  { id: 'rituals', label: 'Rituals', fn: rituals },
  { id: 'blog', label: 'Journal', fn: blog },
  { id: 'content', label: 'Content', fn: content },
  { id: 'images', label: 'Images', fn: imageLibrary },
  { id: 'reports', label: 'Reports', fn: reports },
  { id: 'users', label: 'Users', fn: users },
  { id: 'audit', label: 'Audit', fn: audit },
  { id: 'settings', label: 'Settings', fn: settings },
];
```

### 4.2 Admin Authentication & Authorization

**Auth Middleware (`src/middleware/auth.js`):**
- JWT in httpOnly cookie (`av_token`)
- `requireAuth` - Requires valid session
- `requireAdmin` - Requires admin role
- `requireSameOrigin` - CSRF protection
- `optionalAuth` - Optional authentication

**Role System:**
- `customer` - Default role
- `admin` - Full admin access

---

## 5. Current Theme System Gaps

### 5.1 Missing Theme Infrastructure

| Feature | Current State | Required |
|---------|---------------|----------|
| Centralized theme config | ❌ None | ✅ Required |
| Theme persistence | ❌ None | ✅ Required |
| Admin UI for theme editing | ❌ None | ✅ Required |
| Live preview | ❌ None | ✅ Required |
| Preset themes | ❌ None | ✅ Required |
| Draft/Publish workflow | ❌ None | ✅ Required |
| Live preview panel | ❌ None | ✅ Required |
| Theme API endpoints | ❌ None | ✅ Required |
| Database persistence | ❌ None | ✅ Required |

### 5.2 Hardcoded Colors Needing Migration

**In `public/assets/admin.js`:**
- Line ~200: Hardcoded color in dialog forms
- Line ~500: Hardcoded colors in dialog forms
- Various hardcoded colors in dynamically generated HTML

**In `public/assets/store.js`:**
- Gradient classes `.a1` through `.a8` are hardcoded in CSS but could be theme-driven
- Product card rendering uses hardcoded gradient classes

---

## 6. Storefront Pages Requiring Theme Integration

### 6.1 Pages Requiring Theme Token Updates

| Page | Status | Components Needing Update |
|------|--------|---------------------------|
| `index.html` | Gateway | Hero, CTA buttons |
| `home.html` | Hero, products, rituals, newsletter | Hero, sections, buttons |
| `shop.html` | Product grid, filters | Product cards, filter drawer |
| `product.html` | Product detail | Gallery, buttons, price |
| `cart.html` | Cart items | Cart items, buttons |
| `checkout.html` | Checkout form | Form fields, buttons |
| `product.html` | Product detail | Gallery, buy buttons |
| `rituals.html` | Ritual cards | Cards, buttons |
| `ritual.html` | Ritual detail | Steps, images |
| `journal.html` | Blog cards | Cards, buttons |
| `article.html` | Article detail | Content, buttons |
| `about.html` | About page | Images, text |
| `contact.html` | Contact form | Form fields, buttons |
| `cart.html` | Cart | Items, totals, buttons |
| `checkout.html` | Checkout | Form, payment buttons |
| `account.html` | Account | Orders, addresses |
| `orders.html` | Orders | Order list, details |
| `tracking.html` | Tracking | Tracking info |
| `signin.html` / `signup.html` | Auth | Forms, buttons |
| `legal.html` | Legal | Content |
| `admin.html` | Admin dashboard | Scoped styles (already isolated) |

---

## 7. Current CSS Variable Usage Patterns

### 7.1 Good Patterns (Already Implemented)
```css
/* Good - using CSS variables */
color: var(--forest);
background: var(--ritual-gradient);
border-color: var(--line);
padding: var(--space-md);
font-family: var(--font-display);
```

### 7.2 Patterns Needing Migration
```css
/* Needs migration - hardcoded gradients */
.a1 { background: linear-gradient(135deg,var(--sand),var(--moss),var(--cream)); }
.a2 { background: linear-gradient(135deg,var(--cream),var(--sage),var(--sand)); }

/* Should become theme-driven: */
.product-card .art { 
  background: var(--product-gradient-1); /* instead of .a1 class */
}
```

---

## 8. API Endpoints Needed for Theme System

### New Endpoints Required

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/admin/theme` | GET | Admin | Get current active theme |
| `/api/admin/theme` | PUT | Admin | Save draft theme |
| `/api/admin/theme/preview` | POST | Admin | Preview draft theme |
| `/api/admin/theme/reset` | POST | Admin | Reset to default |
| `/api/public/theme` | GET | Public | Get active published theme |

### Admin Theme Management Endpoints
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `GET /api/admin/theme` | GET | Get current theme (draft + published) |
| `PUT /api/admin/theme` | PUT | Save draft theme |
| `POST /api/admin/theme/preview` | POST | Generate preview CSS |
| `POST /api/admin/theme/publish` | POST | Publish draft as active |
| `POST /api/admin/theme/reset` | POST | Reset to default |
| `POST /api/admin/theme/restore` | POST | Restore previous published |

---

## 9. Database Schema for Theme Configuration

### Proposed MongoDB Collection: `ThemeConfiguration`

```javascript
{
  _id: ObjectId,
  name: String,                    // "AstroVetro Original", "Minimal Luxury", etc.
  mode: String,                    // "light", "dark", "custom"
  isActive: Boolean,               // Currently published theme
  isDraft: Boolean,                // Draft vs published
  preset: String,                  // "original", "minimal", "warm-earth", etc.
  colors: {
    primary: String,              // HEX
    secondary: String,
    accent: String,
    background: String,
    surface: String,
    textPrimary: String,
    textSecondary: String,
    border: String,
    button: String,
    buttonText: String,
    header: String,
    footer: String,
    // Gradient stops for product cards
    gradientStops: [String, String, String]  // For product card gradients
  },
  typography: {
    headingFont: String,           // Font family name
    bodyFont: String,
    headingWeight: Number,
    bodyWeight: Number
  },
  styling: {
    borderRadius: String,          // e.g., "12px"
    buttonRadius: String,
    cardRadius: String,
    shadowIntensity: String,       // "none", "subtle", "medium", "strong"
    containerWidth: String         // e.g., "1200px", "100%"
  },
  preset: String,                  // "original", "minimal", "warm-earth", etc.
  isActive: Boolean,               // Currently published
  isDraft: Boolean,                // Draft vs published
  updatedAt: Date,
  updatedBy: ObjectId,             // Admin user ID
  createdAt: Date
}
```

**Indexes:**
```javascript
ThemeConfiguration.index({ isActive: 1 });
ThemeConfiguration.index({ preset: 1 });
ThemeConfiguration.index({ updatedAt: -1 });
```

---

## 10. Frontend Integration Strategy

### 10.1 CSS Variable Injection Strategy

**Option A: Inline Style Tag (Recommended)**
```html
<!-- Injected in <head> of every page -->
<style id="theme-variables">
  :root {
    --color-primary: #18372c;
    --color-secondary: #536b4e;
    /* ... all theme variables */
  }
</style>
```

**Option B: CSS File Generation (Alternative)**
- Generate `/assets/theme.css` on publish
- Include via `<link rel="stylesheet" href="/assets/theme.css">`
- Requires build step or dynamic file serving

**Recommendation:** Option A (inline style tag) for immediate updates without cache issues.

### 10.2 Theme Loading Strategy

```javascript
// In store.js or a new theme.js
async function loadTheme() {
  try {
    const res = await fetch('/api/public/theme', { credentials: 'include' });
    const { data } = await res.json();
    applyTheme(data);
  } catch (e) {
    // Fallback to default theme
    applyTheme(DEFAULT_THEME);
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  Object.entries(theme.colors).forEach(([key, value]) => {
    root.style.setProperty(`--color-${key}`, value);
  });
  Object.entries(theme.typography).forEach(([key, value]) => {
    root.style.setProperty(`--font-${key}`, value);
  });
  // ... styling properties
}
```

---

## 11. Admin UI Integration Plan

### 11.1 New Admin Module: `theme.js`

**Location:** `public/assets/theme.js` (new file)

**Integration Points:**
1. Add "Appearance & Theme" to admin sidebar navigation
2. Create `theme.js` module following existing admin patterns
3. Add to `admin.html` script loading

**Admin Sidebar Addition:**
```javascript
// In admin.js MODULES array
{ id: 'theme', label: 'Appearance & Theme', fn: theme },
```

### 11.2 Theme Module Structure (`public/assets/theme.js`)

```javascript
// theme.js - Admin theme management module
const THEME_DEFAULTS = { /* default theme values */ };

async function theme(pane) {
  // 1. Load current theme (draft + published)
  // 2. Render theme editor UI
  // 3. Handle color pickers, inputs
  // 4. Live preview integration
  // 4. Save draft / publish / reset actions
}

function renderThemeEditor(theme, pane) {
  // Render color pickers, inputs, presets
}

function setupLivePreview(theme) {
  // Update preview iframe or panel
}
```

---

## 12. Implementation Priority & Effort Estimate

### Phase Breakdown

| Phase | Tasks | Est. Effort | Dependencies |
|-------|-------|-------------|--------------|
| **Phase 1: Audit** | Codebase audit, documentation | 1 day | - |
| **Phase 2: Backend** | Theme model, API endpoints, DB migration | 3 days | DB models |
| **Phase 3: Frontend Core** | Theme loading, CSS variable injection | 2 days | Backend API |
| **Phase 4: Admin UI** | Theme editor, color pickers, presets | 3 days | Backend API |
| **Phase 5: Live Preview** | Preview panel, iframe integration | 2 days | Admin UI |
| **Phase 5: Publishing** | Draft/Publish/Reset workflow | 2 days | Admin UI |
| **Phase 6: Storefront Integration** | CSS variable injection, theme loading | 2 days | Backend + Frontend |
| **Phase 7: Preset Themes** | 6 preset themes | 1 day | Theme system |
| **Phase 8: Testing** | Unit, integration, E2E tests | 2 days | All above |
| **Phase 9: Polish & Docs** | Docs, accessibility, polish | 1 day | All above |

**Total Estimated Effort: ~16-18 days**

---

## 12. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| CSS variable conflicts | Medium | High | Namespace all theme vars with `--theme-` prefix |
| Flash of incorrect theme | Medium | High | Inline theme vars in `<head>`, SSR fallback |
| CSS variable conflicts with existing | Low | Medium | Audit all existing CSS variables first |
| Performance impact | Low | Low | Inline critical CSS, async load rest |
| Admin UI complexity | Medium | Medium | Reuse existing admin patterns |
| Database migration | Low | Medium | Add collection, no breaking changes |
| Cache invalidation | Medium | Medium | Cache-busting via query param or ETag |
| Accessibility (contrast) | Medium | High | Validate contrast ratios in preset themes |

---

## 14. Recommendations

### 10.1 Immediate Actions (Week 1)
1. Create `ThemeConfiguration` Mongoose model
2. Implement `/api/admin/theme` and `/api/public/theme` endpoints
3. Create `ThemeConfiguration` Mongoose model with indexes
4. Add theme loading to `store.js` (or new `theme.js`)

### 10.2 Week 2-3: Admin UI & Preview
1. Build admin theme editor module (`public/assets/theme.js`)
2. Integrate with admin sidebar navigation
3. Build live preview panel with iframe
3. Implement color pickers, preset selection
4. Implement draft/publish/reset workflow

### 10.3 Week 4: Storefront Integration & Testing
1. Inject theme variables into all storefront pages
2. Migrate hardcoded gradients to theme-driven
2. Test all storefront pages
3. Add regression tests
3. Performance audit

---

## 11. Appendix: Current CSS Variable Inventory

### Complete Variable Inventory from `styles.css`

**Colors:**
```css
--forest: #18372c;
--deep: #10261f;
--moss: #536b4e;
--sage: #87947b;
--olive: #9a9b69;
--cream: #f1eadc;
--sand: #d9cbb5;
--clay: #a76d4d;
--ink: #17221d;
--white: #faf8f1;
--brown: #3f3026;
--espresso: #2d241f;
--maroon: #4b2727;
--walnut: #5a4031;
--line: rgba(217,203,181,.24);
--ritual-gradient: linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%);
```

**Spacing:**
```css
--space-xs: 4px;
--space-sm: 8px;
--space-md: 16px;
--space-lg: 24px;
--space-xl: 32px;
--space-2xl: 48px;
--space-3xl: 64px;
--space-4xl: 96px;
```

**Typography:**
```css
--font-display: 'Cormorant Garamond', serif;
--font-body: 'DM Sans', sans-serif;
--text-display: clamp(48px, 6vw, 80px);
--text-h3: clamp(28px, 3vw, 36px);
--text-body: 16px;
--text-label: 11px;
--text-eyebrow: 11px;
--tracking-label: 0.14em;
--leading-tight: 1.1;
--leading-body: 1.6;
```

**Radius & Sizing:**
```css
--radius-pill: 999px;
--radius-card: 12px;
--control-h: 48px;
--header-h: 78px;
--page-pad: 4vw;
--gutter: var(--page-pad);
```

**Shadows & Effects:**
```css
--shadow-card: 0 10px 30px rgba(51,36,29,.08);
--shadow-hover: 0 18px 38px rgba(51,36,29,.14);
```

**Gradient Classes (Hardcoded - Need Migration):**
```css
.a1 { background: linear-gradient(135deg,var(--sand),var(--moss),var(--cream)); }
.a2 { background: linear-gradient(135deg,var(--cream),var(--sage),var(--sand)); }
.a3 { background: linear-gradient(135deg,var(--sand),var(--olive),var(--cream)); }
.a4 { background: linear-gradient(135deg,var(--moss),var(--deep),var(--brown)); }
.a5 { background: linear-gradient(135deg,var(--sage),var(--moss),var(--sand)); }
.a6 { background: linear-gradient(135deg,var(--sand),var(--clay),var(--cream)); }
.a7 { background: linear-gradient(135deg,var(--cream),var(--sage),var(--sand)); }
.a8 { background: linear-gradient(135deg,var(--olive),var(--forest),var(--sand)); }
```

---

## 12. Conclusion

The AstroVetro codebase has a solid foundation for theme customization:
- ✅ CSS custom properties already in use
- ✅ Cohesive design system with semantic naming
- ✅ Admin dashboard architecture supports new modules
- ✅ Database models support new collections
- ✅ API patterns established for CRUD operations

**Primary Work Required:**
1. Create ThemeConfiguration model & API endpoints
2. Build admin theme editor with live preview
3. Implement draft/publish workflow
4. Inject theme variables into storefront pages
5. Migrate hardcoded gradients to theme-driven system
5. Add preset themes and preset management

**Estimated Timeline:** 3-4 weeks for complete implementation

---

*End of Audit Report*