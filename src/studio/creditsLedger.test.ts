import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LOW_BALANCE_THRESHOLD,
  DEFAULT_OPERATION_COSTS,
  DEFAULT_TRIAL_CREDITS,
  createPreviewCreditSummary,
  evaluateOperationAgainstSummary,
} from './creditsLedger';

test('default trial balance is 10,000 and all local operations cost 0 credits', () => {
  assert.equal(DEFAULT_TRIAL_CREDITS, 10_000);
  assert.equal(DEFAULT_LOW_BALANCE_THRESHOLD, 1_000);

  const localOps = DEFAULT_OPERATION_COSTS.filter((op) => op.category === 'local_free');
  assert.ok(localOps.length >= 5);
  for (const op of localOps) {
    assert.equal(op.creditsPerUnit, 0);
    assert.equal(op.isBillable, false);
    assert.equal(op.requiresBackend, false);
  }
});

test('evaluateOperationAgainstSummary allows free local operations even when frozen', () => {
  const summary = { ...createPreviewCreditSummary(), isFrozen: true, availableBalance: 0 };
  const localOp = DEFAULT_OPERATION_COSTS.find((op) => op.operationKey === 'local_audio_import')!;
  const res = evaluateOperationAgainstSummary(localOp, 3, summary);
  assert.equal(res.allowed, true);
  assert.equal(res.estimatedCost, 0);
});

test('evaluateOperationAgainstSummary enforces balance, frozen status, and daily/weekly/monthly limits', () => {
  const billableOp = DEFAULT_OPERATION_COSTS.find((op) => op.operationKey === 'server_render_hd')!;
  assert.ok(billableOp.creditsPerUnit > 0);

  const ok = evaluateOperationAgainstSummary(billableOp, 2, createPreviewCreditSummary());
  assert.equal(ok.allowed, true);
  assert.equal(ok.estimatedCost, billableOp.creditsPerUnit * 2);

  const frozen = evaluateOperationAgainstSummary(billableOp, 1, {
    ...createPreviewCreditSummary(),
    isFrozen: true,
  });
  assert.equal(frozen.allowed, false);

  const lowBal = evaluateOperationAgainstSummary(billableOp, 1, {
    ...createPreviewCreditSummary(),
    availableBalance: 50,
  });
  assert.equal(lowBal.allowed, false);

  const overDaily = evaluateOperationAgainstSummary(billableOp, 1, {
    ...createPreviewCreditSummary(),
    dailyLimit: 200,
    usedToday: 150,
  });
  assert.equal(overDaily.allowed, false);

  const overWeekly = evaluateOperationAgainstSummary(billableOp, 1, {
    ...createPreviewCreditSummary(),
    weeklyLimit: 300,
    usedThisWeek: 250,
  });
  assert.equal(overWeekly.allowed, false);

  const overMonthly = evaluateOperationAgainstSummary(billableOp, 1, {
    ...createPreviewCreditSummary(),
    monthlyLimit: 500,
    usedThisMonth: 450,
  });
  assert.equal(overMonthly.allowed, false);
});
