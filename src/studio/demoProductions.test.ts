import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_PRODUCTIONS,
  cloneDemoSpec,
  computeDemoDurationBreakdown,
  createProductionFromStudioSnapshot,
  loadFinalProductions,
  resetStarterProductions,
} from './demoProductions.ts';
import { getCameraShotForSet, getShowTheme } from './showCatalog.ts';
import {
  ROYALTY_FREE_AUDIO_LIBRARY,
  audioStudioRuntime,
} from './audioStudio.ts';
import { ANCHOR_GESTURES } from './anchorGestures.ts';

test('DEMO_PRODUCTIONS provides 3 complete, distinct 90-120s productions', () => {
  assert.equal(DEMO_PRODUCTIONS.length, 3);

  const ids = new Set(DEMO_PRODUCTIONS.map((d) => d.id));
  assert.equal(ids.size, 3);

  // 3 distinct physical studio environments & casts
  const setIds = new Set(DEMO_PRODUCTIONS.map((d) => d.activeSetId));
  assert.equal(setIds.size, 3, 'Each demo video must use a distinct studio set');

  const wallTones = new Set(DEMO_PRODUCTIONS.map((d) => d.decorState.swaps.wallTone));
  assert.equal(wallTones.size, 3, 'Each demo video must use a distinct wall color tone');

  const lightingMoods = new Set(DEMO_PRODUCTIONS.map((d) => d.decorState.swaps.lightingMood));
  assert.equal(lightingMoods.size, 3, 'Each demo video must use a distinct lighting mood');

  const casts = new Set(
    DEMO_PRODUCTIONS.map((d) => [d.slotA.personaId, d.slotB.personaId, d.slotC?.personaId ?? '-'].join('|')),
  );
  assert.equal(casts.size, 3, 'Each demo video must use distinct anchors');

  for (const demo of DEMO_PRODUCTIONS) {
    const timing = computeDemoDurationBreakdown(demo, 1.0);
    assert.ok(
      timing.totalSec >= 90 && timing.totalSec <= 120,
      `${demo.id} total duration ${timing.totalSec}s must fall inside 90-120s`,
    );

    assert.equal(demo.allowHeldProps, false, `${demo.id} must disallow hand-held pens and papers`);

    const allBeats = demo.segments.flatMap((s) => s.beats);
    assert.ok(allBeats.some((b) => b.breakAfter === 'ad_4b' && (b.breakDurationSec ?? 0) >= 10), `${demo.id} includes animated 4B ad`);
    assert.ok(allBeats.some((b) => b.breakAfter === 'ad_lambada' && (b.breakDurationSec ?? 0) >= 10), `${demo.id} includes animated Lambada ad`);
    assert.ok(allBeats.some((b) => b.breakAfter === 'show_outro'), `${demo.id} includes closing show outro`);

    // Ensure no extreme close-up cameras and verify 3rd host framing when used
    for (const beat of allBeats) {
      assert.notEqual(String(beat.cameraShot), 'extreme_closeup');
      if (beat.cameraShot !== 'keep') {
        const cam = getCameraShotForSet(beat.cameraShot, demo.activeSetId);
        assert.ok(cam.fov >= 28 && cam.fov <= 46, `Shot ${beat.cameraShot} uses safe broadcast MCU/MS FOV`);
      }
    }

    // Ensure timed graphic cues include animated bullets or chart bars
    assert.ok(demo.graphicsCues.length >= 2, `${demo.id} includes multiple timed graphic cues`);
    assert.ok(
      demo.graphicsCues.some(
        (c) => (c.bullets && c.bullets.length >= 3) || (c.chartBars && c.chartBars.length >= 3),
      ),
      `${demo.id} includes rich infographic bullets or bar chart data`,
    );
  }
});

test('Video 1 (demo_transport) uses 3 presenters, 8 scenes, and 5-point infographic', () => {
  const v1 = DEMO_PRODUCTIONS.find((d) => d.id === 'demo_transport')!;
  assert.ok(v1);
  assert.equal(v1.segments.length, 8);
  assert.ok(v1.slotC?.personaId, 'Video 1 includes a 3rd presenter slot');

  const beats = v1.segments.flatMap((s) => s.beats);
  assert.ok(beats.some((b) => b.guestSlot === 'C' && b.cameraShot === 'hostC'));

  const fivePointCue = v1.graphicsCues.find((c) => c.bullets?.length === 5);
  assert.ok(fivePointCue, 'Video 1 Scene 4 includes 5-point smart transport infographic');
  assert.deepEqual(fivePointCue.bullets, [
    'سلامة الركاب',
    'تأهيل الكباتن',
    'التحقق من الهوية',
    'تنظيم الرحلات',
    'التكنولوجيا والرقابة',
  ]);
});

test('cloneDemoSpec returns isolated copy without mutating canonical demo config', () => {
  const orig = DEMO_PRODUCTIONS[0];
  const copy = cloneDemoSpec(orig);
  copy.segments[0].headline = 'Modified Headline';
  copy.decorState.swaps.wallTone = 'warm_sand';
  assert.notEqual(orig.segments[0].headline, 'Modified Headline');
  assert.notEqual(orig.decorState.swaps.wallTone, 'warm_sand');
});

test('audio library music beds are long-form (>= 120s) and expose live volume/mute controls', () => {
  const beds = ROYALTY_FREE_AUDIO_LIBRARY.filter((a) => a.category === 'music_bed');
  assert.ok(beds.length >= 3);
  for (const bed of beds) {
    assert.ok(bed.durationSec >= 120, `${bed.id} must be >= 120s non-repetitive bed`);
  }
  audioStudioRuntime.setBgMusicVolume(0.22);
  assert.equal(audioStudioRuntime.getBgMusicVolume(), 0.22);
  audioStudioRuntime.setSfxVolume(0.31);
  assert.equal(audioStudioRuntime.getSfxVolume(), 0.31);
  audioStudioRuntime.stopCategory('all_music');
});

test('Final Productions Hub helpers seed starter works, build custom snapshots, and reset cleanly', () => {
  const initial = loadFinalProductions();
  assert.equal(initial.length, 3);

  const show = getShowTheme('tech');
  const custom = createProductionFromStudioSnapshot({
    titleAr: 'حلقة خاصة جديدة',
    show,
    studioPreview: 'none',
    activeSetId: initial[0].activeSetId,
    decorState: initial[0].decorState,
    slotA: initial[0].slotA,
    slotB: initial[0].slotB,
    slotC: initial[0].slotC,
    allowHeldProps: false,
    bgMusicAssetId: 'noub_calm_knowledge_bed',
    overlay: initial[0].overlay,
    segments: initial[0].segments,
    graphicsCues: initial[0].graphicsCues,
    order: 4,
  });

  assert.equal(custom.isCustom, true);
  assert.equal(custom.titleAr, 'حلقة خاصة جديدة');
  assert.equal(custom.order, 4);

  const editedStarter = { ...cloneDemoSpec(initial[0]), titleAr: 'عنوان معدل' };
  const reset = resetStarterProductions([editedStarter, custom]);
  assert.equal(reset.length, 4);
  assert.equal(reset[0].titleAr, DEMO_PRODUCTIONS[0].titleAr);
  assert.equal(reset[3].id, custom.id);
});

test('Grounded non-prop anchor gestures avoid high mid-air arm poses', () => {
  const nonPropSpeaking = ANCHOR_GESTURES.filter(
    (g) => g.speakingOnly && g.paperLift === 0 && g.penWrite === 0,
  );
  assert.ok(nonPropSpeaking.length >= 25);
  for (const g of nonPropSpeaking) {
    assert.ok(g.upperX >= -0.36, `${g.id} upperX=${g.upperX} must stay grounded near desk height`);
    assert.ok(g.upperZ <= -0.70, `${g.id} upperZ=${g.upperZ} must keep elbows naturally tucked`);
  }
});
