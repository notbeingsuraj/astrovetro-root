/* -------------------------------------------------------------------------
   Default Theme Configuration
   -------------------------------------------------------------------------
   The canonical AstroVetro theme - used as fallback and default.
   ------------------------------------------------------------------------- */

export const DEFAULT_THEME = {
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
  },
  preset: 'original',
  isActive: false,
  isDraft: true
};

export default DEFAULT_THEME;