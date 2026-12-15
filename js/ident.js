// Identification en direct des espèces, avec BirdNET+ V3.0 et son géomodèle.
// Le regroupement des fenêtres (Pooler) et le filtre géographique adaptatif sont
// repris de birdnet-team/real-time-pwa, public/js/birdnet/post-process.js (licence MIT,
// Copyright (c) 2025-2026 BirdNET-Team), eux-mêmes portés de BirdNET Live.
const base = new URL('./', document.baseURI).href;
const U = p => new URL(p, base).href;
const FILES = {
  audio: { url: U('models/v3/birdnetplus-v3.0-global10k-fp16-bnl.onnx'), size: 68200000, label: 'modèle de sons' },
  geo: { url: U('models/geo/birdnetplus-geomodel-v4.0-global17k-int8.onnx'), size: 9900000, label: 'modèle géographique' },
};
const CACHE = 'oiseaux-modeles-v1';
const SR = 32000, WIN = 3 * SR, KEEP = 30 * SR;

/* ---------------- téléchargement avec cache ---------------- */
async function fetchCached(f, onProgress) {
  let cache = null;
  try { cache = await caches.open(CACHE); } catch (e) { /* pas de Cache API (navigation privée) */ }
  if (cache) {
    const hit = await cache.match(f.url);
    if (hit) return hit.arrayBuffer();
  }
  const res = await fetch(f.url);
  if (!res.ok) throw new Error('Téléchargement impossible (' + res.status + ') : ' + f.label);
  const total = +res.headers.get('content-length') || f.size;
  const reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    onProgress && onProgress({ label: f.label, loaded: got, total });
  }
  const buf = new Uint8Array(got);
  let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  if (cache) { try { await cache.put(f.url, new Response(buf.slice().buffer)); } catch (e) { /* quota */ } }
  return buf.buffer;
}

/* ---------------- rééchantillonnage vers 32 kHz ---------------- */
class Resampler {
  constructor(inRate, outRate = SR) {
    this.same = Math.abs(inRate - outRate) < 1;
    this.r = inRate / outRate;
    const N = 63, fc = 0.47 * Math.min(inRate, outRate) / inRate;
    const h = new Float32Array(N); let s = 0;
    for (let i = 0; i < N; i++) {
      const x = i - (N - 1) / 2;
      const sinc = x === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * x) / (Math.PI * x);
      const w = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)) + 0.08 * Math.cos(4 * Math.PI * i / (N - 1));
      h[i] = sinc * w; s += h[i];
    }
    for (let i = 0; i < N; i++) h[i] /= s;
    this.h = h; this.hist = new Float32Array(N - 1); this.prev = 0; this.t = 0;
  }
  process(x) {
    if (this.same) return Float32Array.from(x);
    const h = this.h, N = h.length, L = x.length;
    const buf = new Float32Array(N - 1 + L); buf.set(this.hist); buf.set(x, N - 1);
    const y = new Float32Array(L);
    for (let n = 0; n < L; n++) { let a = 0; for (let k = 0; k < N; k++) a += h[k] * buf[n + N - 1 - k]; y[n] = a; }
    this.hist = buf.slice(buf.length - (N - 1));
    const out = []; let p = this.t;
    while (p <= L - 1) {
      const i = Math.floor(p), f = p - i;
      const a = i < 0 ? this.prev : y[i], b = i + 1 < L ? y[i + 1] : a;
      out.push(a + (b - a) * f); p += this.r;
    }
    this.t = p - L; this.prev = y[L - 1];
    return Float32Array.from(out);
  }
}

/* ---------------- post-traitement (repris de BirdNET Live via real-time-pwa, MIT) ---------------- */
const POOL = { maxWindows: 5, alpha: 5, maxAge: 10, minSupport: 2, supportFrac: 0.6, supportFloor: 0.25, immediate: 0.98 };
const sigmoid = x => (x >= 20 ? 1 : x <= -20 ? 0 : 1 / (1 + Math.exp(-x)));
function sensitize(scores, s) {
  if (s === 1) return scores;
  const o = new Float32Array(scores.length);
  for (let i = 0; i < scores.length; i++) { const p = Math.min(1 - 1e-7, Math.max(1e-7, scores[i])); o[i] = sigmoid(Math.log(p / (1 - p)) + (s - 1) * 5); }
  return o;
}
function logMeanExp(ws, a) {
  if (ws.length === 1) return Float32Array.from(ws[0]);
  const n = ws[0].length, o = new Float32Array(n);
  for (let c = 0; c < n; c++) { let s = 0; for (const w of ws) s += Math.exp(a * w[c]); o[c] = Math.log(s / ws.length) / a; }
  return o;
}
class Pooler {
  constructor() { this.recent = []; this.confirmed = new Set(); }
  push(raw, t, { threshold, sensitivity, factor }) {
    const p = POOL;
    this.recent.push({ t, scores: raw });
    while (this.recent.length > p.maxWindows) this.recent.shift();
    const ws = this.recent.filter(w => t - w.t >= 0 && t - w.t <= p.maxAge).map(w => sensitize(w.scores, sensitivity));
    const pooled = logMeanExp(ws, p.alpha);
    for (let i = 0; i < pooled.length; i++) pooled[i] *= factor[i];
    const sup = Math.min(1, Math.max(p.supportFloor, threshold * p.supportFrac)), last = ws[ws.length - 1];
    const passes = i => {
      if (this.confirmed.has(i) || last[i] >= p.immediate) return true;
      let n = 0; for (const w of ws) if (w[i] >= sup && ++n >= p.minSupport) return true;
      return false;
    };
    let found = [];
    for (let i = 0; i < pooled.length; i++) if (pooled[i] > 0 && pooled[i] >= threshold && passes(i)) found.push({ i, conf: pooled[i] });
    found.sort((a, b) => b.conf - a.conf); found = found.slice(0, 10);
    for (const d of found) { let pk = d.conf; for (const w of ws) { const s = w[d.i] * factor[d.i]; if (s > pk) pk = s; } d.conf = Math.min(1, pk); }
    found.sort((a, b) => b.conf - a.conf);
    this.confirmed = new Set(found.map(d => d.i));
    return found;
  }
}
const geoWeek = (d = new Date()) => d.getMonth() * 4 + Math.min(3, Math.floor((d.getDate() - 1) / 7)) + 1;
function abundantFrom(vals) {
  const s = vals.filter(v => v >= 0.03).sort((a, b) => b - a);
  if (!s.length) return 0.7;
  return Math.max(0.2, s[Math.min(s.length, Math.max(1, Math.ceil(0.08 * s.length))) - 1]);
}
const logit = x => { const c = Math.min(1 - 1e-9, Math.max(1e-9, x)); return Math.log(c / (1 - c)); };
function geoFilter(dets, geoOf, neutral, threshold, isSound) {
  const n = Math.min(neutral, 0.9), t = Math.min(0.9, Math.max(0.01, threshold));
  const lt = logit(t), li = logit(0.99), ln = logit(n), span = li - lt;
  return dets.filter(d => {
    if (isSound(d.i) || d.conf >= 0.99) return true;
    const g = geoOf(d.i) ?? n, lc = logit(d.conf), ramp = Math.min(1, Math.max(0, (li - lc) / span));
    return lc + Math.pow(ramp, 1.1) * (logit(g) - ln) >= lt;
  });
}

/* ---------------- catalogue des espèces ---------------- */
const catalog = {
  ready: null,
  load() {
    if (!this.ready) this.ready = (async () => {
      const [lab, geoIdx, especes] = await Promise.all([
        fetch(U('models/v3/labels.json')).then(r => r.json()),
        fetch(U('models/geo/index.json')).then(r => r.json()),
        fetch(U('data/especes.json')).then(r => r.json()),
      ]);
      this.classes = lab.classes; this.count = lab.species.length;
      this.sci = lab.species.map(s => s[0]); this.en = lab.species.map(s => s[1]);
      this.fr = lab.species.map(s => s[2]); this.cls = Uint8Array.from(lab.species, s => s[3]);
      this.factor = new Float32Array(this.count).fill(1);
      for (const [i, f] of lab.factor) this.factor[i] = f;
      this.sound = this.classes.indexOf('Sound');
      this.geoIdx = geoIdx; this.especes = especes;
      this.bySci = new Map(this.sci.map((s, i) => [s, i]));
      return this;
    })();
    return this.ready;
  },
  name(i) { return this.fr[i] || this.en[i]; },
};

/* ---------------- worker ---------------- */
let worker = null, seq = 0;
const pending = new Map();
function call(msg, transfer) {
  return new Promise((res, rej) => {
    const id = ++seq; pending.set(id, { res, rej });
    worker.postMessage({ ...msg, id }, transfer || []);
  });
}
function onWorker({ data: m }) {
  const p = pending.get(m.id); if (!p) return;
  pending.delete(m.id);
  m.type === 'error' ? p.rej(new Error(m.error)) : p.res(m);
}

/* ---------------- détecteur ---------------- */
const Ident = {
  state: 'off', error: '', loadMs: 0, lastMs: 0,
  settings: { threshold: 0.35, sensitivity: 1, rate: 1, geoFilter: true },
  geo: null, place: null,
  journal: new Map(),
  onResult: null, onState: null,
  catalog,
  _setState(s, extra) { this.state = s; Object.assign(this, extra || {}); this.onState && this.onState(this); },

  load(onProgress) {
    if (this.loading) return this.loading;
    this._setState('loading', { error: '', progress: null });
    this.loading = (async () => {
      await catalog.load();
      const prog = p => { this.progress = p; onProgress && onProgress(p); this.onState && this.onState(this); };
      const audio = await fetchCached(FILES.audio, prog);
      const geo = await fetchCached(FILES.geo, prog);
      worker = new Worker(U('js/id-worker.js'), { type: 'module' });
      worker.onmessage = onWorker;
      worker.onerror = e => this._setState('error', { error: 'Le moteur a planté (' + (e.message || 'mémoire insuffisante ?') + ')' });
      this._setState('loading', { progress: { label: 'démarrage du moteur', loaded: 0, total: 0 } });
      const r = await call({ type: 'init', ortModule: U('vendor/onnxruntime-web/ort.wasm.min.mjs'), wasmPaths: U('vendor/onnxruntime-web/'), audioModel: audio, geoModel: geo }, [audio, geo]);
      this._setState('ready', { loadMs: r.ms, progress: null });
      if (this.place) this.setLocation(this.place.lat, this.place.lon);
      return this;
    })();
    this.loading.catch(e => { this.loading = null; this._setState('error', { error: String(e.message || e) }); });
    return this.loading;
  },

  async setLocation(lat, lon) {
    this.place = { lat, lon };
    if (this.state !== 'ready') return;
    const r = await call({ type: 'geo', lat, lon, week: geoWeek() });
    const scores = new Float32Array(catalog.count).fill(NaN), own = [];
    catalog.geoIdx.forEach((li, k) => { if (li >= 0) { scores[li] = r.scores[k]; own.push(r.scores[k]); } });
    this.geo = { scores, neutral: abundantFrom(own) };
    this.onState && this.onState(this);
  },
  clearLocation() { this.place = null; this.geo = null; this.onState && this.onState(this); },
  /** Espèces probables ici et cette semaine (oiseaux seulement), triées. */
  expected(min = 0.03) {
    if (!this.geo) return [];
    const o = [];
    for (let i = 0; i < catalog.count; i++) { const g = this.geo.scores[i]; if (g >= min && catalog.cls[i] === 0) o.push({ i, geo: g }); }
    return o.sort((a, b) => b.geo - a.geo);
  },

  start(sampleRate) {
    this.stop();
    this.session = { rs: new Resampler(sampleRate), ring: new Float32Array(KEEP), written: 0, next: WIN, pooler: new Pooler(), busy: false, t0: performance.now() };
  },
  stop() { this.session = null; },
  resetJournal() { this.journal.clear(); },

  push(pcm) {
    const s = this.session; if (!s) return;
    const out = s.rs.process(pcm), n = s.ring.length;
    for (let i = 0, w = s.written % n; i < out.length; i++, w = (w + 1) % n) s.ring[w] = out[i];
    s.written += out.length;
    this._pump(s);
  },
  _pump(s) {
    if (s.busy || this.session !== s || this.state !== 'ready') return;
    const hop = Math.round(SR / this.settings.rate), oldest = s.written - s.ring.length;
    while (s.next - WIN < oldest) s.next += hop;
    if (s.next < s.written - 2 * hop) s.next = s.written - ((s.written - s.next) % hop);   // trop de retard : on saute
    if (s.written < s.next) return;
    const end = s.next, start = end - WIN; s.next += hop;
    const a = new Float32Array(WIN), n = s.ring.length;
    for (let i = start, k = 0; i < end; i++, k++) a[k] = s.ring[i % n];
    this._run(s, a, start / SR);
  },
  async _run(s, a, t) {
    s.busy = true;
    let r;
    try { r = await call({ type: 'run', audio: a }, [a.buffer]); }
    catch (e) { s.busy = false; console.error('identification', e); setTimeout(() => this._pump(s), 1500); return; }
    if (this.session !== s) return;
    this.lastMs = r.ms;
    const st = this.settings;
    let found = s.pooler.push(r.scores, t, { threshold: st.threshold, sensitivity: st.sensitivity, factor: catalog.factor });
    const isSound = i => catalog.cls[i] === catalog.sound, g = this.geo;
    if (g) {
      if (st.geoFilter) found = geoFilter(found, i => (Number.isNaN(g.scores[i]) ? undefined : g.scores[i]), g.neutral, st.threshold, isSound);
      found = found.filter(d => isSound(d.i) || !Number.isNaN(g.scores[d.i]));
    }
    const now = Date.now();
    const dets = found.map(d => {
      const e = { i: d.i, conf: d.conf, geo: g && !Number.isNaN(g.scores[d.i]) ? g.scores[d.i] : null, name: catalog.name(d.i), sci: catalog.sci[d.i], sound: isSound(d.i) };
      const j = this.journal.get(d.i);
      if (j) { j.last = now; j.best = Math.max(j.best, d.conf); j.n++; } else this.journal.set(d.i, { i: d.i, first: now, last: now, best: d.conf, n: 1 });
      return e;
    });
    this.onResult && this.onResult({ detections: dets, ms: r.ms, t });
    s.busy = false;
    this._pump(s);
  },

  /** Analyse d'un son complet (tests, fichiers) : fenêtres de 3 s, scores bruts. */
  async scoreClip(pcm32k) {
    const out = [];
    for (let s = 0; s + WIN <= pcm32k.length; s += WIN) {
      const a = pcm32k.slice(s, s + WIN);
      const r = await call({ type: 'run', audio: a }, [a.buffer]);
      let best = []; r.scores.forEach((v, i) => { if (v > 0.3) best.push([catalog.name(i), +v.toFixed(2)]); });
      best.sort((x, y) => y[1] - x[1]); out.push({ t: s / SR, top: best.slice(0, 5), ms: r.ms });
    }
    return out;
  },
};
window.Ident = Ident;
window.dispatchEvent(new Event('ident-ready'));
