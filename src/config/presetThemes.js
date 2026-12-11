/* -------------------------------------------------------------------------
   Preset Theme Definitions
   -------------------------------------------------------------------------
   Professionally designed preset themes for AstroVetro.
   ------------------------------------------------------------------------- */

export const PRESET_THEMES = {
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

export const PRESET_LIST = [
  { key: 'original', name: 'AstroVetro Original', icon: '🌿' },
  { key: 'minimal', name: 'Minimal Luxury', icon: '✨' },
  { key: 'warmEarth', name: 'Warm Earth', icon: '🌍' },
  { key: 'botanical', name: 'Botanical', icon: '🌿' },
  { key: 'midnight', name: 'Midnight Elegance', icon: '🌙' }
];

export default { PRESET_THEMES, PRESET_LIST };