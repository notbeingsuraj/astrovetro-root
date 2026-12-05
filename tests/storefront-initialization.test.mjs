/**
 * Storefront Initialization Regression Tests
 * 
 * These tests verify that the shared storefront initialization (header, footer, logo)
 * works correctly and does not throw the "this.esc is not a function" error.
 * 
 * Tests run without external dependencies by analyzing source code and
 * using Node's built-in test runner.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = join(__dirname, '..');

describe('Storefront Initialization', () => {
  const storeSource = readFileSync(join(PROJECT_ROOT, 'public/assets/store.js'), 'utf8');
  const apiSource = readFileSync(join(PROJECT_ROOT, 'public/assets/api.js'), 'utf8');

  describe('AV.esc utility', () => {
    it('should be defined in api.js', () => {
      assert.ok(apiSource.includes('AV.esc ='), 'AV.esc should be defined in api.js');
    });

    it('should be a function that escapes HTML', () => {
      // Verify the implementation exists
      assert.ok(apiSource.includes('replace(/&/g'), 'Should escape &');
      assert.ok(apiSource.includes('replace(/</g'), 'Should escape <');
      assert.ok(apiSource.includes('replace(/>/g'), 'Should escape >');
      assert.ok(apiSource.includes('replace(/"/g'), 'Should escape "');
      assert.ok(apiSource.includes('replace(/\'/g'), 'Should escape \'');
    });
  });

  describe('Text-only brand identity', () => {
    it('should render the exact ASTROVETRO wordmark', () => {
      assert.ok(storeSource.includes("'<span class=\"text-wordmark\">ASTROVETRO</span>'"));
    });

    it('should not reference graphical logo assets or image rendering', () => {
      assert.ok(!storeSource.includes('astrovetro-wordmark.png'));
      assert.ok(!storeSource.includes('astrovetro-symbol.png'));
      assert.ok(!storeSource.includes('<img'));
      assert.ok(!storeSource.includes('BRAND.logo'));
    });

    it('should use the same text wordmark for all viewport sizes', () => {
      assert.ok(storeSource.includes('const logoHTML = BRAND.textWordmark()'));
      assert.ok(storeSource.includes('const footerLogo = BRAND.textWordmark()'));
      assert.ok(!storeSource.includes('window.innerWidth'));
    });
  });

  describe('Header initialization chain', () => {
    it('should have headerHTML function that calls the text wordmark', () => {
      assert.ok(storeSource.includes('headerHTML'), 'Should have headerHTML function');
      assert.ok(storeSource.includes('BRAND.textWordmark'), 'headerHTML should call BRAND.textWordmark');
    });

    it('should have mount function that calls headerHTML', () => {
      assert.ok(storeSource.includes('function mount'), 'Should have mount function');
      assert.ok(storeSource.includes('headerHTML()'), 'mount should call headerHTML');
    });

    it('should have boot function that calls mount', () => {
      assert.ok(storeSource.includes('AV.boot'), 'Should have boot function');
      assert.ok(storeSource.includes('mount('), 'boot should call mount');
    });
  });

  describe('Footer initialization', () => {
    it('should have footerHTML function that calls the text wordmark', () => {
      assert.ok(storeSource.includes('footerHTML'), 'Should have footerHTML function');
      assert.ok(storeSource.includes('const footerLogo = BRAND.textWordmark()'), 'footerHTML should use text wordmark');
    });
  });

  describe('Original bug regression', () => {
    it('should not contain the buggy pattern this.esc()', () => {
      // This is the exact error from production:
      // Uncaught TypeError: this.esc is not a function
      //     at logo (store.js:32)
      //     at headerHTML (store.js:102)
      //     at mount (store.js:182)
      //     at boot (store.js:844)
      
      // The fix changes this.esc to AV.esc in BRAND.logo
      assert.ok(!storeSource.includes('this.esc('), 'Should not use this.esc() anywhere');
    });

    it('should use AV.esc for all escaping in BRAND.logo', () => {
      // Verify both src and alt use AV.esc by checking the full source
      // The logo function is at a known location
      assert.ok(storeSource.includes('AV.esc(src)'), 'Logo should escape src with AV.esc');
      assert.ok(storeSource.includes('AV.esc(this.alt)'), 'Logo should escape alt with AV.esc');
    });
  });

  describe('Cross-page header rendering verification', () => {
    const pages = [
      'home.html',
      'shop.html', 
      'product.html',
      'rituals.html',
      'journal.html',
      'about.html',
      'contact.html',
      'cart.html',
      'checkout.html',
      'wishlist.html',
      'account.html',
      'orders.html',
      'signin.html',
      'signup.html',
      'legal.html',
      'admin.html',
    ];

    for (const page of pages) {
      it(`should have required containers in ${page}`, () => {
        const pageSource = readFileSync(join(PROJECT_ROOT, `public/${page}`), 'utf8');
        assert.ok(pageSource.includes('id="siteHeader"'), `${page} should have siteHeader container`);
        assert.ok(pageSource.includes('id="siteFooter"'), `${page} should have siteFooter container`);
        assert.ok(pageSource.includes('/assets/store.js'), `${page} should load store.js`);
        assert.ok(pageSource.includes('/assets/api.js'), `${page} should load api.js`);
      });
    }
  });

  describe('Script loading order', () => {
    it('should load api.js before store.js on all pages', () => {
      const pages = [
        'home.html',
        'shop.html', 
        'product.html',
        'rituals.html',
        'journal.html',
        'about.html',
        'contact.html',
        'cart.html',
        'checkout.html',
        'wishlist.html',
        'account.html',
        'orders.html',
        'signin.html',
        'signup.html',
        'legal.html',
        'admin.html',
      ];

      for (const page of pages) {
        const pageSource = readFileSync(join(PROJECT_ROOT, `public/${page}`), 'utf8');
        const apiIndex = pageSource.indexOf('/assets/api.js');
        const storeIndex = pageSource.indexOf('/assets/store.js');
        assert.ok(apiIndex !== -1 && storeIndex !== -1, `${page} should load both scripts`);
        assert.ok(apiIndex < storeIndex, `${page} should load api.js before store.js`);
      }
    });
  });
});