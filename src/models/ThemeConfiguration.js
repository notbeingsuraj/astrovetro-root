/* -------------------------------------------------------------------------
   Theme Configuration Model
   -------------------------------------------------------------------------
   Centralized theme configuration for the AstroVetro storefront.
   Supports draft/published workflow with versioning.
   ------------------------------------------------------------------------- */

import mongoose from 'mongoose';

const themeColorsSchema = new mongoose.Schema({
  primary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  secondary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  accent: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  background: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  surface: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  textPrimary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  textSecondary: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  border: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$|^rgba?\(/ },
  button: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  buttonText: { type: String, required: true, match: /^#[0-9A-Fa-f]{6}$/ },
  header: { type: String, required: true, validate: { validator: v => /^#[0-9A-Fa-f]{6}$/.test(v) || /^(linear|radial|conic|repeating-linear|repeating-radial|repeating-conic)-gradient\(.+\)$/i.test(v.trim()) } },
  footer: { type: String, required: true, validate: { validator: v => /^#[0-9A-Fa-f]{6}$/.test(v) || /^(linear|radial|conic|repeating-linear|repeating-radial|repeating-conic)-gradient\(.+\)$/i.test(v.trim()) } },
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

export const ThemeConfiguration = mongoose.model('ThemeConfiguration', themeConfigurationSchema);
export default ThemeConfiguration;