/* speak.js: shared voice for Theo's games.
 *
 * Plain <script src="speak.js"></script>; exposes window.Speak.
 *   Speak.speak(text, { lang: 'en' | 'ru' })  -> Promise that resolves when speech ends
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
  let proxyDownUntil = 0;  // skip the proxy for a while after it fails
  const decoded = new Map(); // text -> AudioBuffer, for lines that must start with no delay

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
      const code = lang === 'ru' ? 'ru-RU' : 'en-US';
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = code; u.rate = 0.88; u.pitch = 1.1; u.volume = 1;
      const vv = speechSynthesis.getVoices();
      const pick = lang === 'ru'
        ? vv.find(v => v.lang && v.lang.startsWith('ru'))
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
        const res = await fetch(`${PROXY}/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang }),
        });
        if (!res.ok) throw new Error(res.status);
        const buf = await res.arrayBuffer();
        idbSet(text, buf.slice(0));
        if (my !== token) return;
        return playBuffer(await ac.decodeAudioData(buf));
      } catch (e) {
        proxyDownUntil = Date.now() + 60000;
      }
    }
    if (my !== token) return;
    return speakFallback(text, lang);
  }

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
          const res = await fetch(`${PROXY}/tts`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }),
          });
          if (!res.ok) throw new Error(res.status);
          buf = await res.arrayBuffer();
          idbSet(text, buf.slice(0));
        }
        decoded.set(text, await audio().decodeAudioData(buf.slice(0)));
      } catch (e) { proxyDownUntil = Date.now() + 60000; }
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
