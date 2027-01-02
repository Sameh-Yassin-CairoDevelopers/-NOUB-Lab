import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_MOTIONS,
  CAMERA_SHOTS,
  SHOW_THEMES,
  STUDIO_CONCEPT_PREVIEWS,
  STUDIO_LAYOUT_META,
  getCameraShotForSet,
  getShowTheme,
  getStudioAnchorPlacements,
} from './showCatalog.ts';
import { ANCHOR_PERSONAS, getAnchorPersona } from './anchorCatalog.ts';
import { ANCHOR_GESTURES } from './anchorGestures.ts';
import { BREAK_BUMPER_PRESETS } from './showCatalog.ts';

test('SHOW_THEMES defines 10 shows across 5 distinct physical studio layouts', () => {
  assert.equal(SHOW_THEMES.length, 10);
  const ids = new Set(SHOW_THEMES.map((s) => s.id));
  assert.equal(ids.size, 10);

  const usedLayouts = new Set(SHOW_THEMES.map((s) => s.layoutId));
  assert.equal(usedLayouts.size, 5);
  assert.equal(Object.keys(STUDIO_LAYOUT_META).length, 5);

  for (const show of SHOW_THEMES) {
    assert.ok(show.sampleSegments.length >= 1, `${show.id} should include storyboard segments`);
    for (const seg of show.sampleSegments) {
      assert.ok(seg.beats.length >= 2, `${show.id} segment should include multiple dialogue beats`);
    }
    assert.ok(show.tickerAr.length >= 2, `${show.id} should include ticker items`);
    assert.ok(getAnchorPersona(show.defaultAnchors[0]).id === show.defaultAnchors[0]);
    assert.ok(getAnchorPersona(show.defaultAnchors[1]).id === show.defaultAnchors[1]);
  }
  assert.equal(getShowTheme('economy').id, 'economy');
});

test('ANCHOR_PERSONAS defines 12 distinct real-suited anchors with unique TTS voices', () => {
  assert.equal(ANCHOR_PERSONAS.length, 12);
  const males = ANCHOR_PERSONAS.filter((a) => a.gender === 'male');
  const females = ANCHOR_PERSONAS.filter((a) => a.gender === 'female');
  assert.equal(males.length, 6);
  assert.equal(females.length, 6);

  const uniqueModels = new Set(ANCHOR_PERSONAS.map((a) => a.modelUrl));
  assert.equal(uniqueModels.size, 12);
  assert.ok(
    ANCHOR_PERSONAS.every((a) => a.ttsVoice.includes('Neural')),
    'All 12 presenters must have high-fidelity neural voices configured',
  );

  for (const anchor of ANCHOR_PERSONAS) {
    assert.ok(anchor.smileBaseline >= 0.35 && anchor.smileBaseline <= 0.65);
    assert.ok(anchor.modelUrl.endsWith('.glb'));
  }
});

test('CAMERA_SHOTS and CAMERA_MOTIONS cover broadcast directing needs', () => {
  assert.equal(CAMERA_SHOTS.length, 8);
  assert.equal(CAMERA_MOTIONS.length, 6);
});

test('ANCHOR_GESTURES provides 60 natural broadcast movements and props', () => {
  assert.ok(ANCHOR_GESTURES.length >= 60);
  const ids = new Set(ANCHOR_GESTURES.map((g) => g.id));
  assert.equal(ids.size, ANCHOR_GESTURES.length);
  assert.ok(ANCHOR_GESTURES.some((g) => g.paperLift > 0));
  assert.ok(ANCHOR_GESTURES.some((g) => g.penWrite > 0));
});

test('BREAK_BUMPER_PRESETS and default tech episode include 4B, Lambada, Wekala & Daro', () => {
  assert.equal(BREAK_BUMPER_PRESETS.length, 4);
  const tech = getShowTheme('tech');
  assert.ok(tech.sampleSegments.length >= 3);
  const allBeats = tech.sampleSegments.flatMap((s) => s.beats);
  assert.ok(allBeats.some((b) => b.breakAfter === 'ad_4b'));
  assert.ok(allBeats.some((b) => b.breakAfter === 'ad_lambada'));
  assert.ok(allBeats.some((b) => b.breakAfter === 'channel_ident'));
  const tickerAll = tech.tickerAr.join(' ');
  assert.ok(tickerAll.includes('وكالة'));
  assert.ok(tickerAll.includes('دارو'));
  assert.ok(tickerAll.includes('فور بي') || tickerAll.includes('4B'));
  assert.ok(tickerAll.includes('لمبادا'));
});

import {
  COMPONENT_CATEGORIES,
  DEFAULT_COMPONENT_LIBRARY,
  mergeComponentLibraries,
} from './componentLibrary.ts';

test('STUDIO_CONCEPT_PREVIEWS A (daylight_loft), C (brand_demo_stage) & E (extended_stage) enforce distinct seats & framing', () => {
  assert.equal(STUDIO_CONCEPT_PREVIEWS.length, 3);
  const classic = getStudioAnchorPlacements('curved_news');
  const conceptA = getStudioAnchorPlacements('daylight_loft');
  const conceptC = getStudioAnchorPlacements('brand_demo_stage');
  const conceptE = getStudioAnchorPlacements('extended_stage');

  assert.equal(classic.A.position[0], -classic.B.position[0]);
  assert.notEqual(Math.abs(conceptA.A.position[0]), Math.abs(conceptA.B.position[0]));
  assert.notEqual(Math.abs(conceptC.A.position[0]), Math.abs(conceptC.B.position[0]));
  assert.ok(conceptC.A.position[0] > -0.2, 'Concept C shifts anchors right to open left product hero pedestal');
  assert.ok(Math.abs(conceptE.A.position[0] - conceptE.B.position[0]) > 1.0, 'Extended stage gives spacious host framing');

  const hostACamC = getCameraShotForSet('hostA', 'brand_demo_stage');
  assert.equal(hostACamC.target[0], conceptC.A.position[0]);
  const wideA = getCameraShotForSet('wide', 'daylight_loft');
  assert.notEqual(wideA.target[0], 0);
  const wideE = getCameraShotForSet('wide', 'extended_stage');
  assert.ok(wideE.position[2] >= 3.2, 'Extended stage wide camera pulls back to show wings');
});

test('Component library covers all 9 categories and merges remote definitions cleanly', () => {
  assert.equal(COMPONENT_CATEGORIES.length, 9);
  const usedCats = new Set(DEFAULT_COMPONENT_LIBRARY.map((c) => c.category));
  assert.equal(usedCats.size, 9);

  const merged = mergeComponentLibraries(DEFAULT_COMPONENT_LIBRARY, [
    {
      ...DEFAULT_COMPONENT_LIBRARY[0],
      id: 'remote_custom_table',
      nameEn: 'Remote Custom Table',
      nameAr: 'طاولة مخصصة من السحابة',
    },
  ]);
  assert.equal(merged.length, DEFAULT_COMPONENT_LIBRARY.length + 1);
  assert.ok(merged.some((c) => c.id === 'remote_custom_table'));
});

import {
  CHARACTER_CANDIDATE_REPORTS,
  getComparisonCameraPreset,
} from './characterComparisonData.ts';

test('Character comparison stage evaluates 3 candidates with identical close-up camera framing', () => {
  assert.equal(CHARACTER_CANDIDATE_REPORTS.length, 3);
  const base = CHARACTER_CANDIDATE_REPORTS.find((c) => c.id === 'baseline_rocketbox')!;
  const enh = CHARACTER_CANDIDATE_REPORTS.find((c) => c.id === 'enhanced_rocketbox')!;
  const rpm = CHARACTER_CANDIDATE_REPORTS.find((c) => c.id === 'rpm_stylized_pro')!;

  assert.equal(base.commercialSafe, true);
  assert.equal(enh.commercialSafe, true);
  assert.equal(rpm.commercialSafe, true);
  assert.ok(rpm.triangles > base.triangles);

  const cam1 = getComparisonCameraPreset('baseline_rocketbox');
  const cam2 = getComparisonCameraPreset('enhanced_rocketbox');
  const cam3 = getComparisonCameraPreset('rpm_stylized_pro');
  assert.equal(cam1.fov, cam2.fov);
  assert.equal(cam2.fov, cam3.fov);
  assert.equal(cam1.position[2], cam2.position[2]);
  assert.equal(cam2.position[2], cam3.position[2]);
});
