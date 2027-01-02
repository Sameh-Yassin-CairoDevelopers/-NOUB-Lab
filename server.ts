import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const supabasePublic = Boolean(
      process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY,
    );
    const serverAdminReady = Boolean(
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
    );
    res.json({
      ok: true,
      service: 'NOUB Studio',
      version: '1.2.0-phase5',
      audioMode: 'neural-egyptian-edge-tts-and-local-mix',
      paidTtsEnabled: false,
      edgeTtsReady: true,
      supabaseConfigured: supabasePublic,
      backendHosting: true,
      serverCreditsSettlementReady: serverAdminReady,
      rssProxyReady: true,
    });
  });

  // Zero-cost Neural Edge TTS endpoint (supports ar-EG-SalmaNeural & ar-EG-ShakirNeural)
  let edgeTtsClient: any = null;
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voice = 'ar-EG-SalmaNeural', pitch = '+0Hz', rate = '+0%' } = req.body || {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ ok: false, error: 'Text is required' });
        return;
      }
      const clean = text.trim().slice(0, 2500);

      // Lazy import EdgeTTS
      if (!edgeTtsClient) {
        const { EdgeTTS } = await import('@andresaya/edge-tts');
        edgeTtsClient = new EdgeTTS();
      }

      await edgeTtsClient.synthesize(clean, voice, {
        outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
        pitch: String(pitch || '+0Hz'),
        rate: String(rate || '+0%'),
      });

      const audioBuf = edgeTtsClient.toBuffer();
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', audioBuf.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioBuf);
    } catch (err: any) {
      console.error('EdgeTTS generation error:', err);
      res.status(500).json({ ok: false, error: err?.message || 'TTS generation failed' });
    }
  });

  app.get('/api/tts', async (req, res) => {
    try {
      const text = String(req.query.text || '').trim();
      const voice = String(req.query.voice || 'ar-EG-SalmaNeural');
      const pitch = String(req.query.pitch || '+0Hz');
      const rate = String(req.query.rate || '+0%');
      if (!text) {
        res.status(400).json({ ok: false, error: 'Text query parameter is required' });
        return;
      }
      if (!edgeTtsClient) {
        const { EdgeTTS } = await import('@andresaya/edge-tts');
        edgeTtsClient = new EdgeTTS();
      }
      await edgeTtsClient.synthesize(text.slice(0, 2500), voice, {
        outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
        pitch,
        rate,
      });
      const audioBuf = edgeTtsClient.toBuffer();
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', audioBuf.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(audioBuf);
    } catch (err: any) {
      console.error('EdgeTTS GET error:', err);
      res.status(500).json({ ok: false, error: err?.message || 'TTS generation failed' });
    }
  });

  // Safe allowlisted public RSS feeds (no user-supplied URLs to prevent SSRF)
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
            headers: { 'User-Agent': 'NOUB-Studio/1.0' },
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
    console.log(`NOUB Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
