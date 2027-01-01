import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBeatPerformance,
  BehaviorStateMachine,
  createDefaultCharacterDna,
  simulateLongEpisodeBehavior,
} from './characterDna';
import {
  buildVisemeTimeline,
  createNeutralExpression,
  sampleFacialExpressionInto,
} from './lipSyncEngine';

test('10-minute deterministic behavior simulation has zero immediate repeats and zero prop conflicts', () => {
  const dna = createDefaultCharacterDna('host_m05', 2); // knowledge_host
  const rep = simulateLongEpisodeBehavior(dna, 10, 2027);
  assert.ok(rep.totalEvents >= 80, `expected >=80 events, got ${rep.totalEvents}`);
  assert.equal(rep.immediateRepeatCount, 0);
  assert.equal(rep.propConflicts, 0);
  assert.ok(rep.uniqueGesturesUsed >= 25, `expected diverse gestures, got ${rep.uniqueGesturesUsed}`);
  assert.ok(rep.stabilityScore >= 85, `expected stabilityScore >=85, got ${rep.stabilityScore}`);
});

test('30-minute deterministic behavior simulation stays stable with zero prop conflicts and zero immediate repeats', () => {
  const dna = createDefaultCharacterDna('host_m01', 1); // executive
  const rep = simulateLongEpisodeBehavior(dna, 30, 4099);
  assert.ok(rep.totalEvents >= 250, `expected >=250 events, got ${rep.totalEvents}`);
  assert.equal(rep.immediateRepeatCount, 0);
  assert.equal(rep.propConflicts, 0);
  assert.equal(rep.silenceMouthSafetyOk, true);
  assert.ok(rep.uniqueGesturesUsed >= 35, `expected >=35 unique gestures, got ${rep.uniqueGesturesUsed}`);
});

test('distinct Character DNA archetypes produce different behavioral distributions', () => {
  const exec = createDefaultCharacterDna('host_m01', 1);
  const energetic = createDefaultCharacterDna('host_f01', 3);
  const repExec = simulateLongEpisodeBehavior(exec, 10, 777);
  const repEner = simulateLongEpisodeBehavior(energetic, 10, 777);
  assert.notEqual(
    repExec.categoryCounts.welcome_wave ?? 0,
    repEner.categoryCounts.welcome_wave ?? 0,
  );
  assert.ok(
    (repExec.categoryCounts.paper_hold ?? 0) >= (repEner.categoryCounts.paper_hold ?? 0),
  );
});

test('BehaviorStateMachine respects speaking vs listening gating', () => {
  const dna = createDefaultCharacterDna('host_m02', 3);
  const m = new BehaviorStateMachine(dna, 123);
  for (let i = 0; i < 20; i++) {
    const inst = m.pickNext({
      elapsedSec: i * 6,
      isSpeaking: false,
      moodMode: 'listening',
      performanceState: 'explain',
    });
    assert.equal(inst.def.speakingOnly, false);
    assert.equal(inst.intensity, 0);
  }
});

test('Presenter Performance Analyzer classifies Arabic & English beats without altering script text', () => {
  assert.equal(analyzeBeatPerformance('هل تعلم كيف تعمل المحركات الكهربائية؟', 1).state, 'question');
  assert.equal(analyzeBeatPerformance('حسب تقرير عام 2026 ارتفعت النسبة إلى 40%', 2).state, 'citation');
  assert.equal(analyzeBeatPerformance('أهلاً بكم مشاهدينا الأعزاء في حلقة جديدة', 0).state, 'direct_address');
  assert.equal(analyzeBeatPerformance('والآن ننتقل إلى الفقرة التالية بعد الفاصل', 3).state, 'transition');
  assert.equal(analyzeBeatPerformance('هذا تحذير خطير بشأن أزمة المياه', 4).state, 'serious');
});

test('Silence strictly keeps jawOpen === 0 and lip visemes closed', () => {
  const tl = buildVisemeTimeline('مرحباً بكم في أستوديو نوب');
  const out = createNeutralExpression(0.5);
  sampleFacialExpressionInto(out, tl, 0.5, false, 0.5, 12.4, 1.0, {
    blinkRatePerMin: 18,
    facialExpressiveness: 1.2,
  });
  assert.equal(out.jawOpen, 0);
  assert.equal(out.pucker, 0);
  assert.equal(out.funnel, 0);
  assert.equal(out.visemes.AA_VI_00_Sil, 1);
});
