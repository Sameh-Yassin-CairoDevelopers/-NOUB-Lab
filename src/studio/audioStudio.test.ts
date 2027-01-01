import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampTrimRange,
  computeDuckedMusicGain,
  DEFAULT_DUCKING_CONFIG,
  detectSupportedAudioMime,
  detectSupportedVideoExportMime,
  ROYALTY_FREE_AUDIO_LIBRARY,
} from './audioStudio';

test('Procedural audio library contains original commercial-safe assets with metadata', () => {
  assert.ok(ROYALTY_FREE_AUDIO_LIBRARY.length >= 10);
  for (const a of ROYALTY_FREE_AUDIO_LIBRARY) {
    assert.ok(a.licenseLabel.includes('NOUB Original Procedural'));
    assert.ok(a.durationSec > 0);
  }
});

test('Auto-ducking attenuates music smoothly during speech and restores on silence', () => {
  const ducked = computeDuckedMusicGain(1.0, true, { ...DEFAULT_DUCKING_CONFIG, duckLevel: 0.16 });
  const restored = computeDuckedMusicGain(1.0, false, { ...DEFAULT_DUCKING_CONFIG, duckLevel: 0.16 });
  assert.equal(ducked, 0.16);
  assert.equal(restored, 1.0);
});

test('Trim range safely clamps bounds inside clip duration', () => {
  const r = clampTrimRange(10, -2, 25);
  assert.equal(r.start, 0);
  assert.equal(r.end, 10);
  assert.equal(r.effectiveDuration, 10);
  const r2 = clampTrimRange(10, 9.95, 10);
  assert.ok(r2.effectiveDuration >= 0.1);
});

test('Browser MIME selectors safely fall back across Chrome/Edge/Firefox', () => {
  assert.equal(
    detectSupportedAudioMime((m) => m === 'audio/ogg;codecs=opus'),
    'audio/ogg;codecs=opus',
  );
  const vid = detectSupportedVideoExportMime((m) => m === 'video/webm;codecs=vp8,opus');
  assert.equal(vid.mimeType, 'video/webm;codecs=vp8,opus');
});
