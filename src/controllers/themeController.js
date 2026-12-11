/* -------------------------------------------------------------------------
   Theme Controller - Theme management endpoints
   ------------------------------------------------------------------------- */

import { ThemeConfiguration } from '../models/ThemeConfiguration.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordSecurityEvent } from '../services/auditService.js';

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

/* Validate hex color (#RRGGBB) or CSS gradient (linear-gradient, radial-gradient, etc.) */
function isValidColorOrGradient(value) {
  if (!value || typeof value !== 'string') return false;
  // Hex color: #RRGGBB
  if (/^#[0-9A-Fa-f]{6}$/.test(value)) return true;
  // CSS gradient functions
  if (/^(linear|radial|conic|repeating-linear|repeating-radial|repeating-conic)-gradient\(.+\)$/i.test(value.trim())) return true;
  return false;
}

function validateThemeData(theme) {
  if (!theme) return { valid: false, message: 'Theme data is required' };

  if (!theme.name || theme.name.trim().length < 1) {
    return { valid: false, message: 'Theme name is required' };
  }
  if (theme.name.length > 100) {
    return { valid: false, message: 'Theme name too long (max 100 characters)' };
  }

  if (theme.mode && !VALID_MODES.includes(theme.mode)) {
    return { valid: false, message: 'Invalid mode' };
  }

  if (theme.preset && !VALID_PRESETS.includes(theme.preset)) {
    return { valid: false, message: 'Invalid preset' };
  }

  if (!theme.colors) {
    return { valid: false, message: 'Colors are required' };
  }

  for (const field of REQUIRED_COLOR_FIELDS) {
    if (!theme.colors[field]) {
      return { valid: false, message: `Missing required color: ${field}` };
    }
    // header and footer can be CSS gradients or hex colors
    if (field === 'header' || field === 'footer') {
      if (!isValidColorOrGradient(theme.colors[field])) {
        return { valid: false, message: `Invalid color format for ${field}: must be #RRGGBB or CSS gradient` };
      }
    } else if (field !== 'border' && !/^#[0-9A-Fa-f]{6}$/.test(theme.colors[field])) {
      return { valid: false, message: `Invalid color format for ${field}: must be #RRGGBB` };
    }
  }

  if (theme.colors.border && !/^(#[0-9A-Fa-f]{6}|rgba?\(.+\))$/.test(theme.colors.border)) {
    return { valid: false, message: 'Invalid border color format' };
  }

  if (theme.colors.gradientStops) {
    for (const [key, value] of Object.entries(theme.colors.gradientStops)) {
      if (value && !/^#[0-9A-Fa-f]{6}$/.test(value)) {
        return { valid: false, message: `Invalid gradient stop ${key}: must be #RRGGBB` };
      }
    }
  }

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

  if (theme.styling) {
    if (theme.styling.shadowIntensity && !VALID_SHADOW_INTENSITIES.includes(theme.styling.shadowIntensity)) {
      return { valid: false, message: 'Invalid shadow intensity' };
    }
  }

  if (theme.preset && !VALID_PRESETS.includes(theme.preset)) {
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

  Object.entries(colors || {}).forEach(([key, value]) => {
    if (value && key !== 'gradientStops') {
      css += `  --color-${kebabCase(key)}: ${value};\n`;
    }
  });

  if (colors.gradientStops) {
    Object.entries(colors.gradientStops).forEach(([key, value]) => {
      if (value) {
        css += `  --gradient-${kebabCase(key)}: ${value};\n`;
      }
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
    const shadows = {
      none: 'none',
      subtle: '0 2px 8px rgba(0,0,0,0.08)',
      medium: '0 10px 30px rgba(0,0,0,0.12)',
      strong: '0 20px 40px rgba(0,0,0,0.16)'
    };
    const defaultShadow = "0 10px 30px rgba(0,0,0,0.12)";
    css += `  --shadow-card: ${shadows[styling.shadowIntensity] || defaultShadow};\n`;
  }
  if (styling.containerWidth) css += `  --container-max-width: ${styling.containerWidth};\n`;

  css += '}';
  return css;
}

function kebabCase(str) {
  return str.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

function generatePreviewToken(theme) {
  return Buffer.from(JSON.stringify({ theme: theme.name, ts: Date.now() })).toString('base64');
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

/* ─────────────────────────────────────────────────────────────────
   Controllers
   ───────────────────────────────────────────────────────────────── */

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
  
  const validation = validateThemeData(themeData);
  if (!validation.valid) {
    throw ApiError.badRequest(validation.message);
  }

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

  const validation = validateThemeData(draft.toObject());
  if (!validation.valid) {
    throw ApiError.badRequest('Cannot publish invalid theme: ' + validation.message);
  }

  await ThemeConfiguration.updateMany(
    { isActive: true },
    { $set: { isActive: false, isDraft: false } }
  );

  draft.isDraft = false;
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
});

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
});

/**
 * POST /api/admin/theme/reset
 * Reset to default theme
 */
export const resetTheme = asyncHandler(async (req, res) => {
  const { confirm } = req.body;
  if (!confirm) {
    throw ApiError.badRequest('Confirmation required');
  }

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
});

/**
 * GET /api/admin/theme/history
 * Get theme history
 */
export const getThemeHistory = async (req, res) => {
  try {
    const themes = await ThemeConfiguration.find()
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();

    return res.json({
      success: true,
      data: themes.map(t => {
        return {
          id: t._id.toString(),
          name: t.name,
          preset: t.preset,
          isActive: t.isActive,
          isDraft: t.isDraft,
          updatedAt: t.updateAt,
          updatedBy: t.updatedBy?.toString()
        };
      })
    });
  } catch (err) {
    throw err;
  }
};

/**
 * GET /api/public/theme
 * Public theme endpoint for storefront
 */
export const getPublicTheme = async (req, res) => {
  try {
    const theme = await ThemeConfiguration.findOne({ isActive: true, isDraft: false }).lean();
    
    if (!theme) {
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
  } catch (err) {
    throw err;
  }
};

export default {
  getTheme,
  saveDraft,
  publishTheme,
  previewTheme,
  resetTheme,
  getThemeHistory,
  getPublicTheme
};