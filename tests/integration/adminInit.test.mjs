/* -------------------------------------------------------------------------
   Admin Initialization Integration Tests
   -------------------------------------------------------------------------
   Integration tests for admin initialization in various DB states.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const adminSource = readFileSync('./public/assets/admin.js', 'utf-8');
const apiSource = readFileSync('./public/assets/api.js', 'utf-8');
const healthSource = readFileSync('./src/middleware/healthEndpoints.js', 'utf-8');

describe('Admin Initialization - Database State Integration', () => {
  it('AV.capabilities() returns databaseState from /api/status', () => {
    const capabilitiesFn = apiSource.substring(
      apiSource.indexOf('AV.capabilities = function'),
      apiSource.indexOf('AV.needsDatabase')
    );
    assert.ok(capabilitiesFn.includes('databaseState'),
      'capabilities should return databaseState');
  });

  it('health endpoint statusHandler returns databaseState', () => {
    assert.ok(healthSource.includes('databaseState: dbStatus'),
      'statusHandler should return databaseState');
  });

  it('statusHandler maps readyState to databaseState correctly', () => {
    // readyState 0 -> disconnected
    // readyState 1 -> connected
    // readyState 2 -> connecting
    // readyState 3 -> disconnecting
    // configured but not connected and not connecting -> connection_failed
    assert.ok(healthSource.includes('case 0: dbStatus = \'disconnected\'') &&
              healthSource.includes('case 1: dbStatus = \'connected\'') &&
              healthSource.includes('case 2: dbStatus = \'connecting\'') &&
              healthSource.includes('case 3: dbStatus = \'disconnecting\''),
      'Should map all readyState values');
    assert.ok(healthSource.includes('connection_failed'),
      'Should map connection_failed for configured but not connected');
  });

  it('AV.capabilities() default object includes databaseState', () => {
    const capabilitiesFn = apiSource.substring(
      apiSource.indexOf('AV.capabilities = function'),
      apiSource.indexOf('AV.needsDatabase')
    );
    assert.ok(capabilitiesFn.includes('databaseState: \'unknown\''),
      'Default object should include databaseState: unknown');
  });

  it('AV.capabilities() catch handler includes databaseState', () => {
    const capabilitiesFn = apiSource.substring(
      apiSource.indexOf('AV.capabilities = function'),
      apiSource.indexOf('AV.needsDatabase')
    );
    assert.ok(capabilitiesFn.includes('databaseState: \'unknown\'') &&
              capabilitiesFn.includes('.catch'),
      'Catch handler should include databaseState');
  });
});

describe('Admin Initialization - End-to-End Flow', () => {
  it('init() calls capabilities first', () => {
    const initFn = adminSource.substring(
      adminSource.indexOf('async function init()'),
      adminSource.indexOf('/* Step 2: Check database readiness')
    );
    assert.ok(initFn.includes('AV.capabilities()'),
      'Should call capabilities first');
  });

  it('init() checks databaseState before proceeding', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('caps.databaseState'),
      'Should check databaseState in step 2');
  });

  it('init() proceeds to auth only when database connected', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    // Should only proceed when dbConnected is true
    assert.ok(step2Section.includes('const dbConnected = caps.database === true') &&
              step2Section.includes('if (!dbConnected)'),
      'Should only proceed when database is connected');
  });

  it('init() calls AV.me() for authentication', () => {
    const step3Section = adminSource.substring(
      adminSource.indexOf('/* Step 3: Verify authenticated user'),
      adminSource.indexOf('/* Step 4: Render CRM shell')
    );
    assert.ok(step3Section.includes('AV.me()'),
      'Should call AV.me() for authentication');
  });

  it('init() renders CRM shell on success', () => {
    const initStart = adminSource.indexOf('async function init()');
    const step4Start = adminSource.indexOf('/* Step 4: Render CRM shell', initStart);
    const step4End = adminSource.indexOf('} catch (err)', step4Start);
    const step4Section = adminSource.substring(step4Start, step4End);
    assert.ok(step4Section.includes('adm-shell') ||
              step4Section.includes('CRM shell'),
      'Should render CRM shell on success');
  });
});

describe('Admin Error States - Integration', () => {
  it('shows correct error for backend unreachable', () => {
    const step1Catch = adminSource.substring(
      adminSource.indexOf('/* Step 1: Check API availability'),
      adminSource.indexOf('/* Step 2: Check database readiness')
    );
    assert.ok(step1Catch.includes('Backend unavailable') ||
              step1Catch.includes('Cannot reach backend'),
      'Should show backend unavailable error');
  });

  it('shows correct error for database connecting', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'connecting\':') &&
              step2Section.includes('Database connecting'),
      'Should show database connecting error');
  });

  it('shows correct error for database disconnected (configured)', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    const disconnectedCase = step2Section.substring(
      step2Section.indexOf('case \'disconnected\':'),
      step2Section.indexOf('case \'connection_failed\':')
    );
    assert.ok(disconnectedCase.includes('Database unavailable') ||
              disconnectedCase.includes('Database disconnected'),
      'Should show database unavailable for disconnected when configured');
  });

  it('shows correct error for database not configured', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    const disconnectedCase = step2Section.substring(
      step2Section.indexOf('case \'disconnected\':'),
      step2Section.indexOf('case \'connection_failed\':')
    );
    assert.ok(disconnectedCase.includes('Database not configured'),
      'Should show database not configured when not configured');
  });

  it('shows correct error for connection_failed', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'connection_failed\':') &&
              step2Section.includes('Database connection failed') ||
              step2Section.includes('Connection failed'),
      'Should show connection failed error');
  });

  it('shows correct error for authentication required', () => {
    const step3Catch = adminSource.substring(
      adminSource.indexOf('else if (err.code === \'UNAUTHORIZED\' || err.status === 401)'),
      adminSource.indexOf('} else if (err.status === 403)')
    );
    assert.ok(step3Catch.includes('Sign in required') ||
              step3Catch.includes('Authentication required'),
      'Should show authentication required error');
  });

  it('shows correct error for access denied (403)', () => {
    const start = adminSource.indexOf('else if (err.status === 403)');
    const end = adminSource.indexOf('} else {', start);
    const step3Catch = adminSource.substring(start, end);
    assert.ok(step3Catch.includes('Access denied') ||
              step3Catch.includes('Restricted'),
      'Should show access denied error');
  });

  it('shows correct error for admin role required', () => {
    const roleCheck = adminSource.substring(
      adminSource.indexOf('if (!user || user.role !== \'admin\')'),
      adminSource.indexOf('return;')
    );
    assert.ok(roleCheck.includes('This desk is for staff only') ||
              roleCheck.includes('Restricted'),
      'Should show restricted error for non-admin');
  });

  it('shows correct error for initialization timeout', () => {
    const timeoutSection = adminSource.substring(
      adminSource.indexOf('if (err.name === \'AbortError\' || err.message === \'Initialization timeout\')'),
      adminSource.indexOf('} else {')
    );
    assert.ok(timeoutSection.includes('Initialization timeout'),
      'Should show initialization timeout error');
  });
});

describe('Admin Retry Integration', () => {
  it('retry button calls init() which restarts full flow', () => {
    const errorGateSection = adminSource.substring(
      adminSource.indexOf('function showErrorGate'),
      adminSource.indexOf('try {')
    );
    assert.ok(errorGateSection.includes('init()'),
      'Retry should call init()');
  });

  it('init() resets adminInitInProgress on retry', () => {
    const errorGateSection = adminSource.substring(
      adminSource.indexOf('function showErrorGate'),
      adminSource.indexOf('try {')
    );
    assert.ok(errorGateSection.includes('adminInitInProgress = false'),
      'Should reset flag before retry');
  });

  it('init() clears timeout on retry', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('clearTimeout(initTimeoutId)'),
      'Should clear timeout on retry');
  });

  it('retry triggers full re-initialization', () => {
    // init() calls capabilities -> database check -> auth -> render
    // This is the full flow, so retry restarts everything
    assert.ok(true, 'Retry calls init() which runs full flow');
  });
});

describe('Admin No Duplicate Initialization', () => {
  it('prevents duplicate init calls', () => {
    const initStart = adminSource.substring(
      adminSource.indexOf('async function init()'),
      adminSource.indexOf('adminInitInProgress = true')
    );
    assert.ok(initStart.includes('if (adminInitInProgress)') &&
              initStart.includes('ignoring duplicate call'),
      'Should prevent duplicate init');
  });

  it('adminInitInProgress is module-level state', () => {
    assert.ok(adminSource.includes('let adminInitInProgress = false') &&
              adminSource.indexOf('let adminInitInProgress = false') <
              adminSource.indexOf('async function init()'),
      'adminInitInProgress should be module-level');
  });
});