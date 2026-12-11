/* -------------------------------------------------------------------------
   Database Migration: Add Theme Configuration
   -------------------------------------------------------------------------
   Creates the ThemeConfiguration collection and inserts default themes.
   ------------------------------------------------------------------------- */

import mongoose from 'mongoose';
import { ThemeConfiguration } from '../models/ThemeConfiguration.js';
import { DEFAULT_THEME } from '../../config/defaultTheme.js';
import { PRESET_THEMES, PRESET_LIST } from '../../config/presetThemes.js';

async function up() {
  console.log('[Migration] Starting theme configuration migration...');

  // Create indexes
  await ThemeConfiguration.createIndexes();
  console.log('[Migration] ThemeConfiguration indexes created');

  // Insert default theme if not exists
  const existingDefault = await ThemeConfiguration.findOne({ preset: 'original', isActive: true });
  if (!existingDefault) {
    await ThemeConfiguration.create({
      ...DEFAULT_THEME,
      isActive: true,
      isDraft: false,
      name: 'AstroVetro Original',
      preset: 'original'
    });
    console.log('[Migration] Created default theme configuration');
  } else {
    console.log('[Migration] Default theme already exists');
  }

  // Create preset themes
  for (const [key, preset] of Object.entries({ 
    minimal: PRESET_THEMES.minimal,
    warmEarth: PRESET_THEMES.warmEarth,
    botanical: PRESET_THEMES.botanical,
    midnight: PRESET_THEMES.midnight
  })) {
    const existing = await ThemeConfiguration.findOne({ preset: key });
    if (!existing) {
      await ThemeConfiguration.create({
        ...preset,
        isActive: false,
        isDraft: true,
        name: preset.name,
        preset: key
      });
      console.log(`[Migration] Created preset theme: ${preset.name}`);
    } else {
      console.log(`[Migration] Preset theme already exists: ${preset.name}`);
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
  const { connectDB } = require('../connect');
  try {
    await connectDB();
    await up();
    await mongoose.disconnect();
    console.log('[Migration] Completed successfully');
    process.exit(0);
  } catch (err) {
    console.error('[Migration] Failed:', err);
    process.exit(1);
  }
}

export { up, down };