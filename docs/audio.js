// Background music and ambience of the showroom. The three pieces are original and were rendered from notes (compose.js); ambience and effects are synthesised in the browser. No outside recordings are used.
function ShowAudio(SND, api) {
  const cfg = { on: true, music: .55, amb: .5, fx: 1, ui: true, track: 'auto', ...(api.load() || {}) }, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hz = m => 440 * 2 ** ((m - 69) / 12);
  const TR = { hall: { name: '展館迎賓' }, sea: { name: '海上航行' }, march: { name: '甲板行進' } }; for (const k in TR) TR[k].k = k;
  let c = null, out, mus, amb, rev, now = null, timer = 0, started = false, ui = 0;
  const pick = () => cfg.track === 'auto' ? api.driving() ? 'march' : api.sea() ? 'sea' : 'hall' : cfg.track;
  function graph(ctx) {
    c = ctx; out = c.createGain(); const k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 3; out.connect(k); k.connect(c.destination); mus = c.createGain(); mus.gain.value = 0; mus.connect(out); amb = c.createGain(); amb.gain.value = 0; amb.connect(out);
    const n = c.sampleRate * 1.8 | 0, ir = c.createBuffer(1, n, c.sampleRate), d = ir.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += (Math.random() * 2 - 1 - l) * (.55 - .4 * t); d[i] = l * (1 - t) ** 3; } rev = { buffer: ir };
  }
  // the pieces are decoded when first needed; each repeat starts on the beat while the last chord still rings
  let load = null, live = [], next = 0; const fetchAll = () => load ||= api.data().then(D => { for (const k in D) { TR[k].b64 = D[k].mp3; TR[k].loop = D[k].loop; } });
  async function buf(T) { await fetchAll(); if (T.buf || T.wait) return; T.wait = true; try { const s = atob(T.b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); T.buf = await c.decodeAudioData(u.buffer); T.b64 = null; } finally { T.wait = false; } }
  function piece(T, t) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = T.buf; s.connect(g); g.connect(mus); s.start(t); const v = { s, g, T }; live.push(v); s.onended = () => { live = live.filter(q => q !== v); g.disconnect(); }; next = t + T.loop; }
  function run() { if (!c || !started || !cfg.on || document.hidden || !cfg.music) return; const T = TR[pick()], t = c.currentTime; mus.gain.setTargetAtTime(level(), t, .5); if (!T.buf) { if (!T.wait) buf(T).then(run).catch(e => console.error(e)); return; }
    if (now !== T) { for (const v of live) { v.g.gain.setTargetAtTime(0, t, .5); v.s.stop(t + 3); } now = T; piece(T, t + (live.length ? 1.1 : .15)); api.changed(); } else if (next < t + 1) piece(T, Math.max(next, t + .05)); }
  const level = () => cfg.on ? cfg.music * cfg.music * 1.3 * (api.driving() ? .75 : 1) : 0;
  // ---- ambience: ventilation and far work in the hall, wind, waves and gulls at sea; a motor while doors move
  let A = null; const loop = (f, q, ty) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = SND.nb; s.loop = true; l.type = ty; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(amb); s.start(0, Math.random()); return { l, g }; };
  function ambient(dt) {
    if (!A) { A = { air: loop(190, .5, 'lowpass'), wave: loop(420, .4, 'lowpass'), wind: loop(900, .7, 'bandpass'), motor: loop(310, 3, 'bandpass'), hum: c.createOscillator(), hg: c.createGain(), next: 6, ph: 0, mv: false }; A.hum.frequency.value = 58; A.hum.type = 'triangle'; A.hg.gain.value = 0; A.hum.connect(A.hg); A.hg.connect(amb); A.hum.start(); }
    const t = c.currentTime, S = api.sea(), set = (g, v, k = .6) => (g.g || g).gain.setTargetAtTime(v, t, k), rough = api.rough(); A.ph += dt; amb.gain.setTargetAtTime(cfg.on ? cfg.amb * cfg.amb * 1.6 : 0, t, .3); const sw = .55 + .45 * Math.sin(A.ph * .72) * Math.sin(A.ph * .31 + 1);
    set(A.air, S ? 0 : .16); set(A.hg, S ? 0 : .012); set(A.wave, S ? (.14 + .1 * rough) * sw : 0); A.wave.l.frequency.setTargetAtTime(300 + 420 * sw, t, .5); set(A.wind, S ? .02 + .04 * rough * (.6 + .4 * Math.sin(A.ph * .23)) : 0);
    const mv = api.moving(); set(A.motor, mv ? .3 : 0, .12); if (A.mv && !mv) { SND.noise(420, 60, .4, .3 * cfg.fx); SND.tone(82, 40, .35, .25 * cfg.fx); } A.mv = mv;
    if ((A.next -= dt) < 0) { A.next = 7 + Math.random() * 13; if (S) { for (let i = 0, n = 2 + Math.random() * 3 | 0; i < n; i++) cry(t + i * .42 + Math.random() * .1); } else clank(t); }
  }
  const pan = () => { const p = c.createStereoPanner(); p.pan.value = Math.random() * 1.6 - .8; p.connect(amb); const w = c.createGain(); w.gain.value = .8; p.connect(w); if (!A.rv) { A.rv = c.createConvolver(); A.rv.buffer = rev.buffer; A.rv.connect(amb); } w.connect(A.rv); return p; };
  function clank(t) { const p = pan(), n = Math.random() < .5 ? 1 : 2 + (Math.random() * 3 | 0), f = 380 + Math.random() * 700; for (let i = 0; i < n; i++) for (const [m, g, d] of [[1, .05, .5], [2.76, .028, .34], [5.4, .014, .2]]) { const o = c.createOscillator(), e = c.createGain(), q = t + i * (.28 + Math.random() * .05); o.frequency.value = f * m; e.gain.setValueAtTime(0, q); e.gain.linearRampToValueAtTime(g, q + .003); e.gain.exponentialRampToValueAtTime(.0003, q + d); o.connect(e); e.connect(p); o.start(q); o.stop(q + d + .02); } }
  function cry(t) { const o = c.createOscillator(), e = c.createGain(), l = c.createBiquadFilter(), p = pan(), f = 1050 + Math.random() * 250; o.type = 'sawtooth'; l.type = 'bandpass'; l.frequency.value = 1900; l.Q.value = 1.6; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.45, t + .09); o.frequency.exponentialRampToValueAtTime(f * .8, t + .34); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.035, t + .05); e.gain.exponentialRampToValueAtTime(.0004, t + .36); o.connect(l); l.connect(e); e.connect(p); o.start(t); o.stop(t + .4); }
  function welcome() { if (!cfg.fx) return; SND.noise(160, 45, 1.7, .22); for (const [f, g] of [[87, .11], [110, .09], [131, .07]]) SND.tone(f, f * .985, 2.4, g, 'sawtooth', .5); }
  // ---- browsers only allow sound after the first click, touch or key
  function start(gesture) { if (!cfg.on || started && c.state === 'running') return; const x = SND.init(); if (!x) return; if (!c) { graph(x); SND.out.gain.value = cfg.fx; } const go = () => { if (started || x.state !== 'running') return; started = true; welcome(); timer ||= setInterval(run, 300); run(); api.changed(); }; if (x.state === 'suspended') { if (gesture) x.resume().then(go).catch(() => {}); } else go(); }
  const save = () => { api.save(cfg); api.changed(); };
  function set(k, v) { cfg[k] = v; if (k === 'on') { if (v) { start(true); if (c) { out.gain.setTargetAtTime(1, c.currentTime, .1); SND.out.gain.value = cfg.fx; run(); } } else if (c) { out.gain.setTargetAtTime(0, c.currentTime, .08); SND.out.gain.value = 0; } } if (k === 'fx' && SND.out) SND.out.gain.value = cfg.on ? v : 0; if (c && (k === 'music' || k === 'track')) { if (!cfg.music) mus.gain.setTargetAtTime(0, c.currentTime, .1); else run(); } save(); }
  function hide() { if (!c) return; if (document.hidden) c.suspend().catch(() => {}); else if (cfg.on) c.resume().catch(() => {}); }
  let last = 0; function tick(dt) { if (!c || !started || !cfg.on) return; last += dt; if (last > .1) { ambient(last); last = 0; } }
  const press = () => { if (cfg.on && cfg.ui && started && cfg.fx && performance.now() - ui > 60) { ui = performance.now(); SND.tone(1250, 900, .05, .035); } };
  return { cfg, TR, set, start, tick, press, hide, pick, get started() { return started; }, get now() { return now; }, get mus() { return mus; } };
}
