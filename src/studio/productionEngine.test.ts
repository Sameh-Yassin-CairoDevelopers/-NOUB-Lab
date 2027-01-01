import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyStandardAutoDirection,
  buildScriptSegmentsFromIdea,
  compileProductionTimeline,
  energyMultiplierForMood,
  findActiveGraphicCue,
} from './productionEngine';

test('buildScriptSegmentsFromIdea builds 2-3 scenes from idea brief', () => {
  const res = buildScriptSegmentsFromIdea({
    ideaBrief:
      'أهمية التحول الرقمي في الشركات الصغيرة.\nأدوات الإنتاج المرئي السريع.\nتوفير التكلفة وزيادة الجودة.\nدعوة للبدء الآن.',
    title: 'التحول الرقمي',
    lang: 'ar',
  });

  assert.equal(res.blockedByApproval, false);
  assert.ok(res.segments.length >= 2 && res.segments.length <= 3);
  assert.ok(res.segments.every((s) => s.beats.length > 0));
  assert.equal(res.segments[0].scriptApproved, false);
});

test('buildScriptSegmentsFromIdea blocks overwrite when script is approved and locked', () => {
  const initial = buildScriptSegmentsFromIdea({
    ideaBrief: 'فكرة أولى مهمة.\nتفصيل ثاني.',
    title: 'اختبار القفل',
    lang: 'ar',
  }).segments;
  const approved = initial.map((s) => ({ ...s, scriptApproved: true }));

  const blocked = buildScriptSegmentsFromIdea({
    ideaBrief: 'فكرة بديلة غير مقصودة.',
    title: 'اختبار القفل',
    lang: 'ar',
    existingSegments: approved,
    forceReplaceApproved: false,
  });
  assert.equal(blocked.blockedByApproval, true);
  assert.deepEqual(blocked.segments, approved);

  const forced = buildScriptSegmentsFromIdea({
    ideaBrief: 'فكرة بديلة مؤكدة.',
    title: 'اختبار القفل',
    lang: 'ar',
    existingSegments: approved,
    forceReplaceApproved: true,
  });
  assert.equal(forced.blockedByApproval, false);
  assert.notEqual(forced.segments[0].id, approved[0].id);
});

test('applyStandardAutoDirection preserves exact script text while generating shots and cues', () => {
  const { segments } = buildScriptSegmentsFromIdea({
    ideaBrief: 'خبر عاجل حول إطلاق المنصة الجديدة.\nشرح المزايا العملية.\nنصيحة ختامية للجمهور.',
    title: 'إطلاق المنصة',
    lang: 'ar',
  });
  const originalTexts = segments.flatMap((s) => s.beats.map((b) => b.text));

  const directed = applyStandardAutoDirection({
    segments,
    setId: 'brand_demo_stage',
    speechRate: 1.0,
    lang: 'ar',
  });

  const directedTexts = directed.segments.flatMap((s) => s.beats.map((b) => b.text));
  assert.deepEqual(directedTexts, originalTexts);
  assert.equal(directed.segments[0].beats[0].cameraShot, 'wide');
  assert.equal(directed.graphicsCues.length, directed.segments.length);
});

test('compileProductionTimeline computes sequential timestamps and flags empty beats', () => {
  const timeline = compileProductionTimeline([
    {
      id: 'seg-1',
      headline: 'مشهد 1',
      subhead: '',
      beats: [
        {
          id: 'b-1',
          speaker: 'A',
          text: 'مرحباً بكم في NOUB Studio',
          cameraShot: 'wide',
          cameraMotion: 'smooth',
          pauseAfterMs: 300,
          durationSecOverride: 3.0,
        },
        {
          id: 'b-2',
          speaker: 'B',
          text: '   ',
          cameraShot: 'hostB',
          cameraMotion: 'cut',
          pauseAfterMs: 200,
          durationSecOverride: 2.0,
        },
      ],
    },
  ]);

  assert.equal(timeline.shotCount, 2);
  assert.equal(timeline.shots[0].startSec, 0);
  assert.equal(timeline.shots[0].endSec, 3.3);
  assert.equal(timeline.shots[1].startSec, 3.3);
  assert.equal(timeline.totalDurationSec, 5.5);
  assert.equal(timeline.warnings.length, 1);
});

test('findActiveGraphicCue and energyMultiplierForMood behave accurately', () => {
  const cues = [
    {
      id: 'c1',
      title: 'مقدمة',
      startSec: 1.0,
      durationSec: 4.0,
      position: 'top_start' as const,
    },
  ];
  assert.equal(findActiveGraphicCue(cues, 0.5), null);
  assert.equal(findActiveGraphicCue(cues, 2.5)?.id, 'c1');
  assert.equal(findActiveGraphicCue(cues, 6.0), null);
  assert.ok(energyMultiplierForMood('energetic') > energyMultiplierForMood('calm'));
});
