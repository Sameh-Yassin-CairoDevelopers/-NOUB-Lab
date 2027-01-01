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
import {
  DOG_DRILL_CATALOG,
  getAdjacentWorkoutId,
  getDogDrillById,
  isDogDrillId,
} from './dogTrainingCatalog';

describe('resolveCameraGoal', () => {
  it('frames solo pair closer than full 4-character quartet lineup for the same angle', () => {
    const all = resolveCameraGoal('front', 'all', 'ar');
    const solo = resolveCameraGoal('front', '01', 'ar');
    assert.ok(all.pos[2] > solo.pos[2], 'quartet camera should sit farther back than solo pair');
  });

  it('offsets quartet lineup horizontally clear of the circular dock in AR and EN', () => {
    const ar = resolveCameraGoal('front', 'all', 'ar');
    const en = resolveCameraGoal('front', 'all', 'en');
    assert.ok(ar.target[0] > 0);
    assert.ok(en.target[0] < 0);
  });

  it('adjusts face camera height slightly higher for Kenji (#01 male) than Maya (#02 female)', () => {
    const kenjiFace = resolveCameraGoal('face', '01', 'ar');
    const mayaFace = resolveCameraGoal('face', '02', 'ar');
    assert.ok(kenjiFace.target[1] > mayaFace.target[1]);
  });

  it('frames dog_closeup low near German Shepherd shoulder height', () => {
    const k9 = resolveCameraGoal('dog_closeup', '02', 'ar');
    assert.ok(k9.target[1] < 0.5);
    assert.ok(k9.pos[2] < 2.0);
  });

  it('frames rear dog kennels cleanly for both all and solo selections', () => {
    const allKennels = resolveCameraGoal('kennel', 'all', 'ar');
    const kenjiHouse = resolveCameraGoal('kennel', '01', 'ar');
    const mayaHouse = resolveCameraGoal('kennel', '02', 'ar');
    assert.ok(allKennels.target[2] < -2.0);
    assert.ok(kenjiHouse.target[0] < 0 && mayaHouse.target[0] > 0);
  });

  it('covers all declared camera angles', () => {
    for (const angle of CAMERA_ANGLES) {
      const goal = resolveCameraGoal(angle.id, 'all', 'ar');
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

describe('Shared K9 Dog Training Curriculum (6 Drills)', () => {
  it('provides 6 shared drills and Next/Prev stepper cycling', () => {
    assert.equal(DOG_DRILL_CATALOG.length, 6);
    assert.equal(isDogDrillId('dog_agility_jump'), true);
    assert.equal(isDogDrillId('pushup'), false);
    assert.equal(getDogDrillById('dog_recall')?.index, 6);

    assert.equal(getAdjacentWorkoutId(null, 1, false), 'dog_heel');
    assert.equal(getAdjacentWorkoutId('dog_heel', 1, false), 'dog_sit_stay');
    assert.equal(getAdjacentWorkoutId('dog_heel', -1, false), 'dog_recall');
    assert.equal(getAdjacentWorkoutId('dog_recall', 1, true), 'dog_heel');
  });

  it('returns localized K9 phase labels', () => {
    assert.match(getWorkoutPhaseLabel('rep', 'dog_agility_jump', 2, 'ar'), /2/);
    assert.match(getWorkoutPhaseLabel('done', 'dog_play_speak', 4, 'en'), /complete/);
  });
});

describe('computeFollowTargetOffset', () => {
  it('returns 0 when follow disabled or workout inactive', () => {
    assert.equal(computeFollowTargetOffset(0.9, false, true), 0);
    assert.equal(computeFollowTargetOffset(0.9, true, false), 0);
  });

  it('clamps active follow offset within safe studio range', () => {
    assert.equal(computeFollowTargetOffset(0.85, true, true), 0.85);
    assert.equal(computeFollowTargetOffset(1.85, true, true), 1.85);
    assert.equal(computeFollowTargetOffset(4.0, true, true), 3.2);
    assert.equal(computeFollowTargetOffset(-2.0, true, true), -0.5);
  });
});

describe('10 Karate Katas Catalog & Framing', () => {
  it('defines all 10 authentic Shotokan katas with matching move counts', async () => {
    const { KATA_CATALOG, isKataId, getKataById } = await import('./kataCatalog');
    assert.equal(KATA_CATALOG.length, 10);
    for (let i = 0; i < KATA_CATALOG.length; i++) {
      const k = KATA_CATALOG[i];
      assert.equal(k.id, `kata_${i + 1}`);
      assert.equal(k.number, i + 1);
      assert.equal(k.moves.length, k.totalSteps);
      assert.equal(isKataId(k.id), true);
      assert.equal(getKataById(k.id)?.nameEn, k.nameEn);
    }
    assert.equal(isKataId('dumbbell_curl'), false);
  });

  it('frames dojo_wide arena shot clear of the circular HUD', () => {
    const ar = resolveCameraGoal('dojo_wide', '01', 'ar');
    const en = resolveCameraGoal('dojo_wide', '01', 'en');
    assert.ok(ar.target[0] > 0);
    assert.ok(en.target[0] < 0);
    assert.ok(ar.pos[2] > 5.0);
  });

  it('returns localized Arabic and English kata phase labels', () => {
    assert.match(getWorkoutPhaseLabel('walk_in', 'kata_1', 0, 'ar'), /الأحمر/);
    assert.match(getWorkoutPhaseLabel('rep', 'kata_1', 4, 'ar'), /4/);
    assert.match(getWorkoutPhaseLabel('rep', 'kata_7', 6, 'en'), /Move 6 of 13/);
    assert.match(getWorkoutPhaseLabel('done', 'kata_10', 12, 'en'), /Jion complete/);
  });
});
