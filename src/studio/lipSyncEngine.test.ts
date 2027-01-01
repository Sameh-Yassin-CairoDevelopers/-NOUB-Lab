import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisemeTimeline,
  createNeutralExpression,
  estimateSpeechDurationSec,
  sampleFacialExpressionInto,
} from './lipSyncEngine.ts';

test('buildVisemeTimeline parses Arabic broadcast dialogue into normalized frames', () => {
  const frames = buildVisemeTimeline('أهلاً بكم مشاهدينا في استوديو NOUB Studio');
  assert.ok(frames.length >= 10, 'Expected rich viseme sequence for Arabic text');
  assert.equal(frames[0].time, 0);
  assert.equal(frames[frames.length - 1].time, 1);
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_01_PP'), 'Should detect ب/م bilabials');
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_10_aa'), 'Should detect open vowels');
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_13_O'), 'Should detect و rounded vowel');
});

test('buildVisemeTimeline parses English digraphs accurately', () => {
  const frames = buildVisemeTimeline('Thank you for watching our live broadcast show');
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_03_TH'));
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_06_CH'));
  assert.ok(frames.some((f) => f.viseme === 'AA_VI_14_U'));
});

test('sampleFacialExpressionInto preserves permanent warm smile during speaking and idle', () => {
  const timeline = buildVisemeTimeline('مرحباً بكم في النشرة المسائية من NOUB Studio');
  const state = createNeutralExpression(0.5);

  sampleFacialExpressionInto(state, timeline, 0.35, true, 0.5, 2.4, 0.0);
  assert.ok(state.smileLeft >= 0.28, `Expected warm smileLeft during speech, got ${state.smileLeft}`);
  assert.ok(state.smileRight >= 0.26, `Expected warm smileRight during speech, got ${state.smileRight}`);
  assert.ok(state.cheekSquint >= 0.18, 'Expected warm cheek squint during speech');

  sampleFacialExpressionInto(state, timeline, 0, false, 0.5, 3.0, 0.0);
  assert.ok(state.smileLeft >= 0.44, 'Expected full warm smile while idle/listening');
  assert.equal(state.jawOpen, 0, 'Jaw should relax closed when not speaking');
});

test('estimateSpeechDurationSec scales sensibly with length and speed', () => {
  const shortSec = estimateSpeechDurationSec('أهلاً بكم', 1.0);
  const longSec = estimateSpeechDurationSec('أهلاً بكم مشاهدينا في تغطيتنا المباشرة لهذا المساء حول أبرز أخبار الاقتصاد العالمي والأسواق', 1.0);
  const fastSec = estimateSpeechDurationSec('أهلاً بكم مشاهدينا في تغطيتنا المباشرة لهذا المساء', 1.3);
  const slowSec = estimateSpeechDurationSec('أهلاً بكم مشاهدينا في تغطيتنا المباشرة لهذا المساء', 0.8);
  assert.ok(longSec > shortSec * 2);
  assert.ok(slowSec > fastSec);
});
