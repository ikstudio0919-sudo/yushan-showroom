// M1A2T on the flight deck: free driving with collision against everything that stands there. Deck frame: metres, origin on the deck circle, +x to the bow, +y to port.
function TankDeck(THREE, W, J, bytes, api) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, D = Math.PI / 180;
  const root = W.tank = new THREE.Group(), body = new THREE.Group(), tur = new THREE.Group(), gun = new THREE.Group(); W.air.parent.add(root); root.add(body); body.add(tur); tur.add(gun);
  // ---- paint: the four-colour camouflage follows the noise pattern of the source material
  const lamp = { value: 0 }, stop = { value: 0 };
  const CAMO = `
uint rt(uint x,int k){ return (x<<k)|(x>>(32-k)); }
float g3(int X,int Y,int Z,vec3 p){ uint a=0xdeadbeefu+25u,b=a,c=a; c+=uint(Z); b+=uint(Y); a+=uint(X); c^=b;c-=rt(b,14);a^=c;a-=rt(c,11);b^=a;b-=rt(a,25);c^=b;c-=rt(b,16);a^=c;a-=rt(c,4);b^=a;b-=rt(a,14);c^=b;c-=rt(b,24);
 uint h=c&15u; float u=h<8u?p.x:p.y, t=(h==12u||h==14u)?p.x:p.z, v=h<4u?p.y:t; return ((h&1u)!=0u?-u:u)+((h&2u)!=0u?-v:v); }
float pn(vec3 q){ vec3 i=floor(q),f=q-i,s=f*f*f*(f*(f*6.-15.)+10.); int X=int(i.x),Y=int(i.y),Z=int(i.z);
 return .982*mix(mix(mix(g3(X,Y,Z,f),g3(X+1,Y,Z,f-vec3(1,0,0)),s.x),mix(g3(X,Y+1,Z,f-vec3(0,1,0)),g3(X+1,Y+1,Z,f-vec3(1,1,0)),s.x),s.y),mix(mix(g3(X,Y,Z+1,f-vec3(0,0,1)),g3(X+1,Y,Z+1,f-vec3(1,0,1)),s.x),mix(g3(X,Y+1,Z+1,f-vec3(0,1,1)),g3(X+1,Y+1,Z+1,f-vec3(1,1,1)),s.x),s.y),s.z); }
vec3 camo(vec3 p){ p*=.74; float f=.5+.5*(pn(p)+.5*pn(p*2.)+.25*pn(p*4.)+.125*pn(p*8.))/1.875; vec3 c=mix(vec3(.016,.017,.019),vec3(.098,.152,.088),smoothstep(.408,.419,f)); c=mix(c,vec3(.142,.074,.052),smoothstep(.549,.559,f)); return mix(c,vec3(.041,.041,.036),smoothstep(.63,.641,f)); }`;
  const mat = new THREE.MeshStandardMaterial({ side: 2, vertexColors: true, metalness: 1, roughness: 1 }); mat.onBeforeCompile = s => { s.uniforms.uLamp = lamp; s.uniforms.uStop = stop;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux,rest; varying vec3 vX,vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vX=aux; vR=rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp,uStop; varying vec3 vX,vR;' + CAMO).replace('#include <color_fragment>', '#include <color_fragment>\n if(abs(vX.z-1.)<.2) diffuseColor.rgb=camo(vR);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vX.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vX.x;').replace('#include <emissivemap_fragment>', 'if(vX.z>1.8) totalEmissiveRadiance+=vX.z<2.5?vec3(6.,5.6,4.6)*uLamp:vec3(3.2,.12,.05)*uStop;'); };
  mat.customProgramCacheKey = () => 'm1a2t';
  function geometry(g) {
    const n = g.n, q = new Uint16Array(bytes(g.pos)), no = new Int8Array(bytes(g.nor)), mt = new Uint8Array(bytes(g.mat)), r = new Uint16Array(bytes(g.q)), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 3), rest = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const p = J.pal[mt[i]]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = g.lo[k] + (g.hi[k] - g.lo[k]) * q[i * 3 + k] / 65535; col[i * 3 + k] = p[1 + k]; rest[i * 3 + k] = g.ql[k] + (g.qh[k] - g.ql[k]) * r[i * 3 + k] / 1023; } aux[i * 3] = p[4]; aux[i * 3 + 1] = p[5]; aux[i * 3 + 2] = p[0] === 'Forest • CARC' ? 1 : p[0] === 'Lens' ? 2 : p[0] === 'Stop' ? 3 : 0; }
    const G = new THREE.BufferGeometry(), A = (k, a, nm) => G.setAttribute(k, new THREE.BufferAttribute(a, 3, nm)); A('position', pos); A('normal', no, true); A('color', col); A('aux', aux); A('rest', rest); G.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(g.idx)), 1)); G.computeBoundingSphere(); return G;
  }
  const GE = {}; for (const n of J.nodes) GE[n.c] = geometry(n);
  const add = (p, m) => { m.castShadow = m.receiveShadow = true; m.userData.tank = true; p.add(m); return m; };
  const TZ = V3(...J.ty), GP = V3(...J.gy).sub(TZ); tur.position.copy(TZ); gun.position.copy(GP); add(body, new THREE.Mesh(GE.hull, mat)); add(tur, new THREE.Mesh(GE.turret, mat)); add(gun, new THREE.Mesh(GE.gun, mat));
  const wheels = [1, -1].map(s => ({ s, w: J.wheels.map(p => { const m = add(root, new THREE.Mesh(GE[s > 0 ? 'wl' : 'wr'], mat)); m.position.set(p[0], p[1] * s, p[2]); return m; }), k: (() => { const m = add(root, new THREE.Mesh(GE[s > 0 ? 'sl' : 'sr'], mat)); m.position.set(J.spr[0], J.spr[1] * s, J.spr[2]); return m; })() }));
  const L = J.link, NL = L.length, PITCH = (() => { let d = 0; for (let i = 0; i < NL; i++) { const a = L[i], b = L[(i + 1) % NL]; d += Math.hypot(a[0] - b[0], a[1] - b[1]); } return d / NL; })();
  const shoes = add(root, new THREE.InstancedMesh(GE.shoe, mat, NL * 2)); shoes.frustumCulled = false; const im = M4(), iq = new THREE.Quaternion(), ip = V3(), one = V3(1, 1, 1), AY = V3(0, 1, 0);
  function track(side, s) { // side 0 port, 1 starboard; s metres run by that belt
    const f = ((-s / PITCH) % NL + NL) % NL, i0 = Math.floor(f), k = f - i0; for (let i = 0; i < NL; i++) { const a = L[(i + i0) % NL], b = L[(i + i0 + 1) % NL]; ip.set(a[0] + (b[0] - a[0]) * k, side ? -1.44 : 1.44, a[1] + (b[1] - a[1]) * k); iq.setFromAxisAngle(AY, a[2] + wrap(b[2] - a[2]) * k); shoes.setMatrixAt(i + side * NL, im.compose(ip, iq, one)); }
    shoes.instanceMatrix.needsUpdate = true; const w = wheels[side]; for (const m of w.w) m.rotation.y = s * 2.7548; w.k.rotation.y = s * 2.924;
  }

  // ---- collision map: every obstacle is rasterised to 0.125 m cells, each cell holds which 0.2 m height slices are filled
  const C = .125, X0 = -17.5, Y0 = -11.5, NX = 320, NY = 184, OCC = new Uint16Array(NX * NY), WHO = new Uint8Array(NX * NY), OBS = []; let version = 0;
  const slices = (a, b) => { let m = 0; for (let k = Math.max(0, Math.floor(a / .2)); k <= Math.min(15, Math.floor(b / .2)); k++) m |= 1 << k; return m; };
  const obstacle = (key, name, on = () => true) => { const o = { key, name, on, map: new Map() }; OBS.push(o); o.id = OBS.length; return o; };
  const put = (o, i, j, m) => { if (i >= 0 && j >= 0 && i < NX && j < NY) { const c = j * NX + i; o.map.set(c, (o.map.get(c) || 0) | m); } };
  const box = (o, x0, x1, y0, y1, z0, z1) => { const m = slices(z0, z1); for (let j = Math.floor((y0 - Y0) / C); j <= Math.floor((y1 - Y0) / C); j++) for (let i = Math.floor((x0 - X0) / C); i <= Math.floor((x1 - X0) / C); i++) put(o, i, j, m); };
  const disc = (o, x, y, r, z0, z1) => { const m = slices(z0, z1); for (let j = Math.floor((y - r - Y0) / C); j <= Math.floor((y + r - Y0) / C); j++) for (let i = Math.floor((x - r - X0) / C); i <= Math.floor((x + r - X0) / C); i++) if (Math.hypot(X0 + (i + .5) * C - x, Y0 + (j + .5) * C - y) < r + C * .6) put(o, i, j, m); };
  const a = V3(), b = V3(), c = V3(), TOP = 3.19;
  function solid(o, g, M) { // rasterise a triangle mesh
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, q = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); q[i * 3] = (a.x - X0) / C; q[i * 3 + 1] = (a.y - Y0) / C; q[i * 3 + 2] = a.z; }
    for (let t = 0; t < n; t += 3) { const A = (I ? I.array[t] : t) * 3, B = (I ? I.array[t + 1] : t + 1) * 3, E = (I ? I.array[t + 2] : t + 2) * 3, z0 = Math.min(q[A + 2], q[B + 2], q[E + 2]), z1 = Math.max(q[A + 2], q[B + 2], q[E + 2]); if (z0 > TOP || z1 < .04) continue;
      const e = Math.max(Math.abs(q[A] - q[B]), Math.abs(q[A] - q[E]), Math.abs(q[B] - q[E]), Math.abs(q[A + 1] - q[B + 1]), Math.abs(q[A + 1] - q[E + 1]), Math.abs(q[B + 1] - q[E + 1])), k = Math.min(400, Math.ceil(e * 1.5) + 1), dz = (z1 - z0) / k;
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const f = u / k, h = v / k, w = 1 - f - h, z = q[A + 2] * w + q[B + 2] * f + q[E + 2] * h; if (z > TOP || z < .04) continue; put(o, Math.floor(q[A] * w + q[B] * f + q[E] * h), Math.floor(q[A + 1] * w + q[B + 1] * f + q[E + 1] * h), slices(Math.max(.04, z - dz), z + dz)); } }
  }
  function compose() { OCC.fill(0); WHO.fill(0); for (const o of OBS) if (o.on()) for (const [k, m] of o.map) { OCC[k] |= m; WHO[k] = o.id; } version++; if (over.visible) paintOver(); }
  // fixed fittings, measured from the ship model
  const EDGE = obstacle('edge', '甲板邊緣'); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + .5) * C, y = Y0 + (j + .5) * C; if (x < -16.35 || Math.abs(y) > 10.95) put(EDGE, i, j, slices(.05, 1.35)); }
  box(obstacle('door', '機庫門'), 20.75, 23, -11.4, 11.4, .05, TOP);
  const crane = obstacle('crane', '甲板吊車'); disc(crane, 17.8, -8.91, 1.2, .05, TOP); box(crane, 12, 18.5, -9.45, -8.35, 2.4, TOP);
  const bol = obstacle('bollard', '繫纜樁'); for (const x of [-13.68, 14.82]) for (const s of [1, -1]) box(bol, x, x + 1.36, s > 0 ? 9.62 : -10.18, s > 0 ? 10.18 : -9.62, .05, .73); for (const s of [1, -1]) { box(bol, -16.58, -16.22, s > 0 ? 9.03 : -10.17, s > 0 ? 10.17 : -9.03, .05, .56); box(bol, 19, 19.42, s > 0 ? 1.21 : -1.63, s > 0 ? 1.63 : -1.21, .05, .56); }
  disc(obstacle('pole', '艉旗桿'), -16.6, 0, .08, .05, TOP);
  // ---- hull and turret as boxes; the barrel is followed at its real height
  const st = { on: false, show: true, x: -12, y: -4.4, h: 0, v: 0, w: 0, tur: -30 * D, elev: 0, vmax: 5, turn: 1, lamp: true, smoke: 1, view: 0, over: false, hit: 0, by: '', still: 0 };
  const HULL = [-4.16, 4.1, 1.87], TUR = [-3.1, 2.0, 1.7], GL = 3.95, HM = slices(.05, 1.35), TM = slices(1.65, 2.95), G0 = 1.69, S = .115;
  function probe(x, y, h, t = st.tur, el = st.elev, all) { // -> obstacle id or 0
    const test = (X, Y, m) => { const i = Math.floor((X - X0) / C), j = Math.floor((Y - Y0) / C); if (i < 0 || j < 0 || i >= NX || j >= NY) return 0; const k = j * NX + i; return OCC[k] & m ? WHO[k] : 0; };
    const rect = (R, ang, m, side) => { const co = Math.cos(ang), si = Math.sin(ang), nx = Math.ceil((R[1] - R[0]) / S), ny = Math.ceil(2 * R[2] / S); for (let i = 0; i <= nx; i++) { const e = i === 0 || i === nx || all; for (let j = 0; j <= ny; j += e ? 1 : ny) { const u = R[0] + (R[1] - R[0]) * i / nx, v = -R[2] + 2 * R[2] * j / ny, q = test(x + u * co - v * si, y + u * si + v * co, m); if (q) return q; } } return 0; };
    let q = rect(HULL, h, HM) || rect(TUR, h + t, TM); if (q) return q; const g = h + t, co = Math.cos(g), si = Math.sin(g), ce = Math.cos(el), se = Math.sin(el);
    for (let r = .4; r <= GL; r += .1) { const u = G0 + r * ce, z = 2.01 + r * se, m = slices(z - .17, z + .17); for (const v of [-.16, 0, .16]) { q = z < TOP ? test(x + u * co - v * si, y + u * si + v * co, m) : 0; if (q) return q; } } return 0;
  }
  const name = id => id ? OBS[id - 1].name : '';
  function settle(say) { // after something new appears on the deck, step aside to the nearest free spot
    if (!st.show || !probe(st.x, st.y, st.h, st.tur, st.elev, true)) return true; const who = name(probe(st.x, st.y, st.h, st.tur, st.elev, true));
    for (let r = .25; r < 30; r += .25) for (let k = 0, n = Math.max(8, Math.round(r * 8)); k < n; k++) { const q = k / n * 2 * Math.PI, x = st.x + Math.cos(q) * r, y = st.y + Math.sin(q) * r; if (Math.abs(y) > 10 || x < -16 || x > 20) continue; for (const [h, t] of [[st.h, st.tur], [st.h, 0], [0, 0], [Math.PI, 0]]) if (!probe(x, y, h, t, 0, true)) { Object.assign(st, { x, y, h, tur: t, elev: 0, v: 0, w: 0 }); pose(); api.say(say ? who + '需要這個位置，坦克已移到旁邊' : '坦克已移到空位'); return true; } }
    api.say('甲板上沒有足夠的空位停放坦克，已先收起坦克'); show(false); return false;
  }
  const HOME = { x: -12, y: -4.4, h: 0, tur: -30 * D, elev: 0 };
  const home = () => { Object.assign(st, HOME, { v: 0, w: 0, hit: 0, by: '' }); sL = sR = 0; settle(true); pose(); };
  function show(v) { st.show = v; if (!v) drive(false); root.visible = v; if (v) settle(true); api.changed(); }
  function drive(v) { if (v && !st.show) show(true); if (st.on === v) return; st.on = v; st.v = v ? st.v : 0; st.w = 0; api.mode(v); }

  // ---- motion
  let sL = 0, sR = 0, pit = 0, pv = 0, rol = 0, live = 1, T = 0, sm = 0, bump = 0, last = {};
  function pose() { root.position.set(st.x, st.y, 0); root.rotation.z = st.h; body.rotation.set(rol, pit, 0); body.position.z = 0; tur.rotation.z = st.tur; gun.rotation.y = -st.elev; track(0, sL); track(1, sR); live = .2; }
  const near = (v, t, d) => v + clamp(t - v, -d, d);
  function tick(dt, inp) { // inp: fwd, left, tur, elev in -1…1, brake
    if (!st.show) return false; T += dt; const on = st.on, f = on ? inp.fwd : 0, l = on ? inp.left : 0, brake = on && inp.brake, v0 = st.v;
    st.v = near(st.v, brake ? 0 : f * st.vmax * (f < 0 ? .6 : 1), dt * (brake ? 7 : f && f * st.v >= 0 ? 2.6 : 4.2)); st.w = near(st.w, brake ? 0 : l * .72 * st.turn * (1 - .35 * Math.abs(st.v) / 10), dt * (l ? 1.6 : 3));
    let moved = false; const slide = st.hit > 0 ? st.hit -= dt : 0; void slide;
    if (st.v || st.w) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(st.v), Math.abs(st.w) * 5) * dt / .05)), d = dt / n;
      for (let i = 0; i < n; i++) { const h = wrap(st.h + st.w * d), x = st.x + Math.cos(h) * st.v * d, y = st.y + Math.sin(h) * st.v * d; const q = probe(x, y, h);
        if (!q) { st.x = x; st.y = y; st.h = h; sL += (st.v - st.w * 1.44) * d; sR += (st.v + st.w * 1.44) * d; moved = true; continue; }
        // blocked: keep whichever part of the motion is still free, so the tank can be steered out
        const e = Math.max(Math.abs(st.v), Math.abs(st.w) * 3), qr = st.w ? probe(st.x, st.y, h) : q, qf = st.v ? probe(st.x + Math.cos(st.h) * st.v * d, st.y + Math.sin(st.h) * st.v * d, st.h) : q;
        if (e > .35 && !(st.hit > 0 && st.by === name(q))) { pv -= Math.sign(st.v) * Math.min(.5, Math.abs(st.v) * .09); bump = Math.min(1, e / 5); api.hit(bump, name(q)); } st.by = name(q); st.hit = .9;
        if (!qr && st.w) { st.h = h; st.v *= Math.exp(-d * 9); sL -= st.w * 1.44 * d; sR += st.w * 1.44 * d; moved = true; } else if (!qf && st.v) { st.x += Math.cos(st.h) * st.v * d; st.y += Math.sin(st.h) * st.v * d; st.w = 0; sL += st.v * d; sR += st.v * d; moved = true; } else { st.v = Math.abs(st.v) > .8 ? -st.v * .12 : 0; st.w = 0; break; } } }
    if (on) { const t = wrap(st.tur + inp.tur * dt * .6), e = clamp(st.elev + inp.elev * dt * .3, -8 * D, 20 * D), hullTop = Math.abs(wrap(t)) > 100 * D ? 0 : -8 * D, e2 = Math.max(e, hullTop);
      if (inp.tur || inp.elev || e2 !== st.elev) { const q = probe(st.x, st.y, st.h, t, e2); if (!q) { if (t !== st.tur || e2 !== st.elev) moved = true; st.tur = t; st.elev = e2; } else if (inp.tur || inp.elev) { if (!(st.hit > 0)) api.hit(.12, name(q)); st.by = name(q); st.hit = .9; } } }
    const ac = (st.v - v0) / Math.max(dt, .001); pv += ((-clamp(ac, -8, 8) * .0032 - pit) * 60 - pv * 7) * dt; pit += pv * dt; rol += (clamp(st.w * st.v, -3, 3) * .006 - rol) * Math.min(1, dt * 4); if (Math.abs(pit) + Math.abs(pv) > .0004) moved = true;
    lamp.value = st.lamp ? 1 : 0; const b = st.on && (brake || f * st.v < 0 || !f && Math.abs(st.v) > .1) ? 1 : .05; if (b !== stop.value) { stop.value = b; moved = true; }
    if (on && st.smoke > 0) { sm += dt * (3 + 13 * Math.max(Math.abs(f), Math.abs(l) * .7)) * st.smoke; while (sm > 1) { sm--; const co = Math.cos(st.h), si = Math.sin(st.h), v = (Math.random() - .5) * 1.7, u = -4.25; api.smoke([st.x + u * co - v * si, st.y + u * si + v * co, 1.15], [-co, -si], Math.max(.35, Math.abs(f))); } }
    if (moved) pose(); live -= dt; return moved || live > 0;
  }
  // ---- optional overlay of the blocked cells
  const cv = document.createElement('canvas'); cv.width = NX; cv.height = NY; const tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter; const over = new THREE.Mesh(new THREE.PlaneGeometry(NX * C, NY * C), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); over.position.set(X0 + NX * C / 2, Y0 + NY * C / 2, .07); over.visible = false; over.renderOrder = 3; W.air.parent.add(over);
  function paintOver() { const g = cv.getContext('2d'), d = g.createImageData(NX, NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, o = ((NY - 1 - j) * NX + i) * 4, m = OCC[k]; if (!m) continue; const low = m & HM; d.data[o] = 255; d.data[o + 1] = low ? 60 : 190; d.data[o + 2] = low ? 40 : 60; d.data[o + 3] = low ? 130 : 80; } g.putImageData(d, 0, 0); tx.needsUpdate = true; }
  const ray = new THREE.Raycaster(); function pick(o, d) { if (!st.show || !root.visible) return null; ray.ray.origin.set(...o); ray.ray.direction.set(...d).normalize(); const q = ray.intersectObject(root, true)[0]; return q ? { far: q.distance } : null; }
  compose(); pose();
  return { root, st, OBS, HOME, obstacle, solid, box, compose, probe, name, settle, home, show, drive, tick, pick, pose, over: v => { st.over = over.visible = v; if (v) paintOver(); api.changed(); }, overlay: over, muzzle: () => [st.x, st.y, 2], sound: () => st.on ? .35 + .65 * Math.min(1, Math.abs(st.v) / 6 + Math.abs(st.w) * .5) : 0 };
}
