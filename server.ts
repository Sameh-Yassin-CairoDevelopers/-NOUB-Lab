import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

// Audio TTS requires v1beta on @google/genai
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_VOICES = new Set([
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Zephyr',
  'Aoede',
  'Leda',
  'Orus',
  'Callirrhoe',
  'Autonoe',
  'Enceladus',
  'Iapetus',
]);

// In-memory LRU + temp disk cache so generated TTS audio survives restarts without re-burning daily quota
const MAX_TTS_CACHE = 80;
const ttsCache = new Map<string, { data: string; mimeType: string }>();
const ttsInFlight = new Map<string, Promise<{ data: string; mimeType: string }>>();
const TTS_DISK_CACHE_DIR = path.join(os.tmpdir(), 'noub-tv-tts-cache');
try {
  fs.mkdirSync(TTS_DISK_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if tmpdir unwritable
}

let ttsQuotaNotified = false;
const TTS_KEY_HASH = process.env.GEMINI_API_KEY
  ? crypto.createHash('sha256').update(process.env.GEMINI_API_KEY).digest('hex').slice(0, 16)
  : 'none';
const TTS_COOLDOWN_FILE = path.join(TTS_DISK_CACHE_DIR, `_cooldown_${TTS_KEY_HASH}.json`);
let ttsCooldownUntil = (() => {
  try {
    if (fs.existsSync(TTS_COOLDOWN_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TTS_COOLDOWN_FILE, 'utf8')) as { until?: number };
      if (typeof parsed?.until === 'number' && parsed.until > Date.now()) {
        return parsed.until;
      }
    }
  } catch {
    // Ignore corrupt cooldown file
  }
  return 0;
})();

function saveTtsCooldown(untilMs: number) {
  ttsCooldownUntil = untilMs;
  try {
    fs.writeFileSync(TTS_COOLDOWN_FILE, JSON.stringify({ until: untilMs }), 'utf8');
  } catch {
    // Ignore cooldown persistence errors
  }
}

function hashCacheKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 32);
}

function readDiskTtsCache(key: string): { data: string; mimeType: string } | null {
  try {
    const filePath = path.join(TTS_DISK_CACHE_DIR, `${hashCacheKey(key)}.json`);
    if (!fs.existsSync(filePath)) return null;
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { data?: string; mimeType?: string };
    if (typeof raw?.data === 'string' && raw.data.length > 0) {
      return { data: raw.data, mimeType: raw.mimeType || 'audio/wav' };
    }
  } catch {
    // Ignore corrupt cache entry
  }
  return null;
}

function writeDiskTtsCache(key: string, val: { data: string; mimeType: string }) {
  try {
    const filePath = path.join(TTS_DISK_CACHE_DIR, `${hashCacheKey(key)}.json`);
    fs.writeFileSync(filePath, JSON.stringify(val), 'utf8');
  } catch {
    // Ignore disk cache write errors
  }
}

function parseRetryAfterMs(msg: string): number {
  const hMatch = /(\d+)\s*h/i.exec(msg);
  const mMatch = /(\d+)\s*m/i.exec(msg);
  const sMatch = /(\d+)\s*s/i.exec(msg);
  const totalSec =
    (hMatch ? Number(hMatch[1]) * 3600 : 0) +
    (mMatch ? Number(mMatch[1]) * 60 : 0) +
    (sMatch ? Number(sMatch[1]) : 0);
  if (totalSec > 0) {
    return Math.min(totalSec * 1000, 6 * 3600 * 1000);
  }
  return 15 * 60 * 1000;
}

function cacheSet(key: string, val: { data: string; mimeType: string }) {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, val);
  if (ttsCache.size > MAX_TTS_CACHE) {
    const oldest = ttsCache.keys().next().value;
    if (oldest !== undefined) ttsCache.delete(oldest);
  }
  writeDiskTtsCache(key, val);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const now = Date.now();
    const quotaLimited = now < ttsCooldownUntil;
    res.json({
      ok: true,
      ttsAvailable: Boolean(audioAi) && !quotaLimited,
      ttsKeyConfigured: Boolean(audioAi),
      ttsQuotaLimited: quotaLimited,
      retryAfterSec: quotaLimited ? Math.ceil((ttsCooldownUntil - now) / 1000) : 0,
    });
  });

  // Safe allowlisted public Arabic tech / Egypt RSS feeds (no user-supplied URLs to prevent SSRF)
  const RSS_FEEDS: Array<{ name: string; url: string }> = [
    {
      name: 'Google News Tech AR',
      url: 'https://news.google.com/rss/search?q=%D8%A7%D9%84%D8%AA%D8%B7%D8%A8%D9%8A%D9%82%D8%A7%D8%AA+%D8%A7%D9%84%D8%B0%D9%83%D9%8A%D8%A9+%D9%85%D8%B5%D8%B1&hl=ar&gl=EG&ceid=EG:ar',
    },
    {
      name: 'Al Jazeera Tech',
      url: 'https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f779/73d0e1b4-532f-45ef-b135-bfdff8b8cab9',
    },
    {
      name: 'BBC Arabic',
      url: 'https://feeds.bbci.co.uk/arabic/rss.xml',
    },
  ];
  let rssCache: { ts: number; items: string[]; source: string } | null = null;
  const RSS_TTL_MS = 15 * 60 * 1000;

  function decodeBasicEntities(input: string): string {
    return input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractRssHeadlines(xml: string, limit = 10): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    const itemRegex = /<item\b[\s\S]*?<\/item>/gi;
    let m: RegExpExecArray | null;
    while ((m = itemRegex.exec(xml)) !== null && out.length < limit) {
      const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(m[0]);
      if (!titleMatch) continue;
      let clean = decodeBasicEntities(titleMatch[1]);
      // Drop trailing source suffix added by Google News for crisp ticker headlines
      const dashIdx = clean.lastIndexOf(' - ');
      if (dashIdx > 24) clean = clean.slice(0, dashIdx).trim();
      if (clean.length < 14 || clean.length > 160) continue;
      if (seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
    return out;
  }

  app.get('/api/rss', async (_req, res) => {
    try {
      if (rssCache && Date.now() - rssCache.ts < RSS_TTL_MS && rssCache.items.length > 0) {
        res.json({ ok: true, items: rssCache.items, source: rssCache.source, cached: true });
        return;
      }

      for (const feed of RSS_FEEDS) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const resp = await fetch(feed.url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'NOUB-TV-Studio/1.0' },
          });
          if (!resp.ok) continue;
          const xml = await resp.text();
          const items = extractRssHeadlines(xml, 10);
          if (items.length > 0) {
            rssCache = { ts: Date.now(), items, source: feed.name };
            res.json({ ok: true, items, source: feed.name, cached: false });
            return;
          }
        } catch {
          // Try next allowlisted feed
        } finally {
          clearTimeout(timeout);
        }
      }

      res.json({ ok: false, items: [], source: '' });
    } catch {
      res.json({ ok: false, items: [], source: '' });
    }
  });

  app.post('/api/tts', async (req, res) => {
    try {
      if (!audioAi) {
        res.status(503).json({
          error: 'TTS_KEY_MISSING',
          message: 'مفتاح الصوت غير مهيأ على الخادم. يرجى تفعيله من إعدادات الأسرار.',
        });
        return;
      }

      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!text) {
        res.status(400).json({ error: 'EMPTY_TEXT', message: 'Text is required.' });
        return;
      }
      if (text.length > 900) {
        res.status(400).json({ error: 'TEXT_TOO_LONG', message: 'Please split lines longer than 900 characters.' });
        return;
      }

      const requestedVoice = typeof req.body?.voice === 'string' ? req.body.voice : 'Charon';
      const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Charon';
      const hasArabic = /[\u0600-\u06FF]/.test(text);
      const language =
        typeof req.body?.language === 'string' && req.body.language.length > 0
          ? req.body.language
          : hasArabic
            ? 'ar-XA'
            : 'en-US';
      const style =
        typeof req.body?.style === 'string' && req.body.style.trim().length > 0
          ? req.body.style.trim().slice(0, 120)
          : hasArabic
            ? 'Clear, warm, poised Arabic television news broadcast anchor'
            : 'Clear, warm, poised television news broadcast anchor';

      const cacheKey = `${voice}|${language}|${style}|${text}`;
      const memCached = ttsCache.get(cacheKey);
      if (memCached) {
        res.json({
          data: memCached.data,
          mimeType: memCached.mimeType,
          voice,
          cached: true,
        });
        return;
      }

      const diskCached = readDiskTtsCache(cacheKey);
      if (diskCached) {
        cacheSet(cacheKey, diskCached);
        res.json({
          data: diskCached.data,
          mimeType: diskCached.mimeType,
          voice,
          cached: true,
        });
        return;
      }

      // Respect active 429 cooldown without hammering upstream or flooding logs
      const now = Date.now();
      if (now < ttsCooldownUntil) {
        const retryAfterSec = Math.max(1, Math.ceil((ttsCooldownUntil - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: 'QUOTA_EXCEEDED',
          retryAfterSec,
          message: 'تم الوصول للحد اليومي المجاني للصوت السحابي — تم التبديل تلقائياً لصوت المتصفح.',
        });
        return;
      }

      let pending = ttsInFlight.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const interaction = await audioAi.interactions.create({
            model: 'gemini-3.8-flash-lite-tts',
            input: [
              {
                type: 'text',
                text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ],
              },
            ],
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: [
                {
                  language,
                  voice,
                },
              ],
            },
            store: false,
          });

          const audio = interaction.output_audio;
          if (!audio?.data) {
            throw new Error('EMPTY_AUDIO');
          }
          const mimeType = audio.mime_type || 'audio/wav';
          const result = { data: audio.data, mimeType };
          cacheSet(cacheKey, result);
          return result;
        })().finally(() => {
          ttsInFlight.delete(cacheKey);
        });
        ttsInFlight.set(cacheKey, pending);
      }

      const synthesized = await pending;
      ttsQuotaNotified = false;
      res.json({
        data: synthesized.data,
        mimeType: synthesized.mimeType,
        voice,
        cached: false,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'TTS request failed';
      const isQuota = /429|RESOURCE_EXHAUSTED|rate limit/i.test(msg);
      const isKeyErr = /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg);

      if (isQuota) {
        const cooldownMs = parseRetryAfterMs(msg);
        saveTtsCooldown(Date.now() + cooldownMs);
        if (!ttsQuotaNotified) {
          ttsQuotaNotified = true;
          console.warn('[/api/tts] Free-tier rate limit reached; pausing cloud TTS requests and using browser fallback.');
        }
        const retryAfterSec = Math.ceil(cooldownMs / 1000);
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          error: 'QUOTA_EXCEEDED',
          retryAfterSec,
          message: 'تم الوصول للحد اليومي للصوت السحابي — يعمل الآن بالصوت البديل تلقائياً.',
        });
        return;
      }

      console.warn('[/api/tts] warning:', msg);
      const status = isKeyErr ? 403 : 500;
      res.status(status).json({
        error: isKeyErr ? 'KEY_INVALID' : 'TTS_FAILED',
        message: msg,
      });
    }
  });

  if (!isProd) {
    app.use(express.static(path.resolve(__dirname, 'public')));
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOUB TV Studio server running on http://localhost:${PORT} (TTS: ${audioAi ? 'ready' : 'unavailable'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
