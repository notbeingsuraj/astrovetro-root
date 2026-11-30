/* -------------------------------------------------------------------------
   CSP Configuration Regression Tests
   -------------------------------------------------------------------------
   Tests for the Content Security Policy configuration.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const serverJs = readFileSync(resolve('/Users/surajkumar/Desktop/Astrovetro-production/server.js'), 'utf-8');

describe('CSP Configuration', () => {
  // Extract the CSP configuration section
  const cspSection = serverJs.substring(
    serverJs.indexOf('contentSecurityPolicy:'),
    serverJs.indexOf('strictTransportSecurity:')
  );

  it('includes required script-src directives', () => {
    assert.ok(cspSection.includes("scriptSrc"), 'Should have scriptSrc directive');
    assert.ok(cspSection.includes("'self'"), 'scriptSrc should include self');
    assert.ok(cspSection.includes("'unsafe-inline'"), 'scriptSrc should include unsafe-inline for existing inline scripts');
    assert.ok(cspSection.includes('https://checkout.razorpay.com'), 'scriptSrc should allow Razorpay checkout');
    assert.ok(cspSection.includes('https://sdk.cashfree.com'), 'scriptSrc should allow Cashfree SDK');
  });

  it('includes required frame-src directives for Cashfree SDK atoms', () => {
    assert.ok(cspSection.includes("frameSrc"), 'Should have frameSrc directive');
    assert.ok(cspSection.includes("'self'"), 'frameSrc should include self');
    assert.ok(cspSection.includes('https://api.razorpay.com'), 'frameSrc should allow Razorpay API');
    assert.ok(cspSection.includes('https://checkout.razorpay.com'), 'frameSrc should allow Razorpay checkout');
    assert.ok(cspSection.includes('https://sandbox.cashfree.com'), 'frameSrc should allow Cashfree sandbox');
    assert.ok(cspSection.includes('https://api.cashfree.com'), 'frameSrc should allow Cashfree API');
    // Critical: Cashfree SDK v3 loads iframe atoms from sdk.cashfree.com
    assert.ok(cspSection.includes('https://sdk.cashfree.com'), 'frameSrc MUST allow sdk.cashfree.com for SDK atoms (ping_atom.html, etc.)');
  });

  it('includes required connect-src directives', () => {
    assert.ok(cspSection.includes("connectSrc"), 'Should have connectSrc directive');
    assert.ok(cspSection.includes("'self'"), 'connectSrc should include self');
    assert.ok(cspSection.includes('https://api.razorpay.com'), 'connectSrc should allow Razorpay API');
    assert.ok(cspSection.includes('https://lumberjack.razorpay.com'), 'connectSrc should allow Razorpay lumberjack');
    assert.ok(cspSection.includes('https://sandbox.cashfree.com'), 'connectSrc should allow Cashfree sandbox');
    assert.ok(cspSection.includes('https://api.cashfree.com'), 'connectSrc should allow Cashfree API');
  });

  it('includes required form-action directives for Cashfree checkout', () => {
    assert.ok(cspSection.includes("formAction"), 'Should have formAction directive');
    assert.ok(cspSection.includes("'self'"), 'formAction should include self');
    // Critical: Cashfree redirect checkout submits form to sandbox.cashfree.com
    assert.ok(cspSection.includes('https://sandbox.cashfree.com'), 'formAction MUST allow sandbox.cashfree.com for checkout form submission');
    assert.ok(cspSection.includes('https://api.cashfree.com'), 'formAction should allow api.cashfree.com');
  });

  it('preserves existing security directives', () => {
    assert.ok(cspSection.includes("defaultSrc"), 'Should preserve defaultSrc');
    assert.ok(cspSection.includes("imgSrc"), 'Should preserve imgSrc');
    assert.ok(cspSection.includes("styleSrc"), 'Should preserve styleSrc');
    assert.ok(cspSection.includes("fontSrc"), 'Should preserve fontSrc');
    assert.ok(cspSection.includes("objectSrc"), 'Should preserve objectSrc');
    assert.ok(cspSection.includes("frameAncestors"), 'Should preserve frameAncestors');
  });

  it('does not use wildcard origins', () => {
    // Ensure no '*' or wildcard origins in CSP
    assert.ok(!cspSection.includes("'*'"), 'Should not use wildcard in CSP');
    assert.ok(!cspSection.includes('https:*'), 'Should not use wildcard protocol');
  });

  it('does not disable CSP', () => {
    // CSP should not be disabled
    assert.ok(!serverJs.includes('contentSecurityPolicy: false'), 'CSP should not be disabled');
  });

  it('Cashfree SDK v3 specific requirements', () => {
    // Cashfree v3 SDK loads iframe atoms from sdk.cashfree.com/js/v3/.../atoms/*.html
    assert.ok(
      cspSection.includes('https://sdk.cashfree.com'),
      'Cashfree v3 SDK requires sdk.cashfree.com in frame-src for atoms (ping_atom.html, etc.)'
    );
    
    // Cashfree redirect checkout submits form to sandbox.cashfree.com/pg/view/sessions/checkout
    assert.ok(
      cspSection.includes('https://sandbox.cashfree.com'),
      'Cashfree redirect checkout requires sandbox.cashfree.com in form-action'
    );
  });
});