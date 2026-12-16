import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile, rename, readdir } from 'node:fs/promises';
import path from 'node:path';

const app  = express();
const KEY   = process.env.ELEVEN_KEY   || '';
const VOICE = process.env.ELEVEN_VOICE || 'ErXwobaYiN019PkySvjV';
const ORIGIN = process.env.ALLOW_ORIGIN || 'https://theo-games.chuve.co';
const UPSTREAM = process.env.ELEVEN_BASE || 'https://api.elevenlabs.io';   // overridable for tests
const MAX_TEXT = 1000;

// ── Server-side cache ───────────────────────────────────────────────────────
// Every line ElevenLabs makes is saved as an MP3 in CACHE_DIR, so each line costs
// credits only once, whatever browser or device asks for it. The file name is a hash
// of voice + model + language + exact text, so changing the voice never mixes clips.
// In Coolify, mount a Persistent Storage volume at CACHE_DIR, or the cache is wiped
// on every redeploy. If the folder can't be written, the proxy still works, uncached.
const CACHE_DIR = process.env.CACHE_DIR || '/data/tts-cache';
let cacheOk = false;
try { await mkdir(CACHE_DIR, { recursive: true }); cacheOk = true; }
catch (e) { console.warn(`cache disabled: cannot use ${CACHE_DIR} (${e.code || e.message})`); }

const stats = { hits: 0, misses: 0, errors: 0 };
const inflight = new Map();   // key -> Promise<Buffer>: one upstream call per line, even if asked twice at once

const cacheKey = (model_id, lang, text) =>
  createHash('sha256').update(JSON.stringify([VOICE, model_id, lang, text])).digest('hex');
const cachePath = key => path.join(CACHE_DIR, key.slice(0, 2), `${key}.mp3`);

async function cacheRead(key) {
  if (!cacheOk) return null;
  try { return await readFile(cachePath(key)); } catch { return null; }
}
async function cacheWrite(key, buf) {
  if (!cacheOk) return;
  const file = cachePath(key), tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(tmp, buf);
    await rename(tmp, file);   // atomic: a half-written file is never served
  } catch (e) { console.warn('cache write failed:', e.message); }
}

class UpstreamError extends Error {
  constructor(status, body) { super(`upstream ${status}`); this.status = status; this.body = body; }
}
async function synthesize(text, model_id) {
  const upstream = await fetch(`${UPSTREAM}/v1/text-to-speech/${VOICE}`, {
    method: 'POST',
    headers: { 'Accept': 'audio/mpeg', 'Content-Type': 'application/json', 'xi-api-key': KEY },
    body: JSON.stringify({ text, model_id, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  });
  if (!upstream.ok) throw new UpstreamError(upstream.status, await upstream.text());
  return Buffer.from(await upstream.arrayBuffer());
}

// ── HTTP ────────────────────────────────────────────────────────────────────
app.use(express.json());

app.use((_req, res, next) => {
  res.set('Access-Control-Allow-Origin', ORIGIN);
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.set('Access-Control-Expose-Headers', 'X-Cache');
  next();
});

app.options('/tts', (_req, res) => res.sendStatus(204));

app.post('/tts', async (req, res) => {
  const text = req.body?.text?.trim();
  const lang = (req.body?.lang || 'en').toLowerCase();
  if (!text)  return res.status(400).json({ error: 'missing text' });
  if (text.length > MAX_TEXT) return res.status(413).json({ error: 'text too long' });

  // English uses the fast turbo model; any other language needs the
  // multilingual model so non-Latin text (e.g. Russian) is pronounced correctly.
  const model_id = lang.startsWith('en') ? 'eleven_turbo_v2' : 'eleven_multilingual_v2';
  const key = cacheKey(model_id, lang, text);

  const send = (buf, how) => {
    res.set('Content-Type', 'audio/mpeg');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Cache', how);
    res.send(buf);
  };

  const cached = await cacheRead(key);
  if (cached) { stats.hits++; return send(cached, 'HIT'); }
  if (!KEY) return res.status(503).json({ error: 'ELEVEN_KEY not configured' });

  try {
    let job = inflight.get(key);
    const shared = !!job;
    if (!job) {
      job = synthesize(text, model_id).then(async buf => { await cacheWrite(key, buf); return buf; });
      inflight.set(key, job);
      job.finally(() => inflight.delete(key)).catch(() => {});
    }
    const buf = await job;
    if (!shared) stats.misses++;
    send(buf, shared ? 'SHARED' : 'MISS');
  } catch (e) {
    stats.errors++;
    if (e instanceof UpstreamError) return res.status(e.status).send(e.body);
    res.status(502).json({ error: e.message });
  }
});

app.get('/health', async (_req, res) => {
  let files = null;
  if (cacheOk) {
    try {
      files = 0;
      for (const d of await readdir(CACHE_DIR)) {
        try { files += (await readdir(path.join(CACHE_DIR, d))).filter(f => f.endsWith('.mp3')).length; } catch {}
      }
    } catch {}
  }
  res.json({ ok: true, cache: cacheOk ? CACHE_DIR : false, files, ...stats });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`tts-proxy listening on :${port} (cache: ${cacheOk ? CACHE_DIR : 'off'})`));
