import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  FEMALE_ATHLETE_DESIGNS,
  MALE_ATHLETE_DESIGNS,
  getAthletesByGender,
  getAthleteSlotTransform,
} from './athleteCatalog';

describe('Athlete Catalog (Women and Men)', () => {
  it('contains exactly 10 distinct female athlete designs with complete metadata', () => {
    assert.equal(FEMALE_ATHLETE_DESIGNS.length, 10);
    const ids = FEMALE_ATHLETE_DESIGNS.map((a) => a.id);
    assert.deepEqual(ids, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
    for (const a of FEMALE_ATHLETE_DESIGNS) {
      assert.equal(a.gender, 'female');
      assert.ok(a.nameAr.length > 0);
      assert.ok(a.nameEn.length > 0);
      assert.ok(a.sportAr.length > 0);
      assert.ok(a.sportEn.length > 0);
      assert.ok(a.targetHeightM >= 1.65 && a.targetHeightM <= 1.76);
      assert.match(a.modelUrl, /^\/models\/athletes\/\d\d_.+\.glb$/);
    }
  });

  it('contains exactly 10 distinct male athlete designs with complete metadata', () => {
    assert.equal(MALE_ATHLETE_DESIGNS.length, 10);
    const ids = MALE_ATHLETE_DESIGNS.map((a) => a.id);
    assert.deepEqual(ids, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']);
    for (const a of MALE_ATHLETE_DESIGNS) {
      assert.equal(a.gender, 'male');
      assert.ok(a.nameAr.length > 0);
      assert.ok(a.nameEn.length > 0);
      assert.ok(a.sportAr.length > 0);
      assert.ok(a.sportEn.length > 0);
      assert.ok(a.targetHeightM >= 1.74 && a.targetHeightM <= 1.88);
      assert.match(a.modelUrl, /^\/models\/athletes_male\/\d\d_.+\.glb$/);
    }
  });

  it('returns appropriate group via getAthletesByGender', () => {
    assert.equal(getAthletesByGender('female').length, 10);
    assert.equal(getAthletesByGender('male').length, 10);
    assert.equal(getAthletesByGender('female')[0].nameAr, 'إيما');
    assert.equal(getAthletesByGender('male')[0].nameAr, 'كينجي');
  });

  it('computes crescent lineup positions for all 10 athletes without overlap', () => {
    const femalePositions = FEMALE_ATHLETE_DESIGNS.map((a) =>
      getAthleteSlotTransform(a.id, 'all', 'female'),
    );
    assert.equal(femalePositions.length, 10);
    for (let i = 0; i < femalePositions.length - 1; i++) {
      assert.ok(
        femalePositions[i + 1].x > femalePositions[i].x,
        'Athletes should be sorted from left to right',
      );
      assert.ok(femalePositions[i].visible);
    }

    // Solo selection centers the chosen athlete and hides others
    const solo01 = getAthleteSlotTransform('01', '01', 'female');
    const other02 = getAthleteSlotTransform('02', '01', 'female');
    assert.equal(solo01.x, 0);
    assert.equal(solo01.z, 0);
    assert.equal(solo01.visible, true);
    assert.equal(other02.visible, false);
  });
});
