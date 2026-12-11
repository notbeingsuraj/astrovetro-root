/* -------------------------------------------------------------------------
   Theme Loader - Loads and applies theme configuration
   ------------------------------------------------------------------------- */

window.AV = window.AV || {};

(function () {
  const THEME_CACHE_KEY = 'av_theme_cache';
  const THEME_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  let themePromise = null;

  /* Map theme color keys to existing CSS variable names */
  const COLOR_VAR_MAP = {
    primary: 'forest',
    secondary: 'moss',
    accent: 'sage',
    background: 'deep',
    surface: 'forest',
    textPrimary: 'white',
    textSecondary: 'sage',
    border: 'line',
    button: 'forest',
    buttonText: 'white',
    header: 'ritual-gradient',
    footer: 'ritual-gradient'
  };

  /* Apply theme CSS variables to document root */
  function applyTheme(theme) {
    if (!theme || !theme.colors) return;
    
    const root = document.documentElement;
    const colors = theme.colors || {};
    const typography = theme.typography || {};
    const styling = theme.styling || {};

    // Apply color variables - both new (--color-*) and existing (--forest, --moss, etc.)
    Object.entries(colors).forEach(([key, value]) => {
      if (value && key !== 'gradientStops') {
        // New theme variable names
        document.documentElement.style.setProperty(`--color-${kebabCase(key)}`, value);
        // Existing CSS variable names (for backward compatibility)
        const existingVar = COLOR_VAR_MAP[key];
        if (existingVar) {
          document.documentElement.style.setProperty(`--${existingVar}`, value);
        }
      }
    });

    // Apply gradient stops for product cards
    if (colors.gradientStops) {
      Object.entries(colors.gradientStops).forEach(([key, value]) => {
        if (value) {
          document.documentElement.style.setProperty(`--gradient-${kebabCase(key)}`, value);
        }
      });
    }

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
      const cached = localStorage.getItem(THEME_CACHE_KEY);
      if (cached) {
        try {
          const { theme, timestamp } = JSON.parse(cached);
          if (Date.now() - timestamp < THEME_CACHE_TTL) {
            return theme;
          }
        } catch (_e) {
          // Invalid cache, continue to fetch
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
        localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({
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
        footer: 'linear-gradient(118deg,#10261f 0%,#18372c 45%,#4b3027 100%)',
        gradientStops: {
          stop1: '#d9cbb5',
          stop2: '#536b4e',
          stop3: '#f1eadc'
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