import { EdgeTTS } from '@andresaya/edge-tts';
import fs from 'fs';
import path from 'path';
import { DEMO_PRODUCTIONS } from '../src/studio/demoProductions';

async function main() {
  const outDir = path.resolve('public/audio/demos');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const tts = new EdgeTTS();

  async function gen(text: string, voice: string, filename: string, pitch = '+0Hz', rate = '+0%') {
    const filePath = path.join(outDir, filename);
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 1000) {
      console.log('Already exists:', filename);
      return;
    }
    console.log('Synthesizing:', filename, 'voice:', voice);
    try {
      await tts.synthesize(text, voice, {
        outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
        pitch,
        rate,
      });
      const buf = tts.toBuffer();
      fs.writeFileSync(filePath, buf);
      console.log('Saved:', filename, buf.length, 'bytes');
    } catch (err) {
      console.error('Failed to synthesize:', filename, err);
    }
  }

  // 1. Generate Commercial Ads voiceovers
  await gen(
    'تطبيق فور بي لنقل الركاب الذكي في مصر.. رحلتك أسرع، وأوفر، وأكثر أماناً. سعر عادل وثابت، وأمان وتتبع لحظي في كل مكان. فور بي.. طريقك الأذكى كل يوم!',
    'ar-EG-ShakirNeural',
    'ad_4b_voiceover.mp3',
    '+0Hz',
    '+3%'
  );

  await gen(
    'لمبادا من أوشن فودز.. طعم الويفر والشوكولاتة الأصلي! لمبادا إكس فايف أهرامات، ولمبادا ميكس المقرمشة.. طعم يبدأ من المحيط ويسعد كل العيلة!',
    'ar-EG-SalmaNeural',
    'ad_lambada_voiceover.mp3',
    '+0Hz',
    '+4%'
  );

  await gen(
    'شكراً لمتابعتكم هذه الحلقة على NOUB Studio. معاً نحو إعلام ذكي وإبداعي.. نوب ستوديو: قيادة بشرية، ومدعوم بالذكاء.',
    'ar-EG-ShakirNeural',
    'show_outro_voiceover.mp3',
    '-2Hz',
    '-2%'
  );

  // 2. Generate each demo episode beat
  for (const d of DEMO_PRODUCTIONS) {
    for (let sIdx = 0; sIdx < d.segments.length; sIdx++) {
      const seg = d.segments[sIdx];
      for (let b = 0; b < seg.beats.length; b++) {
        const beat = seg.beats[b];
        const filename = `${d.id}_beat_${sIdx}_${b}.mp3`;
        let voice = 'ar-EG-ShakirNeural';
        let pitch = '+0Hz';
        if (beat.guestSlot === 'C') {
          voice = 'ar-EG-ShakirNeural';
          pitch = '-4Hz'; // distinct deeper timbre for Host C
        } else if (beat.speaker === 'B') {
          voice = 'ar-EG-SalmaNeural'; // Salma for Host B
        }
        await gen(beat.text, voice, filename, pitch, '+1%');
      }
    }
  }
  console.log('ALL PRE-RENDERED AUDIO CLIPS CREATED SUCCESSFULLY!');
}

main().catch(console.error);
