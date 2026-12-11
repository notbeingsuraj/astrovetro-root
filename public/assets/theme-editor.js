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
      },
      typography: { headingFont: "'Playfair Display', serif", bodyFont: "'Inter', sans-serif" },
      styling: { borderRadius: '8px', buttonRadius: '999px', cardRadius: '8px', shadowIntensity: 'subtle', containerWidth: '1200px' }
    },
    'warm-earth': {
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
      },
      typography: { headingFont: "'Merriweather', serif", bodyFont: "'DM Sans', sans-serif" },
      styling: { borderRadius: '16px', buttonRadius: '24px', cardRadius: '16px', shadowIntensity: 'medium', containerWidth: '1200px' }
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
      },
      typography: { headingFont: "'Libre Baskerville', serif", bodyFont: "'Inter', sans-serif" },
      styling: { borderRadius: '12px', buttonRadius: '999px', cardRadius: '12px', shadowIntensity: 'medium', containerWidth: '1200px' }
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
      },
      typography: { headingFont: "'Cormorant Garamond', serif", bodyFont: "'DM Sans', sans-serif" },
      styling: { borderRadius: '4px', buttonRadius: '4px', cardRadius: '4px', shadowIntensity: 'strong', containerWidth: '1200px' }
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
    'warm-earth': { name: 'Warm Earth', icon: '🌍' },
    botanical: { name: 'Botanical', icon: '🌿' },
    midnight: { name: 'Midnight Elegance', icon: '🌙' }
  };

  let activeTheme = null;
  let previewIframe = null;
  let isDirty = false;
  let currentPane = null;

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
    currentPane = pane;
    const draft = themeData.draft || getDefaultTheme();
    const published = themeData.published || getDefaultTheme();
    activeTheme = themeData.draft?.isDraft ? themeData.draft : themeData.published;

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
        renderThemeEditor(themeData, currentPane);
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
    const sz = sizes[size] || sizes.desktop;
    iframe.style.width = sz.width;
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

  function generateThemeCSS(theme) {
    const colors = theme.colors || {};
    const typography = theme.typography || {};
    const styling = theme.styling || {};
    
    let css = ':root {\n';
    Object.entries(colors).forEach(([key, value]) => {
      if (value && key !== 'gradientStops') {
        css += `  --color-${kebabCase(key)}: ${value};\n`;
        // Also set existing CSS variable names for backward compatibility
        const existingVar = COLOR_VAR_MAP[key];
        if (existingVar) {
          css += `  --${existingVar}: ${value};\n`;
        }
      }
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

  async function resetToDefault() {
    if (!confirm('Reset all theme settings to AstroVetro Original? This cannot be undone.')) return;
    const defaultTheme = getDefaultTheme();
    // Update all form fields with default values
    Object.entries(defaultTheme.colors).forEach(([key, value]) => {
      const colorPicker = document.querySelector(`input[name="colors[${key}]"].color-picker`);
      const hexInput = document.querySelector(`input[name="colors[${key}]"].color-hex`);
      if (colorPicker) colorPicker.value = value;
      if (hexInput) hexInput.value = value;
    });
    Object.entries(defaultTheme.typography || {}).forEach(([key, value]) => {
      const select = document.querySelector(`select[name="typography[${key}]"]`);
      if (select) select.value = value;
    });
    Object.entries(defaultTheme.styling || {}).forEach(([key, value]) => {
      const select = document.querySelector(`select[name="styling[${key}]"]`);
      if (select) select.value = value;
    });
    // Set preset to original
    document.querySelectorAll('.preset-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === 'original');
    });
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