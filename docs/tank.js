// Vehicles on the flight deck and in the hangar (M1A2T, AAV7, D3): free driving with collision against everything that stands there and against each other. Deck frame: metres, origin on the deck circle, +x to the bow, +y to port.
function TankDeck(THREE, W, api) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, D = Math.PI / 180;
  const root = W.tank = new THREE.Group(); W.air.parent.add(root);
  // ---- paint: the four-colour camouflage follows the noise pattern of the source material
  const lamp = { value: 0 }, stop = { value: 0 };
  const CAMO = `
uint rt(uint x,int k){ return (x<<k)|(x>>(32-k)); }
float g3(int X,int Y,int Z,vec3 p){ uint a=0xdeadbeefu+25u,b=a,c=a; c+=uint(Z); b+=uint(Y); a+=uint(X); c^=b;c-=rt(b,14);a^=c;a-=rt(c,11);b^=a;b-=rt(a,25);c^=b;c-=rt(b,16);a^=c;a-=rt(c,4);b^=a;b-=rt(a,14);c^=b;c-=rt(b,24);
 uint h=c&15u; float u=h<8u?p.x:p.y, t=(h==12u||h==14u)?p.x:p.z, v=h<4u?p.y:t; return ((h&1u)!=0u?-u:u)+((h&2u)!=0u?-v:v); }
float pn(vec3 q){ vec3 i=floor(q),f=q-i,s=f*f*f*(f*(f*6.-15.)+10.); int X=int(i.x),Y=int(i.y),Z=int(i.z);
 return .982*mix(mix(mix(g3(X,Y,Z,f),g3(X+1,Y,Z,f-vec3(1,0,0)),s.x),mix(g3(X,Y+1,Z,f-vec3(0,1,0)),g3(X+1,Y+1,Z,f-vec3(1,1,0)),s.x),s.y),mix(mix(g3(X,Y,Z+1,f-vec3(0,0,1)),g3(X+1,Y,Z+1,f-vec3(1,0,1)),s.x),mix(g3(X,Y+1,Z+1,f-vec3(0,1,1)),g3(X+1,Y+1,Z+1,f-vec3(1,1,1)),s.x),s.y),s.z); }
vec3 camo(vec3 p){ p*=.74; float f=.5+.5*(pn(p)+.5*pn(p*2.)+.25*pn(p*4.)+.125*pn(p*8.))/1.875; vec3 c=mix(vec3(.016,.017,.019),vec3(.098,.152,.088),smoothstep(.408,.419,f)); c=mix(c,vec3(.142,.074,.052),smoothstep(.549,.559,f)); return mix(c,vec3(.041,.041,.036),smoothstep(.63,.641,f)); }`;
  // inside the hangar the sun is shut out and the ceiling lamps take over; the hangar begins at x = 20.9
  const indoor = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWX;').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWX=(modelMatrix*wq).x; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWX;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { float q=smoothstep(20.6,23.5,vWX); reflectedLight.directDiffuse*=1.-.93*q; reflectedLight.directSpecular*=1.-.93*q; reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(.34+.12*dot(normal,normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz))),q*.75); reflectedLight.indirectSpecular*=1.-.55*q; }'); };
  const mat = new THREE.MeshStandardMaterial({ side: 2, vertexColors: true, metalness: 1, roughness: 1 }); mat.onBeforeCompile = s => { indoor(s); s.uniforms.uLamp = lamp; s.uniforms.uStop = stop;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux,rest; varying vec3 vX,vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vX=aux; vR=rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp,uStop; varying vec3 vX,vR;' + CAMO).replace('#include <color_fragment>', '#include <color_fragment>\n if(abs(vX.z-1.)<.2) diffuseColor.rgb=camo(vR);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vX.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vX.x;').replace('#include <emissivemap_fragment>', 'if(vX.z>1.8) totalEmissiveRadiance+=vX.z<2.5?vec3(6.,5.6,4.6)*uLamp:vec3(3.2,.12,.05)*uStop;'); };
  mat.customProgramCacheKey = () => 'm1a2t2';
  function geometry(g, J, bytes) {
    const n = g.n, q = new Uint16Array(bytes(g.pos)), no = new Int8Array(bytes(g.nor)), mt = new Uint8Array(bytes(g.mat)), r = new Uint16Array(bytes(g.q)), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 3), rest = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const p = J.pal[mt[i]]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = g.lo[k] + (g.hi[k] - g.lo[k]) * q[i * 3 + k] / 65535; col[i * 3 + k] = p[1 + k]; rest[i * 3 + k] = g.ql[k] + (g.qh[k] - g.ql[k]) * r[i * 3 + k] / 1023; } aux[i * 3] = p[4]; aux[i * 3 + 1] = p[5]; aux[i * 3 + 2] = p[0] === 'Forest • CARC' ? 1 : p[0] === 'Lens' ? 2 : p[0] === 'Stop' ? 3 : 0; }
    const G = new THREE.BufferGeometry(), A = (k, a, nm) => G.setAttribute(k, new THREE.BufferAttribute(a, 3, nm)); A('position', pos); A('normal', no, true); A('color', col); A('aux', aux); A('rest', rest); G.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(g.idx)), 1)); G.computeBoundingSphere(); return G;
  }
  const add = (p, m, c) => { m.castShadow = m.receiveShadow = true; m.userData.car = c; p.add(m); return m; };
  const im = M4(), iq = new THREE.Quaternion(), ir = new THREE.Quaternion(), ip = V3(), one = V3(1, 1, 1), AY = V3(0, 1, 0), AZ = V3(0, 0, 1), cars = []; let cur = null, placed = false;
  const loop = L => { let d = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; d += Math.hypot(a[0] - b[0], a[1] - b[1]); } return d / L.length; };
  function belt(inst, L, pitch, y, dir, side, s) { const n = L.length, f = ((-dir * s / pitch) % n + n) % n, i0 = Math.floor(f), k = f - i0; for (let i = 0; i < n; i++) { const a = L[(i + i0) % n], b = L[(i + i0 + 1) % n]; ip.set(a[0] + (b[0] - a[0]) * k, side ? -y : y, a[1] + (b[1] - a[1]) * k); iq.setFromAxisAngle(AY, a[2] + wrap(b[2] - a[2]) * k); inst.setMatrixAt(i + side * n, im.compose(ip, iq, one)); } inst.instanceMatrix.needsUpdate = true; }
  // soft contact shadow, used in the hangar where the sun does not reach
  const blobT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.filter = 'blur(7px)'; g.fillStyle = '#000'; g.fillRect(15, 13, 98, 38); return new THREE.CanvasTexture(c); })();
  function car(o) { // o: id, name, kind, boxes in metres, limits; returns the vehicle with its groups
    const r = new THREE.Group(), body = new THREE.Group(), tur = new THREE.Group(), gun = new THREE.Group(), bl = new THREE.Mesh(new THREE.PlaneGeometry(10.6, o.hull[2] * 2 * 1.66), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    root.add(r); r.add(body, bl); body.add(tur); tur.add(gun); r.rotation.order = 'ZYX'; tur.position.set(...o.tp); gun.position.set(...o.gp.map((v, i) => v - o.tp[i])); bl.position.z = .02; bl.renderOrder = -4;
    const c = { ...o, root: r, body, tur, gun, bl, parts() {}, sL: 0, sR: 0, pit: 0, pv: 0, rol: 0, live: 1, st: { on: false, show: o.show, ...o.home, elev: 0, v: 0, w: 0, steer: 0, vmax: o.vmax, hit: 0, by: '' } }; c.gx = o.gp[0] - o.tp[0]; cars.push(c); return c;
  }
  const M1 = { kind: 'track', half: 1.44, hull: [-4.16, 4.1, 1.87, .05, 1.35], top: [-3.1, 2.0, 1.7, 1.65, 2.95], gl: 3.95, gr: .16, el: [-8, 20], rear: [-4.25, 0, 1.15], spin: .72, tr: .6, eye: 3.1, mid: 1.9, vmax: 5 };
  const AV = { kind: 'track', half: 1.305, hull: [-4.05, 4.1, 1.84, .05, 2.75], top: [-1.03, .75, .81, 2.85, 4.1], gl: 1.45, gr: .1, el: [-8, 45], rear: [.4, 1.2, 2.9], up: 1, spin: .8, tr: .8, eye: 4.6, mid: 2.2, vmax: 5.5 };
  const D3 = { kind: 'wheel', half: 1.27, hull: [-4.1, 4.02, 1.53, .05, 2.15], top: [-2.68, 1.76, 1.37, 2.25, 3.7], gl: 5.05, gr: .16, el: [-6, 15], rear: [1.1, -1.6, 1.9], rad: 5.6, tr: .7, eye: 4.4, mid: 2.2, vmax: 7 };
  function addTank(J, bytes) {
    const GE = {}; for (const n of J.nodes) GE[n.c] = geometry(n, J, bytes); const c = car({ ...M1, id: 'm1', name: 'M1A2T 坦克', show: true, tp: J.ty, gp: J.gy, home: { x: -12, y: -4.4, h: 0, tur: -30 * D } }), L = J.link, pitch = loop(L);
    add(c.body, new THREE.Mesh(GE.hull, mat), c); add(c.tur, new THREE.Mesh(GE.turret, mat), c); add(c.gun, new THREE.Mesh(GE.gun, mat), c);
    const wheels = [1, -1].map(s => ({ w: J.wheels.map(p => { const m = add(c.root, new THREE.Mesh(GE[s > 0 ? 'wl' : 'wr'], mat), c); m.position.set(p[0], p[1] * s, p[2]); return m; }), k: (() => { const m = add(c.root, new THREE.Mesh(GE[s > 0 ? 'sl' : 'sr'], mat), c); m.position.set(J.spr[0], J.spr[1] * s, J.spr[2]); return m; })() }));
    const shoes = add(c.root, new THREE.InstancedMesh(GE.shoe, mat, L.length * 2), c); shoes.frustumCulled = false;
    c.parts = () => [c.sL, c.sR].forEach((s, i) => { belt(shoes, L, pitch, 1.44, 1, i, s); for (const m of wheels[i].w) m.rotation.y = s * 2.7548; wheels[i].k.rotation.y = s * 2.924; }); return c;
  }
  // ---- AAV7 and D3: baked textures, one geometry shared by the vehicles of a type
  function addFleet(F, bytes) {
    const pic = (b, srgb) => { const t = new THREE.Texture(), i = new Image(); i.onload = () => { t.image = i; t.needsUpdate = true; api.changed(); }; i.src = 'data:image/jpeg;base64,' + b; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const own = p => { const m = new THREE.MeshStandardMaterial(p); m.onBeforeCompile = indoor; m.customProgramCacheKey = () => 'fleet'; return m; };
    const kit = (V, both) => { const ms = V.tex.map(t => { const orm = pic(t[1]); return own({ map: pic(t[0], true), roughnessMap: orm, metalnessMap: orm, normalMap: pic(t[2]), metalness: 1, roughness: 1, side: 2 }); }); for (const p of V.pal || []) ms.push(own({ color: new THREE.Color(p[0], p[1], p[2]), metalness: p[3], roughness: p[4], side: 2 })); const G = {};
      for (const g of V.nodes) { const n = g.n, q = new Uint16Array(bytes(g.pos)), u = new Uint16Array(bytes(g.uv)), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = g.lo[k] + (g.hi[k] - g.lo[k]) * q[i * 3 + k] / 65535; uv[i * 2] = u[i * 2] / 4095; uv[i * 2 + 1] = u[i * 2 + 1] / 4095; }
        const e = G[g.c] = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.BufferAttribute(pos, 3)); e.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(g.nor)), 3, true)); e.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); e.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(g.idx)), 1)); for (const [m, a, b] of g.g) e.addGroup(a, b, m); e.computeBoundingSphere(); } return { ms, G }; };
    const three = (c, K) => { add(c.body, new THREE.Mesh(K.G.hull, K.ms), c); add(c.tur, new THREE.Mesh(K.G.turret, K.ms), c); add(c.gun, new THREE.Mesh(K.G.gun, K.ms), c); }, inst = (c, K, g, n) => { const m = add(c.root, new THREE.InstancedMesh(K.G[g], K.ms, n), c); m.frustumCulled = false; return m; };
    const A = F.aav, KA = kit(A), pitch = loop(A.link), B = F.d3, KB = kit(B);
    for (const [id, name, show, home] of [['aav1', 'AAV7 一號', true, { x: 10, y: -4.6, h: 0, tur: 0 }], ['aav2', 'AAV7 二號', false, { x: 3, y: -8.5, h: 0, tur: 0 }]]) { const c = car({ ...AV, id, name, show, tp: A.tp, gp: A.gp, home }); three(c, KA); const shoes = inst(c, KA, 'shoe', A.link.length * 2), by = {}; for (const w of A.wheels) (by[w[0]] ||= []).push(w); const W2 = Object.entries(by).map(([k, l]) => [inst(c, KA, k, l.length * 2), l]);
      c.parts = () => { for (const i of [0, 1]) belt(shoes, A.link, pitch, A.half, A.dir, i, i ? c.sR : c.sL); for (const [m, l] of W2) { l.forEach((w, j) => { for (const i of [0, 1]) { iq.setFromAxisAngle(AZ, i ? Math.PI : 0).multiply(ir.setFromAxisAngle(AY, (i ? -c.sR : c.sL) / w[4])); m.setMatrixAt(j * 2 + i, im.compose(ip.set(w[1], i ? -w[2] : w[2], w[3]), iq, one)); } }); m.instanceMatrix.needsUpdate = true; } }; }
    for (const [id, name, show, home] of [['d31', '雲豹 D3 一號', true, { x: 10, y: 3.6, h: 0, tur: 0 }], ['d32', '雲豹 D3 二號', false, { x: -5.8, y: -8.3, h: 0, tur: 0 }]]) { const c = car({ ...D3, id, name, show, tp: B.tp, gp: B.gp, home }); three(c, KB); const m = inst(c, KB, 'wheel', 8), AX = [2.04, .58, -1.99]; // the two front axles steer, turning about the middle of the rear pair
      c.parts = () => { const k = Math.tan(22 * D) / (AX[0] - AX[2]) * c.st.steer; B.wheels.forEach((w, i) => { const s = w[2] > 0 ? c.sL : -c.sR, f = w[1] > 0 ? Math.atan(k * (w[1] - AX[2])) : 0; iq.setFromAxisAngle(AZ, f + (w[2] > 0 ? 0 : Math.PI)).multiply(ir.setFromAxisAngle(AY, s / w[4])); m.setMatrixAt(i, im.compose(ip.set(w[1], w[2], w[3]), iq, one)); }); m.instanceMatrix.needsUpdate = true; }; }
  }

  // ---- collision map: every obstacle is rasterised to 0.125 m cells, each cell holds which 0.2 m height slices are filled
  const C = .125, X0 = -17.5, Y0 = -11.5, NX = 472, NY = 184, OCC = new Uint32Array(NX * NY), BASE = new Uint32Array(NX * NY), BWHO = new Uint8Array(NX * NY), WHO = new Uint8Array(NX * NY), OBS = []; let version = 0;
  const slices = (a, b) => { let m = 0; for (let k = Math.max(0, Math.floor(a / .2)); k <= Math.min(21, Math.floor(b / .2)); k++) m |= 1 << k; return m; };
  const obstacle = (key, name, on = () => true) => { const o = { key, name, on, map: new Map() }; OBS.push(o); o.id = OBS.length; return o; };
  const put = (o, i, j, m) => { if (i >= 0 && j >= 0 && i < NX && j < NY) { const c = j * NX + i; o.map.set(c, (o.map.get(c) || 0) | m); } };
  const box = (o, x0, x1, y0, y1, z0, z1) => { const m = slices(z0, z1); for (let j = Math.floor((y0 - Y0) / C); j <= Math.floor((y1 - Y0) / C); j++) for (let i = Math.floor((x0 - X0) / C); i <= Math.floor((x1 - X0) / C); i++) put(o, i, j, m); };
  const disc = (o, x, y, r, z0, z1) => { const m = slices(z0, z1); for (let j = Math.floor((y - r - Y0) / C); j <= Math.floor((y + r - Y0) / C); j++) for (let i = Math.floor((x - r - X0) / C); i <= Math.floor((x + r - X0) / C); i++) if (Math.hypot(X0 + (i + .5) * C - x, Y0 + (j + .5) * C - y) < r + C * .6) put(o, i, j, m); };
  const a = V3(), b = V3(), c = V3(), TOP = 4.39;
  function solid(o, g, M) { // rasterise a triangle mesh
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, q = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); q[i * 3] = (a.x - X0) / C; q[i * 3 + 1] = (a.y - Y0) / C; q[i * 3 + 2] = a.z; }
    for (let t = 0; t < n; t += 3) { const A = (I ? I.array[t] : t) * 3, B = (I ? I.array[t + 1] : t + 1) * 3, E = (I ? I.array[t + 2] : t + 2) * 3, z0 = Math.min(q[A + 2], q[B + 2], q[E + 2]), z1 = Math.max(q[A + 2], q[B + 2], q[E + 2]); if (z0 > TOP || z1 < .04) continue;
      const e = Math.max(Math.abs(q[A] - q[B]), Math.abs(q[A] - q[E]), Math.abs(q[B] - q[E]), Math.abs(q[A + 1] - q[B + 1]), Math.abs(q[A + 1] - q[E + 1]), Math.abs(q[B + 1] - q[E + 1])), k = Math.min(400, Math.ceil(e * 1.5) + 1), dz = (z1 - z0) / k;
      for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const f = u / k, h = v / k, w = 1 - f - h, z = q[A + 2] * w + q[B + 2] * f + q[E + 2] * h; if (z > TOP || z < .04) continue; put(o, Math.floor(q[A] * w + q[B] * f + q[E] * h), Math.floor(q[A + 1] * w + q[B + 1] * f + q[E + 1] * h), slices(Math.max(.04, z - dz), z + dz)); } }
  }
  let using = 0;
  function compose() { BASE.fill(0); BWHO.fill(0); for (const o of OBS) if (!o.car && o.on()) for (const [k, m] of o.map) { BASE[k] |= m; BWHO[k] = o.id; } version++; using = 0; if (over.visible) { use(cur, cars); paintOver(); } }
  // the map as one vehicle meets it: everything fixed plus the other vehicles
  function use(c, others) { const key = version + '|' + (c ? c.id : '') + '|' + others.map(q => q.id + q.st.show).join(); if (using === key) return; using = key; OCC.set(BASE); WHO.set(BWHO); for (const q of others) if (q !== c && q.st.show) { if (!q.fresh) foot(q); for (const [k, m] of q.ob.map) { OCC[k] |= m; WHO[k] = q.ob.id; } } }
  // fixed fittings, measured from the ship model
  const EDGE = obstacle('edge', '甲板邊緣'); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + (i + .5) * C, y = Y0 + (j + .5) * C; if (x < -16.35 || x < 20.7 && Math.abs(y) > 10.95) put(EDGE, i, j, slices(.05, 1.35)); }
  const hang = obstacle('hangar', '機庫牆面或設備'); { const H = window.TADF_DATA.hangar; let k = 0; for (let q = 0; q < H.length; q += 2) for (let n = H[q + 1]; n--; k++) if (H[q]) put(hang, 289 + k % 183, k / 183 | 0, H[q]); window.TADF_DATA.hangar = null; } for (const s of [1, -1]) box(hang, 21, 41.4, s > 0 ? 7.1 : -11.4, s > 0 ? 11.4 : -7.1, .05, TOP);
  // the two bi-fold doors: shut they fill the opening, on the move the leaves swing out over the deck
  const doors = [['左舷機庫門', 1], ['右舷機庫門', -1]].map(([n, s]) => { const y0 = s > 0 ? .9 : -7.2, y1 = s > 0 ? 7.2 : -.9, d = { name: n, s, state: 'shut', y0, y1 }; box(obstacle('door' + s, n, () => d.state === 'shut'), 20.75, 21.15, y0, y1, .05, TOP); box(obstacle('swing' + s, n, () => d.state === 'moving'), 17.45, 21.15, y0, y1, .05, TOP); return d; });
  const inWay = d => { for (const c of cars) if (c.st.show) { if (!c.fresh) foot(c); for (const k of c.ob.map.keys()) { const x = X0 + (k % NX + .5) * C, y = Y0 + ((k / NX | 0) + .5) * C; if (x > 17.4 && x < 21.25 && y > d.y0 && y < d.y1) return c; } } return null; };
  const crane = obstacle('crane', '甲板吊車'); disc(crane, 17.8, -8.91, 1.2, .05, TOP); box(crane, 12, 18.5, -9.45, -8.35, 2.4, TOP);
  const bol = obstacle('bollard', '繫纜樁'); for (const x of [-13.68, 14.82]) for (const s of [1, -1]) box(bol, x, x + 1.36, s > 0 ? 9.62 : -10.18, s > 0 ? 10.18 : -9.62, .05, .73); for (const s of [1, -1]) { box(bol, -16.58, -16.22, s > 0 ? 9.03 : -10.17, s > 0 ? 10.17 : -9.03, .05, .56); box(bol, 19, 19.42, s > 0 ? 1.21 : -1.63, s > 0 ? 1.63 : -1.21, .05, .56); }
  disc(obstacle('pole', '艉旗桿'), -16.6, 0, .08, .05, TOP);
  // ---- hull and turret as boxes; the barrel is followed at its real height
  const opt = { turn: 1, lamp: true, smoke: 1, view: 0, over: false }, S = .115;
  const shape = (c, test, x, y, h, t, el, all) => { // -> what test returns for the first hit
    const o = c, ch = Math.cos(h), sh = Math.sin(h), cx = x + o.tp[0] * ch - o.tp[1] * sh, cy = y + o.tp[0] * sh + o.tp[1] * ch;
    const rect = (R, X, Y, ang, m) => { const co = Math.cos(ang), si = Math.sin(ang), nx = Math.ceil((R[1] - R[0]) / S), ny = Math.ceil(2 * R[2] / S); for (let i = 0; i <= nx; i++) { const e = i === 0 || i === nx || all; for (let j = 0; j <= ny; j += e ? 1 : ny) { const u = R[0] + (R[1] - R[0]) * i / nx, v = -R[2] + 2 * R[2] * j / ny, q = test(X + u * co - v * si, Y + u * si + v * co, m); if (q) return q; } } return 0; };
    let q = rect(o.hull, x, y, h, o.hm ||= slices(o.hull[3], o.hull[4])) || rect(o.top, cx, cy, h + t, o.tm ||= slices(o.top[3], o.top[4])); if (q) return q; const g = h + t, co = Math.cos(g), si = Math.sin(g), ce = Math.cos(el), se = Math.sin(el);
    for (let r = .4; r <= o.gl; r += .1) { const u = o.gx + r * ce, z = o.gp[2] + r * se, m = slices(z - o.gr, z + o.gr); for (const v of [-o.gr, 0, o.gr]) { q = z < TOP ? test(cx + u * co - v * si, cy + u * si + v * co, m) : 0; if (q) return q; } } return 0;
  };
  const cell = (X, Y) => { const i = Math.floor((X - X0) / C), j = Math.floor((Y - Y0) / C); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; };
  const hits = (X, Y, m) => { const k = cell(X, Y); return k >= 0 && OCC[k] & m ? WHO[k] : 0; };
  function probe(x, y, h, t = cur.st.tur, el = cur.st.elev, all, c = cur, others = cars) { use(c, others); return shape(c, hits, x, y, h, t, el, all); } // -> obstacle id or 0
  function foot(c) { const s = c.st, M = c.ob.map = new Map(); shape(c, (X, Y, m) => { const k = cell(X, Y); if (k >= 0) M.set(k, (M.get(k) || 0) | m); return 0; }, s.x, s.y, s.h, s.tur, s.elev, true); c.fresh = true; }
  const name = id => id ? OBS[id - 1].name : '', stale = c => { c.fresh = false; using = 0; };
  const register = () => { for (const c of cars) if (!c.ob) { c.ob = obstacle(c.id, c.name); c.ob.car = c; } };
  function settle(c, say, others = cars) { // after something new appears, step aside to the nearest free spot
    const s = c.st; if (!s.show) return true; const id = probe(s.x, s.y, s.h, s.tur, s.elev, true, c, others); if (!id) return true; const who = name(id), inH = s.x > 21.4 && id !== hang.id;
    const T = [[s.h, s.tur], [s.h, 0], [0, 0], [Math.PI, 0], [Math.PI / 2, 0], [-Math.PI / 2, 0]];
    for (const zone of inH ? [1, 0] : [0]) for (let r = .25; r < 34; r += .25) for (let k = 0, n = Math.max(8, Math.round(r * 8)); k < n; k++) { const q = k / n * 2 * Math.PI, x = s.x + Math.cos(q) * r, y = s.y + Math.sin(q) * r; if (zone ? x < 21.5 || x > 41 || Math.abs(y) > 6.5 : Math.abs(y) > 10 || x < -16 || x > 20) continue; for (const [h, t] of T) if (!probe(x, y, h, t, 0, true, c, others)) { Object.assign(s, { x, y, h, tur: t, elev: 0, v: 0, w: 0 }); stale(c); pose(c); if (say) api.say(who + '需要這個位置，' + c.name + '已移到旁邊'); return true; } }
    s.show = false; if (s.on) drive(null); c.root.visible = false; stale(c); api.say('甲板上沒有足夠的空位，已先收起' + c.name); return false;
  }
  function settleAll(say) { const done = []; for (const c of [cur, ...cars.filter(q => q !== cur)]) if (c && c.st.show) { settle(c, say, done); done.push(c); } using = 0; api.changed(); }
  function home(c) { for (const q of c ? [c] : cars) { Object.assign(q.st, q.home, { elev: 0, v: 0, w: 0, steer: 0, hit: 0, by: '' }); q.sL = q.sR = 0; stale(q); } if (c) settle(c, true); else settleAll(); cars.forEach(pose); }
  function show(c, v) { c.st.show = v; if (!v && c.st.on) drive(null); c.root.visible = v; stale(c); if (v) settle(c, true); pose(c); if (over.visible) { use(cur, cars); paintOver(); } api.changed(c); return c.st.show; }
  function drive(c) { if (c === true) c = cur; const old = cars.find(q => q.st.on); if (c && !c.st.show && !show(c, true)) return; if (old === c || !old && !c) return; if (old) { Object.assign(old.st, { on: false, v: 0, w: 0, steer: 0, hit: 0 }); stale(old); old.live = 1; pose(old); } if (c) { cur = c; c.st.on = true; } api.mode(c, old); }

  // ---- motion
  let sm = 0, bump = 0; const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ground = x => .125 * ss(20.65, 21, x);
  function pose(c = cur) { const s = c.st, co = Math.cos(s.h), si = Math.sin(s.h), w = c.half, g = [[2, 1], [2, -1], [-2, 1], [-2, -1]].map(([a, b]) => ground(s.x + a * co - b * w * si)); c.z = (g[0] + g[1] + g[2] + g[3]) / 4; c.root.position.set(s.x, s.y, c.z); c.root.rotation.set((g[0] + g[2] - g[1] - g[3]) / 4 / w, -(g[0] + g[1] - g[2] - g[3]) / 8, s.h); c.body.rotation.set(c.rol, c.pit, 0); c.tur.rotation.z = s.tur; c.gun.rotation.y = -s.elev; const q = c.bl.material.opacity = .8 * ss(20.5, 23, s.x); c.bl.visible = q > .01; c.root.visible = s.show; c.parts(); c.live = .2; c.fresh = false; }
  const near = (v, t, d) => v + clamp(t - v, -d, d), REST = { fwd: 0, left: 0, tur: 0, elev: 0, brake: false };
  function tick(dt, inp) { let m = false; for (const c of cars) if (c.st.show && (c.st.on || c.live > 0)) m = step(c, dt, c.st.on ? inp : REST) || m; return m; }
  function step(c, dt, inp) { // inp: fwd, left, tur, elev in -1…1, brake
    const st = c.st, on = st.on, f = inp.fwd, l = inp.left, brake = inp.brake, v0 = st.v, W8 = c.kind === 'wheel', tw = c.half; const hit = (x, y, h, t = st.tur, e = st.elev) => probe(x, y, h, t, e, false, c);
    st.v = near(st.v, brake ? 0 : f * st.vmax * (f < 0 ? .6 : 1), dt * (brake ? 7 : f && f * st.v >= 0 ? 2.6 : 4.2));
    if (W8) { const o = st.steer; st.steer = near(st.steer, l, dt * (l ? 1.9 : 2.6) * opt.turn); if (o !== st.steer) c.live = .1; st.w = st.v / c.rad * st.steer; } else st.w = near(st.w, brake ? 0 : l * c.spin * opt.turn * (1 - .35 * Math.abs(st.v) / 10), dt * (l ? 1.6 : 3));
    let moved = c.live > 0 && W8; if (st.hit > 0) st.hit -= dt;
    if (st.v || st.w) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(st.v), Math.abs(st.w) * 5) * dt / .05)), d = dt / n;
      for (let i = 0; i < n; i++) { const h = wrap(st.h + st.w * d), ax = W8 ? -1.99 : 0, x = st.x + Math.cos(h) * st.v * d + ax * (Math.cos(st.h) - Math.cos(h)), y = st.y + Math.sin(h) * st.v * d + ax * (Math.sin(st.h) - Math.sin(h)); const q = hit(x, y, h);
        if (!q) { st.x = x; st.y = y; st.h = h; c.sL += (st.v - st.w * tw) * d; c.sR += (st.v + st.w * tw) * d; moved = true; continue; }
        // blocked: keep whichever part of the motion is still free, so the vehicle can be steered out
        const e = Math.max(Math.abs(st.v), Math.abs(st.w) * 3), qr = st.w && !W8 ? hit(st.x, st.y, h) : q, qf = st.v ? hit(st.x + Math.cos(st.h) * st.v * d, st.y + Math.sin(st.h) * st.v * d, st.h) : q;
        if (e > .35 && !(st.hit > 0 && st.by === name(q))) { c.pv -= Math.sign(st.v) * Math.min(.5, Math.abs(st.v) * .09); bump = Math.min(1, e / 5); api.hit(bump, name(q)); } st.by = name(q); st.hit = .9;
        if (!qr && st.w) { st.h = h; st.v *= Math.exp(-d * 9); c.sL -= st.w * tw * d; c.sR += st.w * tw * d; moved = true; } else if (!qf && st.v) { st.x += Math.cos(st.h) * st.v * d; st.y += Math.sin(st.h) * st.v * d; if (!W8) st.w = 0; c.sL += st.v * d; c.sR += st.v * d; moved = true; } else { st.v = Math.abs(st.v) > .8 ? -st.v * .12 : 0; st.w = 0; break; } } }
    if (on) { const lo = c.el[0] * D, t = wrap(st.tur + inp.tur * dt * c.tr), e2 = Math.max(clamp(st.elev + inp.elev * dt * .3, lo, c.el[1] * D), Math.abs(wrap(t)) > 100 * D ? 0 : lo);
      if (inp.tur || inp.elev || e2 !== st.elev) { const q = hit(st.x, st.y, st.h, t, e2); if (!q) { if (t !== st.tur || e2 !== st.elev) moved = true; st.tur = t; st.elev = e2; } else if (inp.tur || inp.elev) { if (!(st.hit > 0)) api.hit(.12, name(q)); st.by = name(q); st.hit = .9; } } }
    const ac = (st.v - v0) / Math.max(dt, .001); c.pv += ((-clamp(ac, -8, 8) * .0032 - c.pit) * 60 - c.pv * 7) * dt; c.pit += c.pv * dt; c.rol += (clamp(st.w * st.v, -3, 3) * (W8 ? .012 : .006) - c.rol) * Math.min(1, dt * 4); if (Math.abs(c.pit) + Math.abs(c.pv) > .0004) moved = true;
    if (c.id === 'm1') { lamp.value = opt.lamp ? 1 : 0; const b = on && (brake || f * st.v < 0 || !f && Math.abs(st.v) > .1) ? 1 : .05; if (b !== stop.value) { stop.value = b; moved = true; } }
    if (on && opt.smoke > 0) { sm += dt * (3 + 13 * Math.max(Math.abs(f), Math.abs(l) * .7)) * opt.smoke * (st.x > 21 ? .35 : 1); while (sm > 1) { sm--; const co = Math.cos(st.h), si = Math.sin(st.h), v = c.rear[1] + (Math.random() - .5) * (c.id === 'm1' ? 1.7 : .2), u = c.rear[0]; api.smoke([st.x + u * co - v * si, st.y + u * si + v * co, c.rear[2]], c.id === 'm1' ? [-co, -si] : c.up ? [0, 0] : [si, -co], Math.max(.35, Math.abs(f))); } }
    if (moved) { pose(c); using = using && on ? using : 0; } c.live -= dt; return moved || c.live > 0;
  }
  // ---- optional overlay of the blocked cells
  const cv = document.createElement('canvas'); cv.width = NX; cv.height = NY; const tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter; const over = new THREE.Mesh(new THREE.PlaneGeometry(NX * C, NY * C), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); over.position.set(X0 + NX * C / 2, Y0 + NY * C / 2, .07); over.visible = false; over.renderOrder = 3; W.air.parent.add(over);
  function paintOver() { const g = cv.getContext('2d'), d = g.createImageData(NX, NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, o = ((NY - 1 - j) * NX + i) * 4, m = OCC[k]; if (!m) continue; const low = m & 127; d.data[o] = 255; d.data[o + 1] = low ? 60 : 190; d.data[o + 2] = low ? 40 : 60; d.data[o + 3] = low ? 130 : 80; } g.putImageData(d, 0, 0); tx.needsUpdate = true; }
  const ray = new THREE.Raycaster(), hb = new THREE.Box3(), hv = V3(); function pick(o, d, rough) { // the vehicle under a ray; the rough answer only looks at boxes
    let best = null; ray.ray.origin.set(...o); ray.ray.direction.set(...d).normalize(); const R0 = ray.ray.clone(); for (const c of cars) { if (!c.root.visible) continue; c.root.updateMatrixWorld(true); hb.min.set(c.hull[0], -c.hull[2], 0); hb.max.set(Math.max(c.hull[1], c.tp[0] + c.gx + c.gl), c.hull[2], c.top[4]); const L = R0.clone().applyMatrix4(im.copy(c.root.matrixWorld).invert()); if (rough && !L.intersectBox(hb, hv)) continue; if (!rough) { hb.expandByScalar(5); if (!L.intersectBox(hb, hv)) continue; } const q = ray.intersectObject(c.root, true).find(q => q.object !== c.bl); if (q && !(best && best.far < q.distance)) best = { far: q.distance, car: c }; } return best; }
  const ready = () => { register(); compose(); cur ||= cars[0]; cars.forEach(pose); }; compose();
  return { root, cars, opt, OBS, doors, inWay, addTank, addFleet, ready, obstacle, solid, box, compose, probe, name, settle, settleAll, home, show, drive, tick, pick, pose, stale, use, get cur() { return cur; }, set cur(c) { cur = c; }, get st() { return cur.st; }, over: v => { opt.over = over.visible = v; if (v) { use(cur, cars); paintOver(); } api.changed(); }, overlay: over, sound: () => cur && cur.st.on ? .35 + .65 * Math.min(1, Math.abs(cur.st.v) / 6 + Math.abs(cur.st.w) * .5) : 0 };
}
