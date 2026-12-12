/* -------------------------------------------------------------------------
   Admin Database State Mapping Tests
   -------------------------------------------------------------------------
   Tests for database state mapping in admin init.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const adminSource = readFileSync('./public/assets/admin.js', 'utf-8');

describe('Admin Database State Mapping', () => {
  it('uses caps.databaseState for state mapping', () => {
    assert.ok(adminSource.includes('caps.databaseState'),
      'Should read databaseState from capabilities');
  });

  it('maps connecting state correctly', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'connecting\':'),
      'Should handle connecting state');
    assert.ok(step2Section.includes('Database connecting'),
      'Should show connecting message for connecting state');
  });

  it('maps disconnected state correctly when configured', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'disconnected\':'),
      'Should handle disconnected state');
    assert.ok(step2Section.includes('Database disconnected') ||
              step2Section.includes('Database unavailable'),
      'Should show disconnected/unavailable message for disconnected state when configured');
  });

  it('maps disconnected state correctly when not configured', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('Database not configured'),
      'Should show not configured message for disconnected state when not configured');
  });

  it('maps connection_failed state correctly', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'connection_failed\':'),
      'Should handle connection_failed state');
    assert.ok(step2Section.includes('Database connection failed') ||
              step2Section.includes('Connection failed'),
      'Should show connection failed message for connection_failed state');
  });

  it('handles unknown state with fallback', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('case \'unknown\':') ||
              step2Section.includes('default:'),
      'Should handle unknown state with fallback');
  });

  it('uses databaseState instead of just database boolean', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('dbState') ||
              step2Section.includes('databaseState'),
      'Should use databaseState for mapping');
  });

  it('does not show "connecting" for disconnected state', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    // The old code showed "Database connecting..." when configured=true and database=false
    // The new code should NOT show this for disconnected state
    const disconnectedCase = step2Section.substring(
      step2Section.indexOf('case \'disconnected\':'),
      step2Section.indexOf('case \'connection_failed\':')
    );
    assert.ok(!disconnectedCase.includes('Database connecting'),
      'Should not show "Database connecting" for disconnected state');
  });
});

describe('Admin Init State Machine', () => {
  it('has 15-second deadline enforced', () => {
    assert.ok(adminSource.includes('setTimeout(() => controller.abort(), 15000)'),
      'Should have 15-second deadline');
  });

  it('clears timeout on error', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('clearTimeout(initTimeoutId)'),
      'Should clear timeout on error');
  });

  it('resets adminInitInProgress on error', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('adminInitInProgress = false'),
      'Should reset adminInitInProgress on error');
  });

  it('shows terminal error state (not loading spinner) on timeout', () => {
    const timeoutSection = adminSource.substring(
      adminSource.indexOf('if (err.name === \'AbortError\' || err.message === \'Initialization timeout\')'),
      adminSource.indexOf('} else {')
    );
    assert.ok(timeoutSection.includes('showErrorGate'),
      'Should show error gate on timeout');
    assert.ok(!timeoutSection.includes('skeleton') &&
              !timeoutSection.includes('Loading admin desk'),
      'Should not show loading spinner on timeout');
  });
});

describe('Admin Retry Mechanism', () => {
  it('reset adminInitInProgress before retry', () => {
    const errorGateSection = adminSource.substring(
      adminSource.indexOf('function showErrorGate'),
      adminSource.indexOf('try {')
    );
    assert.ok(errorGateSection.includes('adminInitInProgress = false'),
      'Should reset adminInitInProgress before retry');
  });

  it('retry button calls init()', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('retryAction') &&
              errorGateSection.includes('init()'),
      'Retry button should call init()');
  });

  it('retries capabilities check on retry', () => {
    // When init() is called again, it should call AV.capabilities() again
    assert.ok(adminSource.includes('AV.capabilities()'),
      'Should call AV.capabilities() on retry');
  });
});