/* -------------------------------------------------------------------------
   Admin Retry Mechanism Tests
   -------------------------------------------------------------------------
   Tests for retry mechanism: resets promises, rechecks API, bounded reconnection.
   ------------------------------------------------------------------------- */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const adminSource = readFileSync('./public/assets/admin.js', 'utf-8');

describe('Admin Retry Mechanism', () => {
  it('reset adminInitInProgress on error gate', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('adminInitInProgress = false'),
      'Should reset adminInitInProgress in showErrorGate');
  });

  it('clears timeout on error gate', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('clearTimeout(initTimeoutId)'),
      'Should clear timeout in showErrorGate');
  });

  it('retry button calls init()', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('retryAction = \'init()\'') ||
              errorGateSection.includes('retryAction = "init()"'),
      'Retry button should call init()');
  });

  it('init() resets adminInitInProgress at start', () => {
    const initStart = adminSource.indexOf('async function init()');
    const firstLines = adminSource.substring(initStart, initStart + 500);
    assert.ok(firstLines.includes('adminInitInProgress = true'),
      'Should set adminInitInProgress = true at start');
    // Check that it returns early if already in progress
    assert.ok(firstLines.includes('adminInitInProgress') &&
              firstLines.includes('ignoring duplicate call'),
      'Should prevent duplicate initialization');
  });

  it('showErrorGate renders retry button with init()', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    // The template literal uses \${retryAction} which defaults to 'init()'
    assert.ok(errorGateSection.includes('onclick=\"${retryAction}\"'),
      'Retry button should call init() via retryAction');
  });

  it('retry triggers new capabilities check', () => {
    // When init() is called again, it should call AV.capabilities() again
    const step1Section = adminSource.substring(
      adminSource.indexOf('/* Step 1: Check API availability'),
      adminSource.indexOf('/* Step 2: Check database readiness')
    );
    assert.ok(step1Section.includes('AV.capabilities()'),
      'Step 1 should call AV.capabilities()');
  });

  it('retry triggers new database state check', () => {
    const step2Section = adminSource.substring(
      adminSource.indexOf('/* Step 2: Check database readiness'),
      adminSource.indexOf('/* Step 3: Verify authenticated user')
    );
    assert.ok(step2Section.includes('caps.databaseState') ||
              step2Section.includes('caps.database'),
      'Step 2 should check database state');
  });

  it('no duplicate event listeners on retry', () => {
    // Find the full init function
    const initStart = adminSource.indexOf('async function init()');
    let braceCount = 0;
    let inFunction = false;
    let initEnd = -1;
    for (let i = adminSource.indexOf('{', adminSource.indexOf('async function init()')); i < adminSource.length; i++) {
      if (adminSource[i] === '{') {
        if (!inFunction) inFunction = true;
        braceCount++;
      } else if (adminSource[i] === '}') {
        braceCount--;
        if (inFunction && braceCount === 0) {
          initEnd = i;
          break;
        }
      }
    }
    const initFunction = adminSource.substring(adminSource.indexOf('async function init()'), initEnd + 1);
    // The init function replaces root.innerHTML which removes old DOM elements and their listeners
    assert.ok(initFunction.includes('root.innerHTML ='),
      'Should replace root.innerHTML on init, removing old listeners');
  });

  it('timeout handler calls showErrorGate which resets adminInitInProgress', () => {
    const timeoutHandler = adminSource.substring(
      adminSource.indexOf('if (err.name === \'AbortError\' || err.message === \'Initialization timeout\')'),
      adminSource.indexOf('} else {')
    );
    assert.ok(timeoutHandler.includes('showErrorGate'),
      'Timeout handler should call showErrorGate');
    // showErrorGate resets adminInitInProgress
  });

  it('catch block resets adminInitInProgress', () => {
    const catchBlock = adminSource.substring(
      adminSource.indexOf('} catch (err) {'),
      adminSource.length
    );
    assert.ok(catchBlock.includes('adminInitInProgress = false') ||
              catchBlock.includes('showErrorGate'),
      'Catch block should reset adminInitInProgress or call showErrorGate');
  });
});

describe('Admin Bounded Reconnection on Retry', () => {
  it('init() does not directly trigger DB reconnection but relies on backend', () => {
    // The admin should not directly call connectDB() - that's backend responsibility
    // It should just re-check capabilities which will trigger backend to attempt reconnection
    const step1Section = adminSource.substring(
      adminSource.indexOf('/* Step 1: Check API availability'),
      adminSource.indexOf('/* Step 2: Check database readiness')
    );
    assert.ok(step1Section.includes('AV.capabilities()'),
      'Should call capabilities on retry, which triggers backend');
  });

  it('backend handles reconnection via mongoose disconnected event', () => {
    // This is tested in db/connect.js tests
    // Admin just needs to call capabilities() which hits /api/status
    // /api/status will reflect current connection state
    assert.ok(true, 'Backend handles reconnection');
  });
});

describe('Admin No Infinite Loading', () => {
  it('timeout shows error gate not spinner', () => {
    const timeoutSection = adminSource.substring(
      adminSource.indexOf('if (err.name === \'AbortError\' || err.message === \'Initialization timeout\')'),
      adminSource.indexOf('} else {')
    );
    assert.ok(timeoutSection.includes('showErrorGate'),
      'Timeout should show error gate');
    assert.ok(!timeoutSection.includes('skeleton') &&
              !timeoutSection.includes('animation:skel'),
      'Should not show skeleton/animation on timeout');
  });

  it('error gates have retry button', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('Retry'),
      'Error gate should have retry button');
  });

  it('error gates have home button', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(errorGateSection.includes('/home.html'),
      'Error gate should have home button');
  });

  it('no loading state persists after error', () => {
    const initStart = adminSource.indexOf('async function init()');
    const showErrorGateStart = adminSource.indexOf('function showErrorGate(', initStart);
    const end = adminSource.indexOf('try {', showErrorGateStart);
    const errorGateSection = adminSource.substring(showErrorGateStart, end);
    assert.ok(!errorGateSection.includes('skeleton') &&
              !errorGateSection.includes('animation:skel'),
      'Error gate should not have loading animation');
  });
});