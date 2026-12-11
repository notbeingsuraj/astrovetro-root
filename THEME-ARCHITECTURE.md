# AstroVetro Theme Customization System - Architecture Document

**Version:** 1.0  
**Date:** 2026-12-11  
**Author:** Senior Full-Stack Engineer  
**Status:** Draft

---

# THEME-ARCHITECTURE.md

## 1. System Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         ASTROVETRO THEME SYSTEM                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────────────────┐  │
│  │   Admin CRM  │     │   Database   │     │      Storefront          │  │
│  │  (Admin UI)  │────▶│  (MongoDB)   │◀───▶│   (Public Pages)         │  │
│  └──────┬───────┘     └──────┬───────┘     └────────────┬─────────────┘  │
│         │                    │                          │                 │
│         │                    │                          │                 │
│         ▼                    ▼                          ▼                 │
│  ┌──────────────┐     ┌──────────────┐     ┌──────────────────────────┐  │
│  │  Theme Editor │     │ Theme Config │     │   Theme Loader           │  │
│  │  (Admin UI)   │────▶│  (MongoDB)   │────▶│   (store.js/theme.js)    │  │
│  │               │     │              │     │                          │  │
│  │ • Color Pickers│     │ ThemeConfig  │     │ • Load theme on init    │  │
│  │ • Presets      │     │  Collection  │     │ • Inject CSS vars       │  │
│  │ • Live Preview │     │              │     │ • Fallback handling     │  │
│  │ • Draft/Publish│     │              │     │ • Cache management      │  │
│  └──────────────┘     └──────────────┘     └──────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Data Flow

```
Admin User Action                    Storefront Rendering
┌─────────────────┐                  ┌─────────────────┐
│ 1. Admin opens  │                  │ 1. Page loads   │
│    Theme Editor │                  │ 2. theme.js loads│
└────────┬────────┘                  │    /api/public/theme│
         │                             └────────┬────────┘
         │                                    │
         ▼                                    ▼
┌─────────────────┐                  ┌─────────────────┐
│ 2. Edit colors  │                  │ 3. Inject CSS   │
│     & presets   │                  │     variables   │
└────────┬────────┘                  └────────┬────────┘
         │                                    │
         ▼                                    ▼
┌─────────────────┐                  ┌─────────────────┐
│ 3. Save Draft   │                  │ 4. Page renders │
│    (PUT /api/   │                  │    with theme   │
│   admin/theme)  │                  │                 │
└────────┬────────┘                  └─────────────────┘
         │
         ▼
┌─────────────────┐
│ 4. Preview      │
│    (iframe)     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ 5. Publish      │
│  (POST /api/    │
│  admin/theme/   │
│   publish)      │
└─────────────────┘
```

---

## 2. Component Architecture

### 2.1 Backend Components

```
src/
├── models/
│   └── ThemeConfiguration.js          # Mongoose model
├── controllers/
│   └── themeController.js             # Theme CRUD + preview
├── routes/
│   └── theme.js                       # Theme routes
├── services/
│   └── themeService.js                # Business logic
├── middleware/
│   └── themeLoader.js                 # Express middleware for theme loading
└── api/
    └── theme.js                       # Public theme API
```

### 2.2 Frontend Components

```
public/
├── assets/
│   ├── theme.js              # Theme loader & preview (new)
│   ├── theme-editor.js       # Admin theme editor module
│   ├── theme-preview.js      # Live preview iframe manager
│   ├── store.js              # Updated: theme loading
│   ├── admin.js              # Updated: theme module integration
│   └── api.js                # Updated: theme API calls
├── admin.html                # Add theme module + sidebar link
├── theme-editor.html         # Admin theme editor page (optional)
└── theme-preview.html        # Live preview page (optional)
```

### 2.2.1 New Files to Create

| File | Purpose |
|------|---------|
| `src/models/ThemeConfiguration.js` | Mongoose model for theme config |
| `src/controllers/themeController.js` | Theme CRUD + preview endpoints |
| `src/routes/theme.js` | Theme API routes |
| `src/services/themeService.js` | Theme business logic |
| `src/middleware/themeLoader.js` | Express middleware for theme loading |
| `public/assets/theme.js` | Storefront theme loader |
| `public/assets/theme-editor.js` | Admin theme editor module |
| `public/assets/theme-preview.js` | Live preview iframe manager |
| `public/admin.html` | Add theme module + sidebar link |

### 2.2.2 Files to Modify

| File | Changes |
|------|---------|
| `src/models/ThemeConfiguration.js` | New model |
| `src/routes/theme.js` | New routes |
| `src/controllers/themeController.js` | New controller |
| `src/api/commerceApi.js` | Add theme routes |
| `public/assets/store.js` | Add theme loading |
| `public/assets/api.js` | Add theme API calls |
| `public/assets/admin.js` | Add theme module + sidebar link |
| `public/admin.html` | Add theme module + sidebar link |
| `public/assets/theme.js` | New: theme loader |
| `public/assets/theme-editor.js` | New: admin theme editor |
| `public/assets/theme-preview.js` | New: live preview |
| `public/assets/theme-preview.html` | Preview page template |

---

## 3. Data Models

### 3.1 ThemeConfiguration Schema (MongoDB)

```javascript
// src/models/ThemeConfiguration.js
const mongoose = require('mongoose');

const themeColorsSchema = new mongoose.Schema({
  primary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  secondary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  accent: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  background: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  surface: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  textPrimary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  textSecondary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  border: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  button: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  buttonText: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  header: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  footer: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  // Gradient stops for product cards
  gradientStops: {
    stop1: { type: String, match: /^#[0-9A-Fa-f]{6}$/ },
    stop2: { type: String, match: /^#[0-9A-Fa-f]{6}$/ },
    stop3: { type: String, match: /^#[0-9A-Fa-f]{6}$/ }
  }
}, { _id: false });

const themeTypographySchema = new mongoose.Schema({
  headingFont: { type: String, default: "'Cormorant Garamond', serif" },
  bodyFont: { type: String, default: "'DM Sans', sans-serif" },
  headingWeight: { type: Number, default: 400, min: 100, max: 900 },
  bodyWeight: { type: Number, default: 300, min: 100, max: 900 }
}, { _id: false });

const themeStylingSchema = new mongoose.Schema({
  borderRadius: { type: String, default: '12px' },
  buttonRadius: { type: String, default: '999px' },
  cardRadius: { type: String, default: '12px' },
  shadowIntensity: { 
    type: String, 
    enum: ['none', 'subtle', 'medium', 'strong'],
    default: 'medium'
  },
  containerWidth: { type: String, default: '1200px' }
}, { _id: false });

const themeConfigurationSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    maxlength: 100,
    trim: true
  },
  mode: { 
    type: String, 
    enum: ['light', 'dark', 'custom'],
    default: 'custom'
  },
  preset: { 
    type: String, 
    enum: ['original', 'minimal', 'warm-earth', 'botanical', 'midnight', 'custom'],
    default: 'custom'
  },
  isActive: { type: Boolean, default: false },
  isDraft: { type: Boolean, default: true },
  colors: { type: themeColorsSchema, required: true },
  typography: { type: themeTypographySchema, default: () => ({}) },
  styling: { type: themeStylingSchema, default: () => ({}) },
  preset: { 
    type: String, 
    enum: ['original', 'minimal', 'warm-earth', 'botanical', 'midnight', 'custom'],
    default: 'custom'
  },
  isActive: { type: Boolean, default: false },
  isDraft: { type: Boolean, default: true },
  updatedAt: { type: Date, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Indexes
themeConfigurationSchema.index({ isActive: 1 });
themeConfigurationSchema.index({ preset: 1 });
themeConfigurationSchema.index({ updatedAt: -1 });
themeConfigurationSchema.index({ isDraft: 1, isActive: 1 });

// Virtual for public theme output
themeConfigurationSchema.virtual('publicTheme').get(function() {
  return {
    name: this.name,
    mode: this.mode,
    preset: this.preset,
    colors: this.colors,
    typography: this.typography,
    styling: this.styling
  };
});

themeConfigurationSchema.set('toJSON', { virtuals: true });
themeConfigurationSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('ThemeConfiguration', themeConfigurationSchema);
```

---

### 3.2 Default Theme Configuration

```javascript
// src/config/defaultTheme.js
const DEFAULT_THEME = {
  name: 'AstroVetro Original',
  mode: 'custom',
  preset: 'original',
  isDraft: true,
  isActive: false,
  colors: {
    primary: '#18372c',        // --forest
    secondary: '#536b4e',      // --moss
    accent: '#87947b',         // --sage
    background: '#10261f',     // --deep
    surface: '#18372c',        // --forest
    textPrimary: '#faf8f1',    // --white
    textSecondary: '#87947b',  // --sage
    border: 'rgba(217,203,181,0.24)',
    button: '#18372c',
    buttonText: '#faf8f1',
    header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
    footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
    gradientStops: {
      stop1: '#d9cbb5',  // --sand
      stop2: '#536b4e',  // --moss
      stop3: '#f1eadc'   // --cream
    }
  },
  typography: {
    headingFont: "'Cormorant Garamond', serif",
    bodyFont: "'DM Sans', sans-serif",
    headingWeight: 400,
    bodyWeight: 300
  },
  styling: {
    borderRadius: '12px',
    buttonRadius: '999px',
    cardRadius: '12px',
    shadowIntensity: 'medium',
    containerWidth: '1200px'
  },
  preset: 'original',
  isActive: false,
  isDraft: true
};

module.exports = { DEFAULT_THEME };
```

---

## 4. API Design

### 4.1 Admin Theme Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `GET /api/admin/theme` | GET | Admin | Get current theme (draft + published) |
| `PUT /api/admin/theme` | PUT | Admin | Save draft theme |
| `POST /api/admin/theme/preview` | POST | Admin | Generate preview CSS |
| `POST /api/admin/theme/publish` | POST | Admin | Publish draft as active |
| `POST /api/admin/theme/reset` | POST | Admin | Reset to default |
| `POST /api/admin/theme/restore` | POST | Admin | Restore previous published |
| `GET /api/admin/theme/history` | GET | Admin | Get theme history |

### 4.2 Public Theme Endpoint

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `GET /api/public/theme` | GET | Public | Get active published theme |

### 4.3 Request/Response Schemas

#### GET /api/admin/theme
```json
{
  "success": true,
  "data": {
    "draft": {
      "name": "My Custom Theme",
      "mode": "custom",
      "preset": "custom",
      "isDraft": true,
      "isActive": false,
      "colors": { ... },
      "typography": { ... },
      "styling": { ... },
      "updatedAt": "2026-12-11T10:30:00Z",
      "updatedBy": { "id": "...", "name": "Admin User" }
    },
    "published": {
      "name": "AstroVetro Original",
      "preset": "original",
      "isActive": true,
      "isDraft": false,
      ...
    }
  }
}
```

#### PUT /api/admin/theme
```json
// Request
{
  "name": "My Custom Theme",
  "mode": "custom",
  "preset": "custom",
  "colors": {
    "primary": "#18372c",
    "secondary": "#536b4e",
    "accent": "#87947b",
    "background": "#10261f",
    "surface": "#18372c",
    "textPrimary": "#faf8f1",
    "textSecondary": "#87947b",
    "border": "rgba(217,203,181,0.24)",
    "button": "#18372c",
    "buttonText": "#faf8f1",
    "header": "linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)",
    "footer": "linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)",
    "gradientStops": {
      "stop1": "#d9cbb5",
      "stop2": "#536b4e",
      "stop3": "#f1eadc"
    }
  },
  "typography": {
    "headingFont": "'Cormorant Garamond', serif",
    "bodyFont": "'DM Sans', sans-serif",
    "headingWeight": 400,
    "bodyWeight": 300
  },
  "styling": {
    "borderRadius": "12px",
    "buttonRadius": "999px",
    "cardRadius": "12px",
    "shadowIntensity": "medium",
    "containerWidth": "1200px"
  },
  "preset": "custom"
}

// Response
{
  "success": true,
  "data": { ...theme },
  "message": "Draft saved successfully"
}
```

#### POST /api/admin/theme/publish
```json
// Request
{
  "confirm": true
}

// Response
{
  "success": true,
  "data": { ...publishedTheme },
  "message": "Theme published successfully"
}
```

#### GET /api/public/theme
```json
// Response (no auth required)
{
  "success": true,
  "data": {
    "name": "AstroVetro Original",
    "mode": "custom",
    "preset": "original",
    "colors": { ... },
    "typography": { ... },
    "styling": { ... },
    "updatedAt": "2026-12-11T10:30:00Z"
  },
  "meta": {
    "provider": "mongo",
    "database": true
  }
}
```

#### POST /api/admin/theme/preview
```json
// Request
{
  "theme": { ...full theme object... }
}

// Response
{
  "success": true,
  "data": {
    "css": ":root { --color-primary: #18372c; --color-secondary: #536b4e; ... }",
    "previewUrl": "/theme-preview?token=xyz"
  }
}
```

---

## 5. Frontend Integration

### 5.1 Theme Loader (`public/assets/theme.js`)

```javascript
/* -------------------------------------------------------------------------
   Theme Loader - Loads and applies theme configuration
   ------------------------------------------------------------------------- */

window.AV = window.AV || {};

(function () {
  const THEME_CACHE_KEY = 'av_theme_cache';
  const THEME_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  let themeCache = null;
  let themePromise = null;

  /* Apply theme CSS variables to document root */
  function applyTheme(theme) {
    if (!theme || !theme.colors) return;
    
    const root = document.documentElement;
    const colors = theme.colors || {};
    const typography = theme.typography || {};
    const styling = theme.styling || {};

    // Apply color variables
    Object.entries(colors).forEach(([key, value]) => {
      if (value) {
        document.documentElement.style.setProperty(`--color-${kebabCase(key)}`, value);
      }
    });

    // Apply gradient stops for product cards
    if (colors.gradientStops) {
      Object.entries(colors.gradientStops).forEach(([key, value]) => {
        if (value) {
          document.documentElement.style.setProperty(`--gradient-${kebabCase(key)}`, value);
        }
      }
    });

    // Apply typography
    if (typography.headingFont) {
      document.documentElement.style.setProperty('--font-display', typography.headingFont);
    }
    if (typography.bodyFont) {
      document.documentElement.style.setProperty('--font-body', typography.bodyFont);
    }
    if (typography.headingWeight) {
      document.documentElement.style.setProperty('--font-weight-heading', typography.headingWeight);
    }
    if (typography.bodyWeight) {
      document.documentElement.style.setProperty('--font-weight-body', typography.bodyWeight);
    }

    // Apply styling
    if (styling.borderRadius) {
      document.documentElement.style.setProperty('--radius-card', styling.borderRadius);
    }
    if (styling.buttonRadius) {
      document.documentElement.style.setProperty('--radius-pill', styling.buttonRadius);
    }
    if (styling.cardRadius) {
      document.documentElement.style.setProperty('--radius-card', styling.cardRadius);
    }
    if (styling.shadowIntensity) {
      const shadows = {
        none: 'none',
        subtle: '0 2px 8px rgba(0,0,0,0.08)',
        medium: '0 10px 30px rgba(0,0,0,0.12)',
        strong: '0 20px 40px rgba(0,0,0,0.16)'
      };
      document.documentElement.style.setProperty('--shadow-card', shadows[styling.shadowIntensity] || '0 10px 30px rgba(0,0,0,0.12)');
    }
    if (styling.containerWidth) {
      document.documentElement.style.setProperty('--container-max-width', styling.containerWidth);
    }

    // Update gradient classes for product cards
    updateGradientClasses(theme);
  }

  function kebabCase(str) {
    return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  }

  function updateGradientClasses(theme) {
    const stops = theme.colors?.gradientStops;
    if (!stops) return;

    const root = document.documentElement;
    // Update gradient stop variables for product cards
    if (stops.stop1) root.style.setProperty('--gradient-stop-1', stops.stop1);
    if (stops.stop2) root.style.setProperty('--gradient-stop-2', stops.stop2);
    if (stops.stop3) root.style.setProperty('--gradient-stop-3', stops.stop3);
  }

  /* Fetch theme from API with caching */
  async function loadTheme() {
    if (themePromise) return themePromise;

    themePromise = (async () => {
      // Check cache first
      const cached = localStorage.getItem('av_theme_cache');
      if (cached) {
        const { theme, timestamp } = JSON.parse(cached);
        if (Date.now() - timestamp < 5 * 60 * 1000) { // 5 min TTL
          return theme;
        }
      }

      try {
        const res = await fetch('/api/public/theme', { 
          credentials: 'include',
          headers: { 'Accept': 'application/json' }
        });
        
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        
        const data = await res.json();
        if (!data.success || !data.data) {
          throw new Error('Invalid theme response');
        }

        const theme = data.data;
        // Cache the theme
        localStorage.setItem('av_theme_cache', JSON.stringify({
          theme,
          timestamp: Date.now()
        }));
        
        return theme;
      } catch (err) {
        console.warn('[Theme] Failed to load theme, using default:', err);
        return getDefaultTheme();
      }
    })();

    return themePromise;
  }

  function getDefaultTheme() {
    return {
      colors: {
        primary: '#18372c',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)'
      },
      typography: {
        headingFont: "'Cormorant Garamond', serif",
        bodyFont: "'DM Sans', sans-serif",
        headingWeight: 400,
        bodyWeight: 300
      },
      styling: {
        borderRadius: '12px',
        buttonRadius: '999px',
        cardRadius: '12px',
        shadowIntensity: 'medium',
        containerWidth: '1200px'
      }
    };
  }

  /* Apply theme on DOM ready */
  async function init() {
    try {
      const theme = await loadTheme();
      applyTheme(theme);
      // Dispatch event for other modules
      window.dispatchEvent(new CustomEvent('av:theme-loaded', { detail: theme }));
    } catch (err) {
      console.error('[Theme] Failed to initialize:', err);
      applyTheme(getDefaultTheme());
    }
  }

  // Expose API
  AV.theme = {
    load: loadTheme,
    apply: applyTheme,
    getDefault: getDefaultTheme,
    init
  };

  // Auto-initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
```

---

## 5. Admin Theme Editor Module

### 5.1 Theme Editor Module (`public/assets/theme-editor.js`)

```javascript
/* -------------------------------------------------------------------------
   Theme Editor - Admin theme customization module
   ------------------------------------------------------------------------- */

window.AV = window.AV || {};

(function () {
  const PRESET_THEMES = {
    original: {
      name: 'AstroVetro Original',
      colors: {
        primary: '#18372c',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        gradientStops: { stop1: '#d9cbb5', stop2: '#536b4e', stop3: '#f1eadc' }
      },
      typography: { headingFont: "'Cormorant Garamond', serif", bodyFont: "'DM Sans', sans-serif" },
      styling: { borderRadius: '12px', buttonRadius: '999px', cardRadius: '12px', shadowIntensity: 'medium', containerWidth: '1200px' }
    },
    minimal: {
      name: 'Minimal Luxury',
      colors: {
        primary: '#1a1a2e',
        secondary: '#16213e',
        accent: '#e94560',
        background: '#0f0f1a',
        surface: '#1a1a2e',
        textPrimary: '#eaeaea',
        textSecondary: '#a0a0b0',
        border: 'rgba(255,255,255,0.1)',
        button: '#e94560',
        buttonText: '#ffffff',
        header: '#0f0f1a',
        footer: '#0f0f1a',
        gradientStops: { stop1: '#e94560', stop2: '#0f0f1a', stop3: '#1a1a2e' }
      }
    },
    warmEarth: {
      name: 'Warm Earth',
      colors: {
        primary: '#8b4513',
        secondary: '#a0522d',
        accent: '#d2691e',
        background: '#2f1b0d',
        surface: '#3d2314',
        textPrimary: '#f5deb3',
        textSecondary: '#d2b48c',
        border: 'rgba(210,180,140,0.3)',
        button: '#8b4513',
        buttonText: '#f5deb3',
        header: 'linear-gradient(135deg,#2f1b0d 0%,#3d2314 50%,#8b4513 100%)',
        footer: '#1a0d06',
        gradientStops: { stop1: '#d2691e', stop2: '#8b4513', stop3: '#cd853f' }
      }
    },
    botanical: {
      name: 'Botanical',
      colors: {
        primary: '#2d5a27',
        secondary: '#4a7c59',
        accent: '#8fbc8f',
        background: '#0d1f0d',
        surface: '#1a2f1a',
        textPrimary: '#e8f5e9',
        textSecondary: '#a8d5a8',
        border: 'rgba(144,238,144,0.2)',
        button: '#2d5a27',
        buttonText: '#ffffff',
        header: 'linear-gradient(135deg,#0d1f0d 0%,#1a2f1a 50%,#2d5a27 100%)',
        footer: '#0a150a',
        gradientStops: { stop1: '#8fbc8f', stop2: '#2d5a27', stop3: '#98fb98' }
      }
    },
    midnight: {
      name: 'Midnight Elegance',
      colors: {
        primary: '#1a1a2e',
        secondary: '#16213e',
        accent: '#e94560',
        background: '#0f0f1a',
        surface: '#1a1a2e',
        textPrimary: '#eaeaea',
        textSecondary: '#a0a0b0',
        border: 'rgba(255,255,255,0.1)',
        button: '#e94560',
        buttonText: '#ffffff',
        header: '#0f0f1a',
        footer: '#0f0f1a',
        gradientStops: { stop1: '#e94560', stop2: '#0f0f1a', stop3: '#1a1a2e' }
      }
    }
  };

  const COLOR_FIELDS = [
    { key: 'primary', label: 'Primary Color', desc: 'Main brand color' },
    { key: 'secondary', label: 'Secondary Color', desc: 'Supporting brand color' },
    { key: 'accent', label: 'Accent Color', desc: 'Highlights and important elements' },
    { key: 'background', label: 'Background Color', desc: 'Main website background' },
    { key: 'surface', label: 'Surface Color', desc: 'Cards and containers' },
    { key: 'textPrimary', label: 'Primary Text', desc: 'Main typography color' },
    { key: 'textSecondary', label: 'Secondary Text', desc: 'Muted typography' },
    { key: 'border', label: 'Border Color', desc: 'Dividers and borders' },
    { key: 'button', label: 'Button Color', desc: 'Primary buttons' },
    { key: 'buttonText', label: 'Button Text', desc: 'Button typography' },
    { key: 'header', label: 'Header Background', desc: 'Navigation background' },
    { key: 'footer', label: 'Footer Background', desc: 'Footer background' }
  ];

  const GRADIENT_STOPS = [
    { key: 'stop1', label: 'Gradient Stop 1', desc: 'First gradient stop' },
    { key: 'stop2', label: 'Gradient Stop 2', desc: 'Second gradient stop' },
    { key: 'stop3', label: 'Gradient Stop 3', desc: 'Third gradient stop' }
  ];

  const TYPOGRAPHY_FIELDS = [
    { key: 'headingFont', label: 'Heading Font', type: 'select', options: [
      { value: "'Cormorant Garamond', serif", label: 'Cormorant Garamond (Default)' },
      { value: "'Playfair Display', serif", label: 'Playfair Display' },
      { value: "'Merriweather', serif", label: 'Merriweather' },
      { value: "'Libre Baskerville', serif", label: 'Libre Baskerville' },
      { value: "'DM Sans', sans-serif", label: 'DM Sans' },
      { value: "'Inter', sans-serif", label: 'Inter' },
      { value: "'Poppins', sans-serif", label: 'Poppins' }
    ]},
    { key: 'bodyFont', label: 'Body Font', type: 'select', options: [
      { value: "'DM Sans', sans-serif", label: 'DM Sans (Default)' },
      { value: "'Inter', sans-serif", label: 'Inter' },
      { value: "'Poppins', sans-serif", label: 'Poppins' },
      { value: "'Roboto', sans-serif", label: 'Roboto' },
      { value: "'Open Sans', sans-serif", label: 'Open Sans' }
    ]},
    { key: 'headingWeight', label: 'Heading Weight', type: 'select', options: [
      { value: 300, label: 'Light (300)' },
      { value: 400, label: 'Regular (400)' },
      { value: 500, label: 'Medium (500)' },
      { value: 600, label: 'Semi-bold (600)' },
      { value: 700, label: 'Bold (700)' }
    ]},
    { key: 'bodyWeight', label: 'Body Weight', type: 'select', options: [
      { value: 300, label: 'Light (300)' },
      { value: 400, label: 'Regular (400)' },
      { value: 500, label: 'Medium (500)' }
    ]}
  ];

  const STYLING_FIELDS = [
    { key: 'borderRadius', label: 'Border Radius', type: 'select', options: [
      { value: '4px', label: 'Sharp (4px)' },
      { value: '8px', label: 'Subtle (8px)' },
      { value: '12px', label: 'Default (12px)' },
      { value: '16px', label: 'Rounded (16px)' },
      { value: '24px', label: 'Soft (24px)' },
      { value: '999px', label: 'Pill (999px)' }
    ]},
    { key: 'buttonRadius', label: 'Button Radius', type: 'select', options: [
      { value: '4px', label: 'Sharp (4px)' },
      { value: '8px', label: 'Subtle (8px)' },
      { value: '12px', label: 'Rounded (12px)' },
      { value: '24px', label: 'Soft (24px)' },
      { value: '999px', label: 'Pill (999px - Default)' }
    ]},
    { key: 'cardRadius', label: 'Card Radius', type: 'select', options: [
      { value: '4px', label: 'Sharp (4px)' },
      { value: '8px', label: 'Subtle (8px)' },
      { value: '12px', label: 'Default (12px)' },
      { value: '16px', label: 'Rounded (16px)' },
      { value: '24px', label: 'Soft (24px)' }
    ]},
    { key: 'shadowIntensity', label: 'Shadow Intensity', type: 'select', options: [
      { value: 'none', label: 'None' },
      { value: 'subtle', label: 'Subtle' },
      { value: 'medium', label: 'Medium (Default)' },
      { value: 'strong', label: 'Strong' }
    ]},
    { key: 'containerWidth', label: 'Container Width', type: 'select', options: [
      { value: '100%', label: 'Full Width' },
      { value: '1100px', label: 'Narrow (1100px)' },
      { value: '1200px', label: 'Default (1200px)' },
      { value: '1400px', label: 'Wide (1400px)' },
      { value: '1600px', label: 'Ultra Wide (1600px)' }
    ]}
  ];

  const PRESET_THEMES_LIST = {
    original: { name: 'AstroVetro Original', icon: '🌿' },
    minimal: { name: 'Minimal Luxury', icon: '✨' },
    warmEarth: { name: 'Warm Earth', icon: '🌍' },
    botanical: { name: 'Botanical', icon: '🌿' },
    midnight: { name: 'Midnight Elegance', icon: '🌙' }
  };

  let currentTheme = null;
  let previewIframe = null;
  let isDirty = false;

  /* ─────────────────────────────────────────────────────────────────
     Theme Editor Module
     ───────────────────────────────────────────────────────────────── */

  async function loadCurrentTheme() {
    try {
      const res = await AV.api.get('/api/admin/theme');
      if (!res.success) throw new Error(res.message);
      return res.data;
    } catch (err) {
      console.error('[ThemeEditor] Failed to load theme:', err);
      return { draft: null, published: getDefaultTheme() };
    }
  }

  function getDefaultTheme() {
    return {
      name: 'AstroVetro Original',
      mode: 'custom',
      preset: 'original',
      colors: {
        primary: '#18372c',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        gradientStops: { stop1: '#d9cbb5', stop2: '#536b4e', stop3: '#f1eadc' }
      },
      typography: {
        headingFont: "'Cormorant Garamond', serif",
        bodyFont: "'DM Sans', sans-serif",
        headingWeight: 400,
        bodyWeight: 300
      },
      styling: {
        borderRadius: '12px',
        buttonRadius: '999px',
        cardRadius: '12px',
        shadowIntensity: 'medium',
        containerWidth: '1200px'
      },
      preset: 'original'
    };
  }

  function renderThemeEditor(themeData, pane) {
    const draft = themeData.draft || getDefaultTheme();
    const published = themeData.published || getDefaultTheme();
    const activeTheme = themeData.draft?.isDraft ? themeData.draft : themeData.published;

    pane.innerHTML = `
      <div class="theme-editor">
        <div class="theme-editor-header">
          <div class="theme-editor-title">
            <h2>Appearance & Theme</h2>
            <p class="muted">Customize your storefront's visual identity</p>
          </div>
          <div class="theme-editor-actions">
            <button class="btn btn-ghost" data-action="reset">Reset to Default</button>
            <button class="btn btn-ghost" data-action="preview">Preview</button>
            <button class="btn btn-light" data-action="save-draft">Save Draft</button>
            <button class="btn btn-light btn-primary" data-action="publish">Publish</button>
          </div>
        </div>

        <div class="theme-editor-content">
          <!-- Left Panel: Editor -->
          <div class="theme-editor-panel">
            <div class="theme-section">
              <h3>Preset Themes</h3>
              <div class="preset-grid" id="presetGrid">
                ${renderPresetCards()}
              </div>
            </div>

            <div class="theme-section">
              <h3>Brand Colors</h3>
              <div class="color-grid" id="colorGrid">
                ${COLOR_FIELDS.map(f => renderColorField(f, activeTheme.colors[f.key])).join('')}
              </div>
            </div>

            <div class="theme-section">
              <h3>Gradient Stops (Product Cards)</h3>
              <div class="color-grid" id="gradientGrid">
                ${GRADIENT_STOPS.map(f => renderColorField(f, activeTheme.colors.gradientStops?.[f.key])).join('')}
              </div>
            </div>

            <div class="theme-section">
              <h3>Typography</h3>
              <div class="typography-grid" id="typographyGrid">
                ${TYPOGRAPHY_FIELDS.map(f => renderTypographyField(f, activeTheme.typography?.[f.key])).join('')}
              </div>
            </div>

            <div class="theme-section">
              <h3>Styling</h3>
              <div class="styling-grid" id="stylingGrid">
                ${STYLING_FIELDS.map(f => renderStylingField(f, activeTheme.styling?.[f.key])).join('')}
              </div>
            </div>
          </div>

          <!-- Right Panel: Live Preview -->
          <div class="theme-preview-panel">
            <div class="preview-header">
              <h3>Live Preview</h3>
              <div class="preview-controls">
                <button class="btn btn-ghost btn-sm" data-preview-action="desktop">Desktop</button>
                <button class="btn btn-ghost btn-sm" data-preview-action="tablet">Tablet</button>
                <button class="btn btn-ghost btn-sm" data-preview-action="mobile">Mobile</button>
                <button class="btn btn-ghost btn-sm" data-preview-action="refresh">Refresh</button>
              </div>
            </div>
            <div class="preview-container">
              <iframe id="themePreview" src="/theme-preview" frameborder="0"></iframe>
            </div>
          </div>
        </div>
      </div>
    `;

    // Initialize event listeners
    initializeEventListeners(pane);
    initializeColorPickers();
    setupPreviewIframe();
    setupPresetSelection();
  }

  function renderPresetCards() {
    return Object.entries(PRESET_THEMES_LIST).map(([key, preset]) => `
      <button class="preset-card ${activeTheme.preset === key ? 'active' : ''}" 
              data-preset="${key}" title="${preset.name}">
        <span class="preset-icon">${preset.icon}</span>
        <span class="preset-name">${preset.name}</span>
        ${activeTheme.preset === key ? '<span class="preset-badge">Active</span>' : ''}
      </button>
    `).join('');
  }

  function renderColorField(field, value) {
    return `
      <div class="color-field">
        <label class="color-field-label">
          <span class="color-field-name">${field.label}</span>
          <span class="color-field-desc">${field.desc}</span>
        </label>
        <div class="color-input-wrapper">
          <input type="color" class="color-picker" name="colors[${field.key}]" value="${value || '#000000'}" data-field="${field.key}">
          <input type="text" class="color-hex" name="colors[${field.key}]" value="${value || '#000000'}" placeholder="#RRGGBB" maxlength="7" pattern="#[0-9A-Fa-f]{6}" data-field="${field.key}">
        </div>
      </div>
    `;
  }

  function renderTypographyField(field, value) {
    if (field.type === 'select') {
      return `
        <div class="typography-field">
          <label class="typography-field-label">
            <span class="typography-field-name">${field.label}</span>
          </label>
          <select name="typography[${field.key}]" class="typography-select" data-field="${field.key}">
            ${field.options.map(opt => `<option value="${opt.value}"${opt.value === value ? ' selected' : ''}>${opt.label}</option>`).join('')}
          </select>
        </div>
      `;
    }
    return renderColorField(field, value);
  }

  function renderStylingField(field, value) {
    if (field.type === 'select') {
      return `
        <div class="styling-field">
          <label class="styling-field-label">
            <span class="styling-field-name">${field.label}</span>
          </label>
          <select name="styling[${field.key}]" class="styling-select" data-field="${field.key}">
            ${field.options.map(opt => `<option value="${opt.value}"${opt.value === value ? ' selected' : ''}>${opt.label}</option>`).join('')}
          </select>
        </div>
      `;
    }
    return renderColorField(field, value);
  }

  function initializeEventListeners(pane) {
    // Save Draft
    pane.querySelector('[data-action="save-draft"]')?.addEventListener('click', saveDraft);
    // Publish
    pane.querySelector('[data-action="publish"]')?.addEventListener('click', publishTheme);
    // Preview
    pane.querySelector('[data-action="preview"]')?.addEventListener('click', showPreview);
    // Reset
    pane.querySelector('[data-action="reset"]')?.addEventListener('click', resetToDefault);
    // Preset selection
    pane.querySelectorAll('[data-preset]').forEach(btn => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });
    // Preview controls
    pane.querySelectorAll('[data-preview-action]').forEach(btn => {
      btn.addEventListener('click', () => setPreviewSize(btn.dataset.previewAction));
    });
    // Form inputs
    pane.querySelectorAll('input[name^="colors["], input[name^="typography["], input[name^="styling["], select[name^="typography["], select[name^="styling["]').forEach(input => {
      input.addEventListener('change', markDirty);
      input.addEventListener('input', debounce(updatePreview, 300));
    });
    // Color picker sync
    pane.querySelectorAll('.color-picker').forEach(picker => {
      picker.addEventListener('input', syncColorInput);
    });
    pane.querySelectorAll('.color-hex').forEach(input => {
      input.addEventListener('input', syncHexInput);
    });
  }

  async function saveDraft() {
    const themeData = collectFormData();
    try {
      const res = await AV.api.put('/api/admin/theme', themeData);
      if (res.success) {
        AV.toast('Draft saved successfully.', 'ok');
        isDirty = false;
      } else {
        AV.toast('Failed to save draft: ' + res.message, 'err');
      }
    } catch (err) {
      AV.toast(AV.firstErr(err), 'err');
    }
  }

  async function publishTheme() {
    if (!confirm('Publish this theme to the live storefront? This will make it visible to all visitors.')) return;
    try {
      const res = await AV.api.post('/api/admin/theme/publish', { confirm: true });
      if (res.success) {
        AV.toast('Theme published successfully!', 'ok');
        isDirty = false;
        // Reload to show published state
        const themeData = await loadCurrentTheme();
        renderThemeEditor(themeData, AV.qs('#admRoot'));
      } else {
        AV.toast('Failed to publish: ' + res.message, 'err');
      }
    } catch (err) {
      AV.toast(AV.firstErr(err), 'err');
    }
  }

  function showPreview() {
    const previewPanel = AV.qs('.theme-preview-panel');
    previewPanel.classList.toggle('open');
    if (previewPanel.classList.contains('open')) {
      refreshPreview();
    }
  }

  function setPreviewSize(size) {
    const iframe = document.getElementById('themePreview');
    const buttons = AV.qsAll('[data-preview-action]');
    buttons.forEach(btn => btn.classList.toggle('active', btn.dataset.previewAction === size));
    
    const sizes = {
      desktop: { width: '100%', height: '100%' },
      tablet: { width: '768px', height: '100%' },
      mobile: { width: '375px', height: '100%' }
    };
    const size = sizes[size] || sizes.desktop;
    iframe.style.width = size.width;
    iframe.style.maxWidth = '100%';
  }

  function refreshPreview() {
    const iframe = document.getElementById('themePreview');
    if (iframe) {
      iframe.src = iframe.src; // Reload iframe
    }
  }

  function setupPreviewIframe() {
    previewIframe = document.getElementById('themePreview');
    if (previewIframe) {
      previewIframe.onload = () => {
        // Inject current theme into preview
        injectThemeIntoPreview();
      };
    }
  }

  function injectThemeIntoPreview() {
    if (!previewIframe || !previewIframe.contentWindow) return;
    try {
      const theme = collectFormData();
      const css = generateThemeCSS(theme);
      const doc = previewIframe.contentDocument || previewIframe.contentWindow.document;
      let style = doc.getElementById('theme-preview-styles');
      if (!style) {
        style = doc.createElement('style');
        style.id = 'theme-preview-styles';
        doc.head.appendChild(style);
      }
      style.textContent = css;
    } catch (err) {
      console.warn('[ThemeEditor] Could not inject preview theme:', err);
    }
  }

  function generateThemeCSS(theme) {
    const colors = theme.colors || {};
    const typography = theme.typography || {};
    const styling = theme.styling || {};
    
    let css = ':root {\n';
    Object.entries(colors).forEach(([key, value]) => {
      if (value) css += `  --color-${kebabCase(key)}: ${value};\n`;
    });
    if (colors.gradientStops) {
      Object.entries(colors.gradientStops).forEach(([key, value]) => {
        if (value) css += `  --gradient-${kebabCase(key)}: ${value};\n`;
      });
    }
    if (typography.headingFont) css += `  --font-display: ${typography.headingFont};\n`;
    if (typography.bodyFont) css += `  --font-body: ${typography.bodyFont};\n`;
    if (typography.headingWeight) css += `  --font-weight-heading: ${typography.headingWeight};\n`;
    if (typography.bodyWeight) css += `  --font-weight-body: ${typography.bodyWeight};\n`;
    if (styling.borderRadius) css += `  --radius-card: ${styling.borderRadius};\n`;
    if (styling.buttonRadius) css += `  --radius-pill: ${styling.buttonRadius};\n`;
    if (styling.cardRadius) css += `  --radius-card: ${styling.cardRadius};\n`;
    if (styling.shadowIntensity) {
      const shadows = { none: 'none', subtle: '0 2px 8px rgba(0,0,0,0.08)', medium: '0 10px 30px rgba(0,0,0,0.12)', strong: '0 20px 40px rgba(0,0,0,0.16)' };
      css += `  --shadow-card: ${shadows[styling.shadowIntensity] || '0 10px 30px rgba(0,0,0,0.12)'};\n`;
    }
    if (styling.containerWidth) css += `  --container-max-width: ${styling.containerWidth};\n`;
    css += '}';
    return css;
  }

  function kebabCase(str) {
    return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  }

  function collectFormData() {
    const colors = {};
    const typography = {};
    const styling = {};
    let preset = 'custom';

    // Get preset
    const activePreset = AV.qs('.preset-card.active');
    if (activePreset) preset = activePreset.dataset.preset;

    // Collect colors
    document.querySelectorAll('input[name^="colors["]').forEach(input => {
      const key = input.name.match(/colors\[(.+)\]/)[1];
      colors[key] = input.value;
    });

    // Collect typography
    document.querySelectorAll('select[name^="typography["], input[name^="typography["]').forEach(input => {
      const key = input.name.match(/typography\[(.+)\]/)[1];
      typography[key] = input.value;
    });

    // Collect styling
    document.querySelectorAll('select[name^="styling["]').forEach(input => {
      const key = input.name.match(/styling\[(.+)\]/)[1];
      styling[key] = input.value;
    });

    return {
      name: 'Custom Theme',
      mode: 'custom',
      preset,
      colors,
      typography,
      styling,
      isDraft: true
    };
  }

  function applyPreset(presetKey) {
    const preset = PRESET_THEMES[presetKey];
    if (!preset) return;

    // Update UI
    document.querySelectorAll('.preset-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === presetKey);
    });

    // Update form fields
    Object.entries(preset.colors).forEach(([key, value]) => {
      const colorPicker = document.querySelector(`input[name="colors[${key}]"].color-picker`);
      const hexInput = document.querySelector(`input[name="colors[${key}]"].color-hex`);
      if (colorPicker) colorPicker.value = value;
      if (hexInput) hexInput.value = value;
    });

    // Update typography
    Object.entries(preset.typography || {}).forEach(([key, value]) => {
      const select = document.querySelector(`select[name="typography[${key}]"]`);
      if (select) select.value = value;
    });

    // Update styling
    Object.entries(preset.styling || {}).forEach(([key, value]) => {
      const select = document.querySelector(`select[name="styling[${key}]"]`);
      if (select) select.value = value;
    });

    // Update preset buttons
    document.querySelectorAll('.preset-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === presetKey);
    });

    markDirty();
    updatePreview();
  }

  function markDirty() {
    isDirty = true;
    const publishBtn = AV.qs('[data-action="publish"]');
    if (publishBtn) publishBtn.classList.add('dirty');
  }

  function updatePreview() {
    if (!previewIframe || !previewIframe.contentWindow) return;
    injectThemeIntoPreview(collectFormData());
  }

  function injectThemeIntoPreview(theme) {
    if (!previewIframe || !previewIframe.contentWindow) return;
    try {
      const css = generateThemeCSS(theme);
      const doc = previewIframe.contentDocument || previewIframe.contentWindow.document;
      let style = doc.getElementById('theme-preview-styles');
      if (!style) {
        style = doc.createElement('style');
        style.id = 'theme-preview-styles';
        doc.head.appendChild(style);
      }
      style.textContent = generateThemeCSS(theme);
    } catch (err) {
      console.warn('[ThemeEditor] Could not inject preview theme:', err);
    }
  }

  function generateThemeCSS(theme) {
    // Same as in theme.js applyTheme but returns CSS string
    const colors = theme.colors || {};
    const typography = theme.typography || {};
    const styling = theme.styling || {};

    let css = ':root {\n';
    Object.entries(colors).forEach(([key, value]) => {
      if (value && key !== 'gradientStops') css += `  --color-${kebabCase(key)}: ${value};\n`;
    });
    if (colors.gradientStops) {
      Object.entries(colors.gradientStops).forEach(([key, value]) => {
        if (value) css += `  --gradient-${kebabCase(key)}: ${value};\n`;
      });
    }
    if (typography.headingFont) css += `  --font-display: ${typography.headingFont};\n`;
    if (typography.bodyFont) css += `  --font-body: ${typography.bodyFont};\n`;
    if (typography.headingWeight) css += `  --font-weight-heading: ${typography.headingWeight};\n`;
    if (typography.bodyWeight) css += `  --font-weight-body: ${typography.bodyWeight};\n`;
    if (styling.borderRadius) css += `  --radius-card: ${styling.borderRadius};\n`;
    if (styling.buttonRadius) css += `  --radius-pill: ${styling.buttonRadius};\n`;
    if (styling.cardRadius) css += `  --radius-card: ${styling.cardRadius};\n`;
    if (styling.shadowIntensity) {
      const shadows = { none: 'none', subtle: '0 2px 8px rgba(0,0,0,0.08)', medium: '0 10px 30px rgba(0,0,0,0.12)', strong: '0 20px 40px rgba(0,0,0,0.16)' };
      css += `  --shadow-card: ${shadows[styling.shadowIntensity] || '0 10px 30px rgba(0,0,0,0.12')};\n`;
    }
    if (styling.containerWidth) css += `  --container-max-width: ${styling.containerWidth};\n`;
    css += '}';
    return css;
  }

  function kebabCase(str) {
    return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
  }

  function debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function syncColorInput(e) {
    const hexInput = e.target.parentElement.querySelector('.color-hex');
    if (hexInput) hexInput.value = e.target.value;
    markDirty();
    updatePreview();
  }

  function syncHexInput(e) {
    const colorPicker = e.target.parentElement.querySelector('.color-picker');
    if (colorPicker && /^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
      colorPicker.value = e.target.value;
      markDirty();
      updatePreview();
    }
  }

  function resetToDefault() {
    if (!confirm('Reset all theme settings to AstroVetro Original? This cannot be undone.')) return;
    const defaultTheme = getDefaultTheme();
    // Update all form fields with default values
    // ... implementation
    markDirty();
    updatePreview();
  }

  // Expose module
  AV.themeEditor = {
    init: (pane) => {
      loadCurrentTheme().then(themeData => {
        renderThemeEditor(themeData, pane);
      });
    }
  };
})();
```

---

## 6. Live Preview System

### 6.1 Preview Page (`public/theme-preview.html`)

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#17221d">
<title>Theme Preview — Astro Vetro</title>
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/assets/app.css">
<style>
  /* Preview-specific styles */
  #preview-root {
    min-height: 100vh;
  }
  .preview-toolbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    background: var(--deep);
    border-bottom: 1px solid var(--line);
    padding: 12px 24px;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  .preview-toolbar h3 { margin: 0; font-size: 14px; }
  .preview-toolbar .spacer { flex: 1; }
  .preview-toolbar .btn { font-size: 12px; padding: 6px 12px; }
  #preview-content {
    padding-top: 60px;
    min-height: calc(100vh - 60px);
  }
</style>
</head>
<body>
<div class="preview-toolbar">
  <h3>Theme Preview</h3>
  <div class="spacer"></div>
  <div class="preview-device-selector">
    <button class="btn btn-ghost btn-sm" data-device="desktop" title="Desktop">🖥️</button>
    <button class="btn btn-ghost btn-sm" data-device="tablet" title="Tablet">📱</button>
    <button class="btn btn-ghost btn-sm" data-device="mobile" title="Mobile">📱</button>
  </div>
  <span class="preview-status muted">Loading theme...</span>
</div>

<main id="preview-content">
  <div id="preview-root"></div>
</main>

<script src="/assets/api.js"></script>
<script src="/assets/store.js"></script>
<script>
  // Theme Preview Loader
  (async function() {
    const statusEl = document.querySelector('.preview-status');
    const root = document.getElementById('preview-root');
    
    try {
      // Load theme from API
      const res = await fetch('/api/public/theme', { credentials: 'include' });
      const data = await res.json();
      
      if (!data.success || !data.data) {
        throw new Error('Failed to load theme');
      }
      
      const theme = data.data;
      
      // Apply theme to document
      applyTheme(theme);
      
      // Load the actual storefront content into preview
      // We'll load the home page content via fetch and inject it
      const homeRes = await fetch('/home.html');
      const html = await homeRes.text();
      
      // Extract body content
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, 'text/html');
      const bodyContent = doc.body.innerHTML;
      
      // Inject into preview root
      document.getElementById('preview-root').innerHTML = bodyContent;
      
      // Re-initialize store.js for the preview
      if (window.AV && window.AV.boot) {
        window.AV.boot({ chrome: false });
      }
      
      document.querySelector('.preview-status').textContent = 'Theme loaded';
      
    } catch (err) {
      console.error('[Preview] Failed to load:', err);
      document.querySelector('.preview-status').textContent = 'Failed to load preview';
      document.querySelector('.preview-status').classList.add('error');
    }
    
    function applyTheme(theme) {
      const root = document.documentElement;
      const colors = theme.colors || {};
      const typography = theme.typography || {};
      const styling = theme.styling || {};
      
      Object.entries(colors).forEach(([key, value]) => {
        if (value && key !== 'gradientStops') {
          document.documentElement.style.setProperty(`--color-${key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`, value);
        }
      }
      
      if (colors.gradientStops) {
        Object.entries(colors.gradientStops).forEach(([key, value]) => {
          if (value) document.documentElement.style.setProperty(`--gradient-${key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`, value);
        }
      }
      
      // Typography
      if (theme.typography?.headingFont) document.documentElement.style.setProperty('--font-display', theme.typography.headingFont);
      if (theme.typography?.bodyFont) document.documentElement.style.setProperty('--font-body', theme.typography.bodyFont);
      
      // Styling
      if (theme.styling?.borderRadius) document.documentElement.style.setProperty('--radius-card', theme.styling.borderRadius);
      if (theme.styling?.buttonRadius) document.documentElement.style.setProperty('--radius-pill', theme.styling.buttonRadius);
      if (theme.styling?.cardRadius) document.documentElement.style.setProperty('--radius-card', theme.styling.cardRadius);
      if (theme.styling?.shadowIntensity) {
        const shadows = { none: 'none', subtle: '0 2px 8px rgba(0,0,0,0.08)', medium: '0 10px 30px rgba(0,0,0,0.12)', strong: '0 20px 40px rgba(0,0,0,0.16)' };
        document.documentElement.style.setProperty('--shadow-card', shadows[theme.styling.shadowIntensity] || '0 10px 30px rgba(0,0,0,0.12)');
      }
      if (theme.styling?.containerWidth) document.documentElement.style.setProperty('--container-max-width', theme.styling.containerWidth);
    }
    
    // Device selector
    document.querySelectorAll('[data-device]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-device]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const device = btn.dataset.device;
        const content = document.getElementById('preview-root');
        if (device === 'mobile') content.style.maxWidth = '375px';
        else if (device === 'tablet') content.style.maxWidth = '768px';
        else content.style.maxWidth = '100%';
        content.style.margin = '0 auto';
      });
    });
  })();
</script>
</body>
</html>
```

---

## 7. Database Migration

### 7.1 Migration Script

```javascript
// src/db/migrations/001_add_theme_configuration.js
const mongoose = require('mongoose');
const { ThemeConfiguration } = require('../models/ThemeConfiguration');
const { DEFAULT_THEME } = require('../config/defaultTheme');

async function up() {
  // Create ThemeConfiguration collection with indexes
  await ThemeConfiguration.createIndexes();
  
  // Insert default theme if not exists
  const existing = await ThemeConfiguration.findOne({ preset: 'original', isActive: true });
  if (!existing) {
    await ThemeConfiguration.create({
      ...DEFAULT_THEME,
      isActive: true,
      isDraft: false,
      name: 'AstroVetro Original',
      preset: 'original'
    });
    console.log('[Migration] Created default theme configuration');
  }
  
  // Create preset themes
  const presets = [
    { preset: 'minimal', name: 'Minimal Luxury' },
    { preset: 'warmEarth', name: 'Warm Earth' },
    { preset: 'botanical', name: 'Botanical' },
    { preset: 'midnight', name: 'Midnight Elegance' }
  ];
  
  for (const preset of presets) {
    const existing = await ThemeConfiguration.findOne({ preset: preset.preset });
    if (!existing) {
      // Create preset theme (implementation would use preset definitions)
      console.log(`[Migration] Would create preset: ${preset.name}`);
    }
  }
  
  console.log('[Migration] Theme configuration migration complete');
}

async function down() {
  await ThemeConfiguration.deleteMany({});
  console.log('[Migration] Theme configuration rolled back');
}

if (require.main === module) {
  require('dotenv/config');
  const { connectDB } = require('../db/connect');
  await connectDB();
  await up();
  await mongoose.disconnect();
}
```

---

## 7. API Controller Implementation

### 7.1 Theme Controller (`src/controllers/themeController.js`)

```javascript
/* -------------------------------------------------------------------------
   Theme Controller - Theme management endpoints
   ------------------------------------------------------------------------- */

import { ThemeConfiguration } from '../models/ThemeConfiguration.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordSecurityEvent } from '../services/auditService.js';

/**
 * GET /api/admin/theme
 * Get current theme (draft + published)
 */
export const getTheme = asyncHandler(async (req, res) => {
  const [draft, published] = await Promise.all([
    ThemeConfiguration.findOne({ isDraft: true }).lean(),
    ThemeConfiguration.findOne({ isActive: true, isDraft: false }).lean()
  ]);

  return res.json({
    success: true,
    data: {
      draft: draft ? {
        ...draft,
        id: draft._id.toString(),
        updatedBy: draft.updatedBy ? draft.updatedBy.toString() : null
      } : null,
      published: published ? {
        ...published,
        id: published._id.toString(),
        updatedBy: published.updatedBy ? published.updatedBy.toString() : null
      } : null
    }
  });
});

/**
 * PUT /api/admin/theme
 * Save draft theme
 */
export const saveDraft = asyncHandler(async (req, res) => {
  const themeData = req.body;
  
  // Validate theme data
  const validation = validateThemeData(themeData);
  if (!validation.valid) {
    throw ApiError.badRequest(validation.message);
  }

  // Upsert draft
  const theme = await ThemeConfiguration.findOneAndUpdate(
    { isDraft: true },
    {
      ...themeData,
      isDraft: true,
      isActive: false,
      updatedBy: req.user._id,
      updatedAt: new Date()
    },
    { upsert: true, new: true, runValidators: true }
  );

  await recordSecurityEvent({
    action: 'theme.draft_saved',
    user: req.user,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    success: true,
    details: { themeId: theme._id.toString() }
  });

  return res.json({
    success: true,
    data: {
      ...theme.toObject(),
      id: theme._id.toString(),
      updatedBy: theme.updatedBy?.toString()
    },
    message: 'Draft saved successfully'
  });
});

/**
 * POST /api/admin/theme/publish
 * Publish draft as active theme
 */
export const publishTheme = asyncHandler(async (req, res) => {
  const { confirm } = req.body;
  if (!confirm) {
    throw ApiError.badRequest('Confirmation required');
  }

  const draft = await ThemeConfiguration.findOne({ isDraft: true });
  if (!draft) {
    throw ApiError.notFound('No draft theme to publish');
  }

  // Validate before publishing
  const validation = validateThemeData(draft.toObject());
  if (!validation.valid) {
    throw ApiError.badRequest('Cannot publish invalid theme: ' + validation.message);
  }

  // Deactivate current active theme
  await ThemeConfiguration.updateMany(
    { isActive: true },
    { $set: { isActive: false, isDraft: false } }
  );

  // Publish draft
  draft.isDraft = false;
  draft.isActive = true;
  draft.isActive = true;
  draft.updatedBy = req.user._id;
  draft.updatedAt = new Date();
  await draft.save();

  await recordSecurityEvent({
    action: 'theme.published',
    user: req.user,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    success: true,
    details: { themeId: draft._id.toString(), themeName: draft.name }
  });

  return res.json({
    success: true,
    data: {
      ...draft.toObject(),
      id: draft._id.toString(),
      updatedBy: draft.updatedBy?.toString()
    },
    message: 'Theme published successfully'
  });
}

/**
 * POST /api/admin/theme/preview
 * Generate preview CSS for a theme
 */
export const previewTheme = asyncHandler(async (req, res) => {
  const { theme } = req.body;
  
  if (!theme) {
    throw ApiError.badRequest('Theme data required');
  }

  const validation = validateThemeData(theme);
  if (!validation.valid) {
    throw ApiError.badRequest('Invalid theme data: ' + validation.message);
  }

  const css = generateThemeCSS(theme);

  return res.json({
    success: true,
    data: {
      css,
      previewToken: generatePreviewToken(theme)
    }
  });
}

/**
 * POST /api/admin/theme/reset
 * Reset to default theme
 */
export const resetTheme = asyncHandler(async (req, res) => {
  const { confirm } = req.body;
  if (!confirm) {
    throw ApiError.badRequest('Confirmation required');
  }

  // Reset draft to default
  const defaultTheme = getDefaultTheme();
  const theme = await ThemeConfiguration.findOneAndUpdate(
    { isDraft: true },
    { ...getDefaultTheme(), isDraft: true, isActive: false, updatedBy: req.user._id, updatedAt: new Date() },
    { upsert: true, new: true, runValidators: true }
  );

  return res.json({
    success: true,
    data: { ...theme.toObject(), id: theme._id.toString() },
    message: 'Theme reset to default'
  });
}

/**
 * GET /api/admin/theme/history
 * Get theme history
 */
export const getThemeHistory = asyncHandler(async (req, res) => {
  const themes = await ThemeConfiguration.find()
    .sort({ updatedAt: -1 })
    .limit(20)
    .lean();

  return res.json({
    success: true,
    data: themes.map(t => ({
      id: t._id.toString(),
      name: t.name,
      preset: t.preset,
      isActive: t.isActive,
      isDraft: t.isDraft,
      updatedAt: t.updatedAt,
      updatedBy: t.updatedBy?.toString()
    })
  });
});

/**
 * GET /api/public/theme
 * Public theme endpoint for storefront
 */
export const getPublicTheme = asyncHandler(async (req, res) => {
  const theme = await ThemeConfiguration.findOne({ isActive: true, isDraft: false }).lean();
  
  if (!theme) {
    // Return default theme if none published
    return res.json({
      success: true,
      data: getDefaultTheme(),
      meta: { provider: 'mongo', database: true }
    });
  }

  return res.json({
    success: true,
    data: {
      ...theme,
      id: theme._id.toString()
    },
    meta: { provider: 'mongo', database: true }
  });
});

/* ─────────────────────────────────────────────────────────────────
   Validation & Helpers
   ───────────────────────────────────────────────────────────────── */

const REQUIRED_COLOR_FIELDS = [
  'primary', 'secondary', 'accent', 'background', 'surface',
  'textPrimary', 'textSecondary', 'border', 'button', 'buttonText',
  'header', 'footer'
];

const VALID_PRESETS = ['original', 'minimal', 'warm-earth', 'botanical', 'midnight', 'custom'];
const VALID_MODES = ['light', 'dark', 'custom'];
const VALID_SHADOW_INTENSITIES = ['none', 'subtle', 'medium', 'strong'];

function validateThemeData(theme) {
  if (!theme) return { valid: false, message: 'Theme data is required' };

  // Validate name
  if (!theme.name || theme.name.trim().length < 1) {
    return { valid: false, message: 'Theme name is required' };
  }
  if (theme.name.length > 100) {
    return { valid: false, message: 'Theme name too long (max 100 characters)' };
  }

  // Validate mode
  if (theme.mode && !VALID_MODES.includes(theme.mode)) {
    return { valid: false, message: 'Invalid mode' };
  }

  // Validate preset
  if (theme.preset && !VALID_PRESETS.includes(theme.preset)) {
    return { valid: false, message: 'Invalid preset' };
  }

  // Validate colors
  if (!theme.colors) {
    return { valid: false, message: 'Colors are required' };
  }

  for (const field of REQUIRED_COLOR_FIELDS) {
    if (!theme.colors[field]) {
      return { valid: false, message: `Missing required color: ${field}` };
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(theme.colors[field])) {
      return { valid: false, message: `Invalid color format for ${field}: must be #RRGGBB` };
    }
  }

  // Validate gradient stops
  if (theme.colors.gradientStops) {
    for (const [key, value] of Object.entries(theme.colors.gradientStops)) {
      if (value && !/^#[0-9A-Fa-f]{6}$/.test(value)) {
        return { valid: false, message: `Invalid gradient stop ${key}: must be #RRGGBB` };
      }
    }
  }

  // Validate typography
  if (theme.typography) {
    if (theme.typography.headingFont && theme.typography.headingFont.length > 200) {
      return { valid: false, message: 'Heading font name too long' };
    }
    if (theme.typography.bodyFont && theme.typography.bodyFont.length > 200) {
      return { valid: false, message: 'Body font name too long' };
    }
    if (theme.typography.headingWeight && ![300, 400, 500, 600, 700].includes(theme.typography.headingWeight)) {
      return { valid: false, message: 'Invalid heading weight' };
    }
    if (theme.typography.bodyWeight && ![300, 400, 500].includes(theme.typography.bodyWeight)) {
      return { valid: false, message: 'Invalid body weight' };
    }
  }

  // Validate styling
  if (theme.styling) {
    if (theme.styling.shadowIntensity && !['none', 'subtle', 'medium', 'strong'].includes(theme.styling.shadowIntensity)) {
      return { valid: false, message: 'Invalid shadow intensity' };
    }
  }

  // Validate preset
  if (theme.preset && !['original', 'minimal', 'warm-earth', 'botanical', 'midnight', 'custom'].includes(theme.preset)) {
    return { valid: false, message: 'Invalid preset' };
  }

  return { valid: true };
}

/* ─────────────────────────────────────────────────────────────────
   Theme CSS Generation
   ───────────────────────────────────────────────────────────────── */

function generateThemeCSS(theme) {
  const colors = theme.colors || {};
  const typography = theme.typography || {};
  const styling = theme.styling || {};

  let css = ':root {\n';

  // Colors
  Object.entries(colors || {}).forEach(([key, value]) => {
    if (value && key !== 'gradientStops') {
      css += `  --color-${kebabCase(key)}: ${value};\n`;
    }
  });

  // Gradient stops
  if (colors.gradientStops) {
    Object.entries(colors.gradientStops).forEach(([key, value]) => {
      if (value) {
        css += `  --gradient-${kebabCase(key)}: ${value};\n`;
      }
    });
  }

  // Typography
  if (typography.headingFont) css += `  --font-display: ${typography.headingFont};\n`;
  if (typography.bodyFont) css += `  --font-body: ${typography.bodyFont};\n`;
  if (typography.headingWeight) css += `  --font-weight-heading: ${typography.headingWeight};\n`;
  if (typography.bodyWeight) css += `  --font-weight-body: ${typography.bodyWeight};\n`;

  // Styling
  if (styling.borderRadius) css += `  --radius-card: ${styling.borderRadius};\n`;
  if (styling.buttonRadius) css += `  --radius-pill: ${styling.buttonRadius};\n`;
  if (styling.cardRadius) css += `  --radius-card: ${styling.cardRadius};\n`;
  if (styling.shadowIntensity) {
    const shadows = {
      none: 'none',
      subtle: '0 2px 8px rgba(0,0,0,0.08)',
      medium: '0 10px 30px rgba(0,0,0,0.12)',
      strong: '0 20px 40px rgba(0,0,0,0.16)'
    };
    css += `  --shadow-card: ${shadows[styling.shadowIntensity] || '0 10px 30px rgba(0,0,0,0.12')};\n`;
  }
  if (styling.containerWidth) css += `  --container-max-width: ${styling.containerWidth};\n`;

  css += '}';
  return css;
}

function kebabCase(str) {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

function getDefaultTheme() {
  return {
    name: 'AstroVetro Original',
    mode: 'custom',
    preset: 'original',
    isDraft: true,
    isActive: false,
    colors: {
      primary: '#18372c',
      secondary: '#536b4e',
      accent: '#87947b',
      background: '#10261f',
      surface: '#18372c',
      textPrimary: '#faf8f1',
      textSecondary: '#87947b',
      border: 'rgba(217,203,181,0.24)',
      button: '#18372c',
      buttonText: '#faf8f1',
      header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
      footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
      gradientStops: { stop1: '#d9cbb5', stop2: '#536b4e', stop3: '#f1eadc' }
    },
    typography: {
      headingFont: "'Cormorant Garamond', serif",
      bodyFont: "'DM Sans', sans-serif",
      headingWeight: 400,
      bodyWeight: 300
    },
    styling: {
      borderRadius: '12px',
      buttonRadius: '999px',
      cardRadius: '12px',
      shadowIntensity: 'medium',
      containerWidth: '1200px'
    },
    preset: 'original'
  };
}

function generatePreviewToken(theme) {
  // Simple token for preview iframe
  return Buffer.from(JSON.stringify({ theme: theme.name, ts: Date.now() })).toString('base64');
}

export default {
  getTheme,
  saveDraft,
  publishTheme,
  previewTheme,
  resetTheme,
  getThemeHistory,
  getPublicTheme
};
```

---

## 8. Theme Routes (`src/routes/theme.js`)

```javascript
/* -------------------------------------------------------------------------
   Theme Routes
   ------------------------------------------------------------------------- */

import { Router } from 'express';
import * as ctrl from '../controllers/themeController.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';

const router = Router();

/* Admin theme endpoints - all require admin auth */
router.use(requireAdmin);

/* Theme CRUD */
router.get('/', ctrl.getTheme);
router.put('/', ctrl.saveDraft);
router.post('/publish', ctrl.publishTheme);
router.post('/preview', ctrl.previewTheme);
router.post('/reset', ctrl.resetTheme);
router.get('/history', ctrl.getThemeHistory);

/* Public theme endpoint (no auth required) */
router.get('/public', ctrl.getPublicTheme);

export default router;
```

---

## 9. Admin Integration

### 9.1 Add Theme Module to Admin (`public/admin.html`)

```html
<!-- In admin.html, add theme module script -->
<script src="/assets/api.js"></script>
<script src="/assets/store.js"></script>
<script src="/assets/admin.js"></script>
<script src="/assets/theme-editor.js"></script>
```

### 9.2 Add Theme to Admin Sidebar (`src/controllers/adminController.js`)

```javascript
// In the MODULES array in adminController.js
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
  { id: 'theme', label: 'Appearance & Theme', fn: theme },  // ADD THIS
];
```

### 9.3 Add Theme Module Export (`src/controllers/adminController.js`)

```javascript
// In adminController.js, add theme import
import * as themeCtrl from './themeController.js';

// In the MODULES array, add theme module
// Then add the theme function export
export const theme = asyncHandler(async (req, res) => {
  // This will be handled by the theme editor module
  // The actual rendering is done in theme-editor.js
  // This endpoint just serves the admin page with theme editor
  // The actual rendering happens client-side via theme-editor.js
});
```

Actually, since the theme editor is client-side rendered, we just need to add the module to the admin sidebar. The `theme` function can be a simple placeholder:

```javascript
// In adminController.js - add at the end
export const theme = asyncHandler(async (req, res) => {
  // This is handled client-side by theme-editor.js
  // The module just needs to be registered in the MODULES array
  // The actual rendering happens in theme-editor.js
});
```

---

## 10. Storefront Integration

### 10.1 Updated `store.js` - Theme Loading

```javascript
// In store.js, add theme loading to boot process
AV.boot = (opts = {}) => {
  mount(opts.chrome);
  revealAll();
  hydrate();
  
  // Load theme
  if (AV.theme && AV.theme.load) {
    AV.theme.load().then(theme => {
      AV.theme.apply(theme);
      // Update gradient classes for product cards
      updateGradientClasses();
    }).catch(err => {
      console.warn('[Theme] Failed to load:', err);
    });
  };
}

function updateGradientClasses() {
  // Update product card gradient classes based on current theme
  const theme = AV.theme?.getCurrent?.();
  if (theme?.colors?.gradientStops) {
    const root = document.documentElement;
    if (theme.colors.gradientStops.stop1) root.style.setProperty('--gradient-stop-1', theme.colors.gradientStops.stop1);
    if (theme.colors.gradientStops.stop2) root.style.setProperty('--gradient-stop-2', theme.colors.gradientStops.stop2);
    if (theme.colors.gradientStops.stop3) root.style.setProperty('--gradient-stop-3', theme.colors.gradientStops.stop3);
  }
}
```

---

## 11. Preset Themes Definition

### 11.1 Preset Theme Definitions

```javascript
// src/config/presetThemes.js
const PRESET_THEMES = {
  original: {
    name: 'AstroVetro Original',
    preset: 'original',
    colors: {
      primary: '#18372c',
      secondary: '#536b4e',
      accent: '#87947b',
      background: '#10261f',
      surface: '#18372c',
      textPrimary: '#faf8f1',
      textSecondary: '#87947b',
      border: 'rgba(217,203,181,0.24)',
      button: '#18372c',
      buttonText: '#faf8f1',
      header: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
      footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
      gradientStops: { stop1: '#d9cbb5', stop2: '#536b4e', stop3: '#f1eadc' }
    },
    typography: {
      headingFont: "'Cormorant Garamond', serif",
      bodyFont: "'DM Sans', sans-serif",
      headingWeight: 400,
      bodyWeight: 300
    },
    styling: {
      borderRadius: '12px',
      buttonRadius: '999px',
      cardRadius: '12px',
      shadowIntensity: 'medium',
      containerWidth: '1200px'
    }
  },
  minimal: {
    name: 'Minimal Luxury',
    preset: 'minimal',
    colors: {
      primary: '#1a1a2e',
      secondary: '#16213e',
      accent: '#e94560',
      background: '#0f0f1a',
      surface: '#1a1a2e',
      textPrimary: '#eaeaea',
      textSecondary: '#a0a0b0',
      border: 'rgba(255,255,255,0.1)',
      button: '#e94560',
      buttonText: '#ffffff',
      header: '#0f0f1a',
      footer: '#0f0f1a',
      gradientStops: { stop1: '#e94560', stop2: '#0f0f1a', stop3: '#1a1a2e' }
    },
    typography: {
      headingFont: "'Playfair Display', serif",
      bodyFont: "'Inter', sans-serif",
      headingWeight: 500,
      bodyWeight: 400
    },
    styling: {
      borderRadius: '8px',
      buttonRadius: '8px',
      cardRadius: '8px',
      shadowIntensity: 'subtle',
      containerWidth: '1100px'
    }
  },
  warmEarth: {
    name: 'Warm Earth',
    preset: 'warm-earth',
    colors: {
      primary: '#8b4513',
      secondary: '#a0522d',
      accent: '#d2691e',
      background: '#2f1b0d',
      surface: '#3d2314',
      textPrimary: '#f5deb3',
      textSecondary: '#d2b48c',
      border: 'rgba(210,180,140,0.3)',
      button: '#8b4513',
      buttonText: '#f5deb3',
      header: 'linear-gradient(135deg,#2f1b0d 0%,#3d2314 50%,#8b4513 100%)',
      footer: '#1a0d06',
      gradientStops: { stop1: '#d2691e', stop2: '#8b4513', stop3: '#cd853f' }
    },
    typography: {
      headingFont: "'Merriweather', serif",
      bodyFont: "'Open Sans', sans-serif",
      headingWeight: 500,
      bodyWeight: 400
    },
    styling: {
      borderRadius: '16px',
      buttonRadius: '24px',
      cardRadius: '16px',
      shadowIntensity: 'subtle',
      containerWidth: '1200px'
    }
  },
  botanical: {
    name: 'Botanical',
    preset: 'botanical',
    colors: {
      primary: '#2d5a27',
      secondary: '#4a7c59',
      accent: '#8fbc8f',
      background: '#0d1f0d',
      surface: '#1a2f1a',
      textPrimary: '#e8f5e9',
      textSecondary: '#a8d5a8',
      border: 'rgba(144,238,144,0.2)',
      button: '#2d5a27',
      buttonText: '#ffffff',
      header: 'linear-gradient(135deg,#0d1f0d 0%,#1a2f1a 50%,#2d5a27 100%)',
      footer: '#0a150a',
      gradientStops: { stop1: '#8fbc8f', stop2: '#2d5a27', stop3: '#98fb98' }
    },
    typography: {
      headingFont: "'Libre Baskerville', serif",
      bodyFont: "'Open Sans', sans-serif",
      headingWeight: 400,
      bodyWeight: 400
    },
    styling: {
      borderRadius: '16px',
      buttonRadius: '24px',
      cardRadius: '16px',
      shadowIntensity: 'subtle',
      containerWidth: '1100px'
    }
  },
  midnight: {
    name: 'Midnight Elegance',
    preset: 'midnight',
    colors: {
      primary: '#1a1a2e',
      secondary: '#16213e',
      accent: '#e94560',
      background: '#0f0f1a',
      surface: '#1a1a2e',
      textPrimary: '#eaeaea',
      textSecondary: '#a0a0b0',
      border: 'rgba(255,255,255,0.1)',
      button: '#e94560',
      buttonText: '#ffffff',
      header: '#0f0f1a',
      footer: '#0f0f1a',
      gradientStops: { stop1: '#e94560', stop2: '#0f0f1a', stop3: '#1a1a2e' }
    },
    typography: {
      headingFont: "'Playfair Display', serif",
      bodyFont: "'Inter', sans-serif",
      headingWeight: 500,
      bodyWeight: 400
    },
    styling: {
      borderRadius: '8px',
      buttonRadius: '8px',
      cardRadius: '8px',
      shadowIntensity: 'strong',
      containerWidth: '1100px'
    }
  }
};

module.exports = { PRESET_THEMES };
```

---

## 12. Testing Strategy

### 14.1 Unit Tests

```javascript
// tests/theme-configuration.test.mjs
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { ThemeConfiguration } from '../src/models/ThemeConfiguration.js';
import { validateThemeData } from '../src/controllers/themeController.js';

describe('Theme Configuration', () => {
  before(async () => {
    await mongoose.connect('mongodb://localhost:27017/astrovetro_test');
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('should create a valid theme configuration', async () => {
    const theme = await ThemeConfiguration.create({
      name: 'Test Theme',
      mode: 'custom',
      preset: 'custom',
      colors: {
        primary: '#18372c',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: '#18372c',
        footer: '#18372c'
      }
    });
    
    assert.ok(theme._id);
    assert.strictEqual(theme.name, 'Test Theme');
  });

  it('should reject invalid color format', async () => {
    try {
      await ThemeConfiguration.create({
        name: 'Invalid Theme',
        colors: {
          primary: 'invalid-color',
          secondary: '#536b4e',
          accent: '#87947b',
          background: '#10261f',
          surface: '#18372c',
          textPrimary: '#faf8f1',
          textSecondary: '#87947b',
          border: 'rgba(217,203,181,0.24)',
          button: '#18372c',
          buttonText: '#faf8f1',
          header: '#18372c',
          footer: '#18372c'
        }
      });
      assert.fail('Should have thrown validation error');
    } catch (err) {
      assert.ok(err.message.includes('Invalid color format'));
    }
  });

  it('should validate theme data correctly', () => {
    const validTheme = {
      name: 'Valid Theme',
      colors: {
        primary: '#18372c',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: '#18372c',
        footer: '#18372c'
      }
    };
    
    const result = validateThemeData(validTheme);
    assert.strictEqual(result.valid, true);
  });

  it('should reject invalid color format', () => {
    const invalidTheme = {
      name: 'Invalid Theme',
      colors: {
        primary: 'invalid-color',
        secondary: '#536b4e',
        accent: '#87947b',
        background: '#10261f',
        surface: '#18372c',
        textPrimary: '#faf8f1',
        textSecondary: '#87947b',
        border: 'rgba(217,203,181,0.24)',
        button: '#18372c',
        buttonText: '#faf8f1',
        header: '#18372c',
        footer: '#18372c'
      }
    };
    
    const result = validateThemeData(invalidTheme);
    assert.strictEqual(result.valid, false);
    assert.ok(result.message.includes('Invalid color format'));
  });
});
```

---

## 15. Deployment Checklist

### Pre-deployment Checklist

- [ ] Run `npm test` - all 329 tests pass
- [ ] Run `npm run build` - build passes
- [ ] Run `node --check` on all modified files
- [ ] Verify no secrets in code
- [ ] Check git diff for unintended changes
- [ ] Run lint if available

### Production Deployment Steps

1. **Deploy to Vercel Staging**
   ```bash
   git push origin main
   # Vercel auto-deploys on push to main
   ```

2. **Verify Staging**
   - Check `/api/status` returns database: true
   - Test admin login
   - Test theme editor loads
   - Test theme preview
   - Test publish workflow

3. **Production Deployment**
   - Merge to production branch
   - Verify production deployment
   - Test admin login with production credentials
   - Test theme editor in production

---

## 16. Rollback Plan

If issues arise:

1. **Revert commit**: `git revert <commit-hash>`
2. **Redeploy**: `git push origin main --force` (if needed)
3. **Database rollback**: Run migration down script
3. **Verify**: Check `/api/status` and admin login

---

## 17. Documentation Updates

### Files to Update

1. `README.md` - Add theme customization section
2. `CONTRIBUTING.md` - Add theme development guidelines
3. `docs/theme-customization.md` - User guide for theme editor
4. `docs/api.md` - Document new theme endpoints
4. `CHANGELOG.md` - Document theme system addition

---

## 18. Final Verification

### Before Declaring Complete:

- [ ] All 329 tests pass
- [ ] Theme editor loads in admin
- [ ] Color pickers work correctly
- [ ] Preset themes apply correctly
- [ ] Draft save works
- [ ] Publish workflow works
- [ ] Preview panel works
- [ ] Storefront loads with custom theme
- [ ] Gradient stops work for product cards
- [ ] Typography changes apply
- [ ] Styling changes apply
- [ ] Draft/Publish/Reset workflow works
- [ ] Rollback/restore works
- [ ] Preview iframe works
- [ ] Mobile responsive in preview
- [ ] Cart/checkout still works
- [ ] Authentication still works
- [ ] All 329 tests pass
- [ ] CI passes
- [ ] Build passes
- [ ] No console errors in production

---

*End of Architecture Document*