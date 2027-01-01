import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ATHLETE_DESIGNS,
  getAthleteById,
  getAthleteSlotTransform,
  getDogHeelRestOffset,
} from './athleteCatalog';

describe('Athlete & German Shepherd Catalog', () => {
  it('contains Kenji+Max (short-hair) and Maya+Luna (long-hair) 9-month German Shepherds', () => {
    assert.equal(ATHLETE_DESIGNS.length, 2);
    assert.deepEqual(
      ATHLETE_DESIGNS.map((a) => a.id),
      ['01', '02'],
    );
    assert.equal(ATHLETE_DESIGNS[0].nameEn, 'Kenji');
    assert.equal(ATHLETE_DESIGNS[0].dogId, 'max');
    assert.equal(ATHLETE_DESIGNS[0].dogCoatType, 'short');
    assert.equal(ATHLETE_DESIGNS[0].dogAgeMonths, 9);

    assert.equal(ATHLETE_DESIGNS[1].nameEn, 'Maya');
    assert.equal(ATHLETE_DESIGNS[1].dogId, 'luna');
    assert.equal(ATHLETE_DESIGNS[1].dogCoatType, 'long');
    assert.equal(ATHLETE_DESIGNS[1].dogAgeMonths, 9);
  });

  it('looks up trainers & dogs cleanly by id', () => {
    assert.equal(getAthleteById('01')?.nameAr, 'كينجي');
    assert.equal(getAthleteById('01')?.dogNameAr, 'ماكس');
    assert.equal(getAthleteById('02')?.nameAr, 'مايا');
    assert.equal(getAthleteById('02')?.dogNameAr, 'لونا');
  });

  it('computes non-overlapping quartet positions in all view and centered trainer+dog pairs in solo view', () => {
    const positions = ATHLETE_DESIGNS.map((a) => getAthleteSlotTransform(a.id, 'all'));
    assert.equal(positions.length, 2);
    assert.ok(positions[0].x < 0);
    assert.ok(positions[1].x > 0);
    assert.equal(positions[0].x, -positions[1].x);
    assert.ok(positions.every((p) => p.visible));

    const maxRestAll = getDogHeelRestOffset('01', 'all');
    const lunaRestAll = getDogHeelRestOffset('02', 'all');
    assert.ok(maxRestAll.x < 0);
    assert.ok(lunaRestAll.x > 0);

    // Solo view places trainer slightly left and dog beside trainer on the right
    const solo02 = getAthleteSlotTransform('02', '02');
    const other01 = getAthleteSlotTransform('01', '02');
    const lunaSolo = getDogHeelRestOffset('02', '02');
    assert.ok(solo02.x < 0);
    assert.ok(lunaSolo.x > 0);
    assert.equal(solo02.visible, true);
    assert.equal(other01.visible, false);
  });
});
