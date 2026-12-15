// Worker d'identification : fait tourner BirdNET+ V3.0 (son -> espèces) et le
// géomodèle BirdNET+ V4.0 (lieu + semaine -> espèces probables) avec ONNX Runtime Web.
// Inspiré de ort-worker.js de birdnet-team/real-time-pwa (MIT).
let ort = null, audio = null, geo = null;

async function init(m) {
  ort = await import(m.ortModule);
  ort.env.wasm.wasmPaths = m.wasmPaths;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.logLevel = 'error';
  const t0 = performance.now();
  audio = await ort.InferenceSession.create(new Uint8Array(m.audioModel), {
    executionProviders: ['wasm'], graphOptimizationLevel: 'all',
  });
  if (m.geoModel) {
    geo = await ort.InferenceSession.create(new Uint8Array(m.geoModel), {
      executionProviders: ['wasm'], graphOptimizationLevel: 'all',
      extra: { session: { disable_quant_qdq: '1' } },
    });
  }
  return { ms: performance.now() - t0 };
}

async function run(m) {
  const input = new ort.Tensor('float32', m.audio, [1, m.audio.length]);
  const out = await audio.run({ input }, ['predictions']);
  const scores = Float32Array.from(out.predictions.data);
  return [{ scores }, [scores.buffer]];
}

async function runGeo(m) {
  const input = new ort.Tensor('float32', Float32Array.from([m.lat, m.lon, m.week]), [1, 3]);
  const out = await geo.run({ input }, ['probabilities']);
  const scores = Float32Array.from(out.probabilities.data);
  return [{ scores }, [scores.buffer]];
}

self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'init') { self.postMessage({ type: 'ready', id: m.id, ...(await init(m)) }); return; }
    const t0 = performance.now();
    const [res, tr] = m.type === 'geo' ? await runGeo(m) : await run(m);
    self.postMessage({ type: 'result', id: m.id, ms: performance.now() - t0, ...res }, tr);
  } catch (e) {
    self.postMessage({ type: 'error', id: m.id, error: String((e && e.message) || e) });
  }
};
