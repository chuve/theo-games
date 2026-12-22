/* speak.js: shared voice for Theo's games.
 *
 * Plain <script src="speak.js"></script>; exposes window.Speak.
 *   Speak.speak(text, { lang: 'en' | 'ru' | 'sv' })  -> Promise that resolves when speech ends
 *   Speak.stop()                              -> stop whatever is talking
 *   Speak.audio()                             -> the shared AudioContext (for sound effects)
 *   Speak.preload([texts], { lang })          -> fetch and decode lines ahead of time, so they
 *                                                play the instant they're needed (e.g. a countdown)
 *
 * Voice comes from the ElevenLabs proxy (tts-proxy/), cached in IndexedDB under the
 * same store as the older games ('tts-cache-v1'), so phrases are shared between games.
 * If the proxy can't be reached (e.g. running on localhost, where CORS blocks it), it
 * falls back to the browser's own speechSynthesis voice.
 *
 * Browsers only allow sound after the first click or key press. Anything spoken
 * before that is queued, and the latest queued line plays on the first interaction.
 */
(function () {
  const PROXY = 'https://tts.theo-games.chuve.co';
  let ctx = null;
  let current = null;      // { stop() } of whatever is playing
  let token = 0;           // bumps on every speak/stop so stale async work bails out
  let pending = null;      // [text, opts, resolve] waiting for the first user gesture
  let proxyDownUntil = 0;  // skip the proxy for a while, only when it is clearly unreachable
  let failStreak = 0;      // lines in a row the proxy could not provide
  const decoded = new Map(); // text -> AudioBuffer, for lines that must start with no delay
  const inflight = new Map(); // text -> Promise<ArrayBuffer>, so the same line is never fetched twice at once

  function audio() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  const activated = () => !navigator.userActivation || navigator.userActivation.hasBeenActive;

  // ── IndexedDB cache ─────────────────────────────────────────────────────
  const idbReady = new Promise(res => {
    try {
      const r = indexedDB.open('tts-cache-v1', 1);
      r.onupgradeneeded = e => e.target.result.createObjectStore('audio');
      r.onsuccess = e => res(e.target.result);
      r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  async function idbGet(key) {
    const db = await idbReady; if (!db) return null;
    return new Promise(res => {
      const r = db.transaction('audio').objectStore('audio').get(key);
      r.onsuccess = () => res(r.result ?? null); r.onerror = () => res(null);
    });
  }
  async function idbSet(key, val) {
    const db = await idbReady; if (!db) return;
    try { db.transaction('audio', 'readwrite').objectStore('audio').put(val, key); } catch (e) {}
  }

  // ── Playback ────────────────────────────────────────────────────────────
  function playBuffer(buf) {
    return new Promise(res => {
      const ac = audio(), src = ac.createBufferSource();
      src.buffer = buf; src.connect(ac.destination);
      src.onended = () => res();
      src.start();
      current = { stop() { try { src.onended = null; src.stop(); } catch (e) {} res(); } };
    });
  }

  function speakFallback(text, lang) {
    return new Promise(res => {
      if (!window.speechSynthesis) return res();
      const code = { ru: 'ru-RU', sv: 'sv-SE' }[lang] || 'en-US';
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = code; u.rate = 0.88; u.pitch = 1.1; u.volume = 1;
      const vv = speechSynthesis.getVoices();
      const pick = lang !== 'en'
        ? vv.find(v => v.lang && v.lang.startsWith(lang))
        : vv.find(v => v.lang.startsWith('en') && /samantha|karen|moira|zoe|victoria|female/i.test(v.name))
          || vv.find(v => v.lang.startsWith('en'));
      if (pick) u.voice = pick;
      u.onend = u.onerror = () => res();
      speechSynthesis.speak(u);
      current = { stop() { speechSynthesis.cancel(); res(); } };
    });
  }

  function stop() {
    token++;
    if (current) { const c = current; current = null; c.stop(); }
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (pending) { pending[2](); pending = null; }
  }

  async function speak(text, opts = {}) {
    const lang = opts.lang || 'en';
    stop();
    const my = token;
    if (!activated()) return new Promise(res => { pending = [text, opts, res]; });

    const ac = audio();
    if (ac.state === 'suspended') { try { await ac.resume(); } catch (e) {} }
    if (my !== token) return;

    if (decoded.has(text)) return playBuffer(decoded.get(text));
    try {
      const stored = await idbGet(text);
      if (my !== token) return;
      if (stored) return playBuffer(await ac.decodeAudioData(stored.slice(0)));
    } catch (e) {}

    if (Date.now() > proxyDownUntil) {
      try {
        const buf = await fetchVoice(text, lang, true);
        if (my !== token) return;
        return playBuffer(await ac.decodeAudioData(buf.slice(0)));
      } catch (e) { /* this one line falls back; fetchVoice decides if the proxy is down */ }
    }
    if (my !== token) return;
    return speakFallback(text, lang);
  }

  // ── Fetching voice from the proxy ───────────────────────────────────────
  // ElevenLabs only allows a few requests at once, so requests take turns (one at a time),
  // and the line that is about to be spoken goes ahead of preloading. Busy (429) and
  // server errors are retried with short pauses. Only network failures (e.g. CORS on
  // localhost) or many failed lines in a row switch the proxy off for a while.
  const queue = [];
  let busy = false;
  function fetchVoice(text, lang, urgent) {
    if (inflight.has(text)) {
      if (urgent) { const q = queue.find(x => x.text === text); if (q) { queue.splice(queue.indexOf(q), 1); queue.unshift(q); } }
      return inflight.get(text);
    }
    const p = new Promise((resolve, reject) => {
      const job = { text, lang, resolve, reject };
      urgent ? queue.unshift(job) : queue.push(job);
      pump();
    });
    inflight.set(text, p);
    p.then(() => inflight.delete(text), () => inflight.delete(text));
    return p;
  }
  async function pump() {
    if (busy || !queue.length) return;
    busy = true;
    const job = queue.shift();
    try { job.resolve(await fetchWithRetry(job.text, job.lang)); failStreak = 0; }
    catch (e) {
      failStreak++;
      if (e.network || failStreak >= 3) { proxyDownUntil = Date.now() + 20000; failStreak = 0; }
      job.reject(e);
    }
    busy = false;
    pump();
  }
  async function fetchWithRetry(text, lang) {
    const waits = [700, 1800];
    for (let attempt = 0; ; attempt++) {
      let res;
      const ctrl = window.AbortController ? new AbortController() : null;
      const timer = ctrl && setTimeout(() => ctrl.abort(), 12000);
      try {
        res = await fetch(`${PROXY}/tts`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang }), signal: ctrl && ctrl.signal,
        });
      } catch (e) {
        clearTimeout(timer);
        // a timeout is worth one more try; anything else (offline, CORS) means the proxy is unreachable
        if (e.name === 'AbortError' && attempt < waits.length) { await sleep(waits[attempt]); continue; }
        const err = new Error('network'); err.network = e.name !== 'AbortError'; throw err;
      }
      clearTimeout(timer);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        idbSet(text, buf.slice(0));
        return buf;
      }
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < waits.length) { await sleep(waits[attempt] * (res.status === 429 ? 1.5 : 1)); continue; }
      throw new Error(res.status);
    }
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // Fetch (or read from the cache) and decode each line now. Works before the first click:
  // decoding doesn't need the AudioContext to be running. Lines the proxy can't provide
  // are skipped and will use the fallback voice when spoken.
  async function preload(texts, opts = {}) {
    const lang = opts.lang || 'en';
    for (const text of texts) {
      if (decoded.has(text)) continue;
      try {
        let buf = await idbGet(text);
        if (!buf) {
          if (Date.now() <= proxyDownUntil) continue;
          buf = await fetchVoice(text, lang, false);
        }
        decoded.set(text, await audio().decodeAudioData(buf.slice(0)));
      } catch (e) { /* skipped: this line will use the fallback voice if the proxy can't provide it later */ }
    }
  }

  function onFirstGesture() {
    const ac = audio();
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (pending) {
      const [text, opts, res] = pending; pending = null;
      speak(text, opts).then(res);
    }
  }
  addEventListener('pointerdown', onFirstGesture, { capture: true });
  addEventListener('keydown', onFirstGesture, { capture: true });

  window.Speak = { speak, stop, audio, preload };
})();
