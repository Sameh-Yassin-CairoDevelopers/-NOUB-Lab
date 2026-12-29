import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CAMERA_ANGLES,
  WORKOUT_CATALOG,
  clampSpeed,
  computeFollowTargetOffset,
  computeWorkoutPercent,
  formatRepProgress,
  getWorkoutPhaseLabel,
  resolveCameraGoal,
} from './workoutRules';

describe('resolveCameraGoal', () => {
  it('frames solo closer than all-10 lineup for the same angle', () => {
    const all = resolveCameraGoal('front', 'all', 'ar', 'female');
    const solo = resolveCameraGoal('front', '01', 'ar', 'female');
    assert.ok(all.pos[2] > solo.pos[2], 'lineup camera should sit farther back than solo');
  });

  it('offsets all-10 lineup horizontally clear of the transparent side menu in AR and EN', () => {
    const ar = resolveCameraGoal('front', 'all', 'ar', 'male');
    const en = resolveCameraGoal('front', 'all', 'en', 'male');
    assert.ok(ar.target[0] > 0);
    assert.ok(en.target[0] < 0);
  });

  it('adjusts face camera height slightly higher for taller male athletes', () => {
    const femaleFace = resolveCameraGoal('face', '01', 'ar', 'female');
    const maleFace = resolveCameraGoal('face', '01', 'ar', 'male');
    assert.ok(maleFace.target[1] > femaleFace.target[1]);
  });

  it('covers all declared camera angles', () => {
    for (const angle of CAMERA_ANGLES) {
      const goal = resolveCameraGoal(angle.id, 'all', 'ar', 'male');
      assert.equal(goal.pos.length, 3);
      assert.equal(goal.target.length, 3);
      assert.ok(goal.pos.every((n) => Number.isFinite(n)));
    }
  });
});

describe('clampSpeed', () => {
  it('clamps below minimum and above maximum', () => {
    assert.equal(clampSpeed(0.1), 0.5);
    assert.equal(clampSpeed(5), 2.0);
  });

  it('keeps valid speed values and handles NaN', () => {
    assert.equal(clampSpeed(1.5), 1.5);
    assert.equal(clampSpeed(Number.NaN), 1.0);
  });
});

describe('formatRepProgress & computeWorkoutPercent', () => {
  it('clamps rep progress cleanly between 0 and totalReps', () => {
    assert.equal(formatRepProgress(-1, 3), '0/3');
    assert.equal(formatRepProgress(2, 3), '2/3');
    assert.equal(formatRepProgress(9, 3), '3/3');
  });

  it('computes safe percentage bounds', () => {
    assert.equal(computeWorkoutPercent(0, 10), 0);
    assert.equal(computeWorkoutPercent(5, 10), 50);
    assert.equal(computeWorkoutPercent(15, 10), 100);
    assert.equal(computeWorkoutPercent(3, 0), 0);
  });
});

describe('getWorkoutPhaseLabel & catalog', () => {
  it('contains all 3 sports workouts', () => {
    assert.deepEqual(
      WORKOUT_CATALOG.map((w) => w.id),
      ['dumbbell_curl', 'barbell_curl', 'pushup'],
    );
  });

  it('returns localized labels in Arabic and English', () => {
    assert.match(getWorkoutPhaseLabel('rep', 'dumbbell_curl', 2, 'ar'), /2/);
    assert.match(getWorkoutPhaseLabel('rep', 'pushup', 3, 'en'), /Rep 3 of 3/);
    assert.equal(getWorkoutPhaseLabel('pickup', 'pushup', 0, 'en'), 'Lowering into plank');
    assert.equal(getWorkoutPhaseLabel('done', 'barbell_curl', 3, 'en'), 'Set complete (3/3)');
  });
});

describe('computeFollowTargetOffset', () => {
  it('returns 0 when follow disabled or workout inactive', () => {
    assert.equal(computeFollowTargetOffset(0.9, false, true), 0);
    assert.equal(computeFollowTargetOffset(0.9, true, false), 0);
  });

  it('clamps active follow offset within safe studio range', () => {
    assert.equal(computeFollowTargetOffset(0.85, true, true), 0.85);
    assert.equal(computeFollowTargetOffset(4.0, true, true), 1.4);
    assert.equal(computeFollowTargetOffset(-2.0, true, true), -0.5);
  });
});
