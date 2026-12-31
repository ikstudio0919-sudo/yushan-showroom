// X-BAT aircraft on their launch trailers: poses, flight, exhaust and sparks. Coordinates are those of the TADF scene: metres, origin on the deck circle, +x to the bow.
function XBATDeck(THREE, W, J, bytes, api) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, D = Math.PI / 180, lerp = (a, b, k) => a + (b - a) * k, Z = V3(0, 0, 1);
  const root = W.xb = new THREE.Group(); W.air.parent.add(root);
  // ---- geometry and one material for every painted part; the camouflage follows the noise pattern of the source material
  const CAMO = `
uint rt(uint x,int k){ return (x<<k)|(x>>(32-k)); }
float g3(int X,int Y,int Z,vec3 p){ uint a=0xdeadbeefu+25u,b=a,c=a; c+=uint(Z); b+=uint(Y); a+=uint(X); c^=b;c-=rt(b,14);a^=c;a-=rt(c,11);b^=a;b-=rt(a,25);c^=b;c-=rt(b,16);a^=c;a-=rt(c,4);b^=a;b-=rt(a,14);c^=b;c-=rt(b,24);
 uint h=c&15u; float u=h<8u?p.x:p.y, t=(h==12u||h==14u)?p.x:p.z, v=h<4u?p.y:t; return ((h&1u)!=0u?-u:u)+((h&2u)!=0u?-v:v); }
float pn(vec3 q){ vec3 i=floor(q),f=q-i,s=f*f*f*(f*(f*6.-15.)+10.); int X=int(i.x),Y=int(i.y),Z=int(i.z);
 return .982*mix(mix(mix(g3(X,Y,Z,f),g3(X+1,Y,Z,f-vec3(1,0,0)),s.x),mix(g3(X,Y+1,Z,f-vec3(0,1,0)),g3(X+1,Y+1,Z,f-vec3(1,1,0)),s.x),s.y),mix(mix(g3(X,Y,Z+1,f-vec3(0,0,1)),g3(X+1,Y,Z+1,f-vec3(1,0,1)),s.x),mix(g3(X,Y+1,Z+1,f-vec3(0,1,1)),g3(X+1,Y+1,Z+1,f-vec3(1,1,1)),s.x),s.y),s.z); }
vec3 camo(vec3 p){ p*=vec3(.94,.74,1.23)*.89; float f=.5+.5*(pn(p)+.43*pn(p*2.)+.185*pn(p*4.))/1.615; return f<.404?vec3(.0094,.0125,.0101):f<.522?vec3(.0476,.0842,.032):f<.573?vec3(.0796,.1147,.0429):vec3(.1092,.0577,.0296); }`;
  const heat = { value: 0 };
  const paint = camo => { const m = new THREE.MeshStandardMaterial({ side: 2, vertexColors: true, metalness: 1, roughness: 1 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aux; varying vec3 vX;' + (camo ? ' attribute vec3 rest; varying vec3 vR;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n vX=aux;' + (camo ? ' vR=rest;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vX;' + (camo ? ' varying vec3 vR;' + CAMO : '')).replace('#include <color_fragment>', '#include <color_fragment>' + (camo ? '\n if(vX.z>.5) diffuseColor.rgb=camo(vR);' : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vX.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vX.x;'); };
    m.customProgramCacheKey = () => 'xbat' + camo; return m; };
  const MT = paint(true), MX = paint(false);
  function geometry(g, pal) {
    const n = g.n, q = new Uint16Array(bytes(g.pos)), no = new Int8Array(bytes(g.nor)), mt = new Uint8Array(bytes(g.mat)), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 3), rest = g.q && new Float32Array(n * 3), r = g.q && new Uint16Array(bytes(g.q));
    for (let i = 0; i < n; i++) { const p = pal[mt[i]]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = g.lo[k] + (g.hi[k] - g.lo[k]) * q[i * 3 + k] / 65535; col[i * 3 + k] = p[1 + k]; if (r) rest[i * 3 + k] = g.ql[k] + (g.qh[k] - g.ql[k]) * r[i * 3 + k] / 65535; } aux[i * 3] = p[4]; aux[i * 3 + 1] = p[5]; aux[i * 3 + 2] = +(p[0] === 'Olive enamel'); }
    const G = new THREE.BufferGeometry(), A = (k, a, nm) => G.setAttribute(k, new THREE.BufferAttribute(a, 3, nm)); A('position', pos); A('normal', no, true); A('color', col); A('aux', aux); if (r) A('rest', rest);
    G.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(g.idx)), 1)); G.computeBoundingSphere(); return G;
  }
  const mat = a => M4().set(...a, 0, 0, 0, 1), dec = a => { const p = V3(), q = new THREE.Quaternion(), s = V3(); mat(a).decompose(p, q, s); return { p, q }; };
  const tq = new THREE.Quaternion(), tp = V3(), one = V3(1, 1, 1);
  const track = (L, u, out) => { const x = clamp(u, 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i; tq.copy(L[i].q).slerp(L[i + 1].q, f); tp.copy(L[i].p).lerp(L[i + 1].p, f); return out.compose(tp, tq, one); };
  const TN = J.T.nodes.map(g => ({ c: g.c, g: geometry(g, J.T.pal), k: g.c === 'body' ? null : J.T.st.map(s => dec(g.poses[s])) }));
  const FOLD = ['左翼折疊', '右翼折疊'], DOOR = ['艙門 -1', '艙門 1'], ID = { p: V3(), q: new THREE.Quaternion() };
  const XN = J.X.nodes.map(g => { const get = s => g.poses[s] ? dec(g.poses[s]) : ID, o = { c: g.c, g: geometry(g, J.X.pal) }; const f = FOLD.findIndex(k => g.c.includes(k)), d = DOOR.findIndex(k => new RegExp(k + '#').test(g.c)), e = g.c.match(/(.內|.外)舵面 0\.5中立/);
    if (g.c === 'noz') { o.pitch = [get('GE Pitch=0.0'), ID, get('GE Pitch=1.0')]; o.yaw = [get('GE Yaw=0.0'), ID, get('GE Yaw=1.0')]; }
    else if (g.c !== 'body') { if (f >= 0) o.fold = [ID, ...['0.25', '0.5', '0.75', '1.0'].map(v => get(FOLD[f] + '=' + v))]; if (d >= 0) o.door = [ID, get(DOOR[d] + '=0.5'), get(DOOR[d] + '=1.0')]; if (e) { o.elev = [get(e[0] + '=0.0'), ID, get(e[0] + '=1.0')]; o.side = e[1][0] === '左' ? 1 : -1; } } return o; });
  const deckN = TN.find(n => n.c === 'm1'), ATT = M4().makeTranslation(0, -6.03, 2.59), NOZ = V3(0, 4.3, -.03);

  // ---- exhaust: a glowing cone with shock diamonds, sparks that bounce on the deck, a glow on the plates
  const st = { len: 1, wid: 1, bright: 1, sparks: 1, size: 1, spread: 1, smoke: 1, color: 0, loop: false, follow: true, speed: 1, alt: 1, show: true, sel: 0, folds: false, doors: false, rail: true, demo: false, test: false };
  const TINT = [['橘焰', [3.2, 1.25, .35], [1.3, 1.6, 3.4]], ['藍焰', [.45, 1.0, 3.6], [1.6, 2.2, 4.2]], ['紫白', [2.1, 1.0, 3.2], [3.0, 2.8, 3.8]], ['熾白', [3.2, 2.7, 1.9], [4, 3.8, 3.4]]];
  const cone = new THREE.CylinderGeometry(1, 1, 1, 28, 24, true).translate(0, .5, 0);
  const flameM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { P: { value: 0 }, T: { value: 0 }, L: { value: 1 }, R: { value: 1 }, B: { value: 1 }, A: { value: V3() }, C: { value: V3() }, S: { value: 0 }, G: { value: 99 } },
    vertexShader: `uniform float P,T,L,R,S,G; varying float h; varying vec3 N,V; varying float wz; void main(){ h=position.y; float w=mix(.30,.36,S)*R*(1.+.55*h*(1.-h)*2.)*pow(max(1.-h,0.),mix(.55,.35,S)); w*=mix(.52,1.,S); w*=1.+.05*sin(T*47.+h*23.)+.035*sin(T*83.+h*41.); vec3 p=vec3(position.x*w,h*L*(1.+.05*sin(T*61.)),position.z*w); N=normalize(normalMatrix*vec3(position.x,.12,position.z)); vec4 e=modelViewMatrix*vec4(p,1.); V=normalize(-e.xyz); wz=(modelMatrix*vec4(p,1.)).z; gl_Position=projectionMatrix*e; }`,
    fragmentShader: `uniform float P,T,L,S,B; uniform vec3 A,C; varying float h,wz; varying vec3 N,V; void main(){ if(wz<.02)discard; float f=pow(abs(dot(N,V)),mix(2.4,1.5,S)); float d=.5+.5*cos(h*L*7.2-.6); d=pow(d,5.)*exp(-h*3.2); vec3 c=mix(C,A,smoothstep(0.,mix(.55,.35,S),h)); float a=f*pow(1.-h,1.35)*(.8+.2*sin(T*71.+h*17.)); gl_FragColor=vec4(c*a*P*B*(1.+d*2.6)*mix(1.6,.62,S),1.); }` });
  const MAXS = 2600, sp = { i: 0, p: new Float32Array(MAXS * 3), v: new Float32Array(MAXS * 3), l: new Float32Array(MAXS * 2), n: 0 };
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, a, n] of [['ip', sp.p, 3], ['iv', sp.v, 3], ['il', sp.l, 2]]) { const b = new THREE.InstancedBufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); sg.setAttribute(k, b); } sg.instanceCount = MAXS;
  const sparkM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { K: { value: 1 }, A: { value: V3(3, 1.4, .4) } }, vertexShader: `attribute vec3 ip,iv; attribute vec2 il; uniform float K; varying float a; varying vec2 q; void main(){ a=il.x/max(il.y,.001); q=vec2(position.x,position.y*2.-1.); vec4 e=viewMatrix*vec4(ip,1.); vec3 v=(viewMatrix*vec4(iv,0.)).xyz; float l=length(v.xy)+1e-4; vec2 t=v.xy/l; float w=.018*K*(.6+.4*fract(ip.x*7.)), s=max(w,min(l*.028,.7)*K); e.xy+=t*s*(position.y-1.)+vec2(-t.y,t.x)*position.x*w; gl_Position=a>0.?projectionMatrix*e:vec4(2.,2.,2.,1.); }`,
    fragmentShader: `uniform vec3 A; varying float a; varying vec2 q; void main(){ float d=(1.-q.x*q.x)*(1.-q.y*q.y*q.y*q.y); gl_FragColor=vec4(mix(vec3(1.6,.22,.03),mix(A,vec3(5.,4.2,2.6),.55),smoothstep(.15,.9,a))*d*smoothstep(0.,.25,a)*2.2,1.); }` });
  const sparks = new THREE.Mesh(sg, sparkM); sparks.frustumCulled = false; sparks.renderOrder = 7; root.add(sparks);
  const glowG = new THREE.PlaneGeometry(1, 1), glowM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { C: { value: V3() } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform vec3 C; void main(){ float d=max(0.,1.-length(q)); gl_FragColor=vec4(C*d*d*d,1.); }' });
  const inDeck = p => p.x > -16.6 && p.x < 19 && Math.abs(p.y) < 11.4;
  function spark(p, d, n) { // p nozzle, d jet direction
    for (let k = 0; k < n; k++) { const i = sp.i = (sp.i + 1) % MAXS, s = (3 + Math.random() * 7) * st.spread, v = 12 + Math.random() * 20, a = Math.random() * 6.283, c = Math.cos(a) * s, e = Math.sin(a) * s; const ux = Math.abs(d.z) > .8 ? 1 : 0; tv.set(ux, 0, 1 - ux).cross(d).normalize(); tw.crossVectors(d, tv); const r = .12;
      sp.p[i * 3] = p.x + tv.x * c * r * .2; sp.p[i * 3 + 1] = p.y + tw.y * e * r * .2; sp.p[i * 3 + 2] = p.z; for (let j = 0; j < 3; j++) sp.v[i * 3 + j] = d.getComponent(j) * v + tv.getComponent(j) * c + tw.getComponent(j) * e; sp.l[i * 2] = sp.l[i * 2 + 1] = .35 + Math.random() * 1.1; }
    sp.n = 1.6;
  }
  function stepSparks(dt) {
    if (sp.n <= 0) { sparks.visible = false; return; } sp.n -= dt; sparks.visible = true; const p = sp.p, v = sp.v, l = sp.l, dr = Math.exp(-dt * .9);
    for (let i = 0; i < MAXS; i++) { if (l[i * 2] <= 0) continue; l[i * 2] -= dt; const j = i * 3; v[j + 2] -= 9.8 * dt; v[j] *= dr; v[j + 1] *= dr; for (let k = 0; k < 3; k++) p[j + k] += v[j + k] * dt; if (p[j + 2] < .06 && v[j + 2] < 0 && p[j] > -16.6 && p[j] < 19 && Math.abs(p[j + 1]) < 11.4 && p[j + 2] > -1) { const f = -v[j + 2], a = Math.random() * 6.283; p[j + 2] = .06; v[j + 2] = f * (.12 + Math.random() * .22); v[j] = v[j] * .6 + Math.cos(a) * f * .45 * st.spread; v[j + 1] = v[j + 1] * .6 + Math.sin(a) * f * .45 * st.spread; } }
    for (const k of ['ip', 'iv', 'il']) sg.attributes[k].needsUpdate = true; sparkM.uniforms.K.value = st.size;
  }
  const tv = V3(), tw = V3(), nn = V3();

  // ---- the four sets: name, x of the trailer origin, y, side
  const SPOT = [['左前', 2.8, 8.1, 1], ['右前', 2.8, -8.1, -1], ['左後', -15.08, 7.55, 1], ['右後', -15.08, -7.55, -1]], RZ = Math.PI / 2;
  const U = SPOT.map(([name, x, y, s], i) => {
    const u = { i, name, s, rail: 1, fold: 0, door: 0, thr: 0, el: 0, er: 0, gp: 0, gy: 0, on: false, t: 0, wait: 0, phase: '', path: null, seg: 0, az: 0, spin: 0, pos: V3(), vel: V3(), acc: V3(), nose: V3(0, 0, 1), show: true };
    u.g = new THREE.Group(); u.g.position.set(x, y, 0); u.g.rotation.z = RZ; u.g.updateMatrix(); u.base = u.g.matrix.clone(); root.add(u.g);
    u.tn = TN.map(n => { const m = new THREE.Mesh(n.g, MT); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.userData.x = u; u.g.add(m); return m; });
    u.a = new THREE.Group(); u.a.matrixAutoUpdate = false; root.add(u.a); u.xn = XN.map(n => { const m = new THREE.Mesh(n.g, MX); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.userData.x = u; u.a.add(m); return m; });
    u.f = [0, 1].map(k => { const m = new THREE.Mesh(cone, flameM()); m.position.copy(NOZ); m.frustumCulled = false; m.renderOrder = 5 + k; m.visible = false; m.material.uniforms.S.value = 1 - k; u.a.add(m); return m; });
    u.gl = new THREE.Mesh(glowG, glowM()); u.gl.renderOrder = 4; u.gl.visible = false; root.add(u.gl); return u; });
  const dockM = u => track(deckN.k, u.rail, M4()).multiply(ATT).premultiply(u.base);
  // ---- paths: nodes joined by quintic curves, zero acceleration at the nodes
  function plan(u) {
    const sea = api.sea(), d = V3().setFromMatrixPosition(dockM(u)), s = u.s, k = st.speed, h = (st.alt - 1), N = [[d.x, d.y, d.z, 0, 0, 0]], add = (x, y, z, a, b, c) => N.push([x, y, z, a * k, b * k, c * k]);
    if (sea) { const H = 40 * h; add(d.x, d.y, d.z + 14, 0, 0, 5); add(d.x + 5, d.y + 2 * s, d.z + 36, 5, 3 * s, 11); add(48, 34 * s, 74 + H * .5, 32, 16 * s, 8); add(170, 74 * s, 90 + H, 44, 14 * s, 2); add(236, 142 * s, 94 + H, 0, 46 * s, 0); add(168, 210 * s, 92 + H, -46, 0, 0); add(-70, 210 * s, 88 + H, -46, 0, 0); add(-190, 210 * s, 84 + H, -44, 0, -1); add(-262, 138 * s, 78 + H * .7, 0, -40 * s, -1); add(-190, 60 * s, 66 + H * .3, 34, -18 * s, -3); add(-70, 16 * s, 48, 17, -6 * s, -2); add(d.x, d.y, 38, 0, 0, -1.6); }
    else { const H = 6 * h; add(d.x, d.y, d.z + 13, 0, 0, 2.6); add(d.x - 2, s * 16, d.z + 19 + H, -.6, 4 * s, .6); add(d.x - 9, s * 36, d.z + 22 + H, -2.6, 1.2 * s, 0); N[N.length - 1].spin = 1; add(d.x - 13, s * 40, d.z + 22 + H, 0, -.6 * s, 0); add(d.x - 8, s * 26, d.z + 20 + H, 2.2, -3 * s, 0); add(d.x, d.y, d.z + 17, 0, 0, -1.6); }
    add(d.x, d.y, d.z + 4, 0, 0, -1.5); N.push([d.x, d.y, d.z, 0, 0, -.12]);
    return N.slice(1).map((b, i) => { const a = N[i], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), va = Math.hypot(a[3], a[4], a[5]), vb = Math.hypot(b[3], b[4], b[5]); return { a, b, T: Math.max(1.2, (va < .2 || vb < .2 ? 1.9 : 2.25) * L / Math.max(.8, va + vb)) * (i ? 1 : 1.15), spin: b.spin }; });
  }
  function at(g, t, p, v, a) { const T = g.T, q = t / T, q2 = q * q, q3 = q2 * q, q4 = q3 * q, q5 = q4 * q; for (let i = 0; i < 3; i++) { const P0 = g.a[i], P1 = g.b[i], V0 = g.a[i + 3] * T, V1 = g.b[i + 3] * T, c3 = 10 * (P1 - P0) - 6 * V0 - 4 * V1, c4 = -15 * (P1 - P0) + 8 * V0 + 7 * V1, c5 = 6 * (P1 - P0) - 3 * (V0 + V1); p.setComponent(i, P0 + V0 * q + c3 * q3 + c4 * q4 + c5 * q5); v.setComponent(i, (V0 + 3 * c3 * q2 + 4 * c4 * q3 + 5 * c5 * q4) / T); a.setComponent(i, (6 * c3 * q + 12 * c4 * q2 + 20 * c5 * q3) / T / T); } }
  const B = [V3(), V3(), V3()];
  function fly(u, dt) {
    const sg0 = u.path[u.seg]; u.t += dt; let t = u.t; if (t >= sg0.T) { if (u.seg === u.path.length - 1) { u.a.matrix.copy(dockM(u)); u.phase = 'stop'; u.t = 0; api.thud(); api.say(u.name + ' X-BAT 已降回拖車'); return; } u.t = t -= sg0.T; u.seg++; }
    const g = u.path[u.seg], old = tp.copy(u.pos).clone(); at(g, t, u.pos, u.vel, u.acc); const v = u.vel, sp2 = v.length(), w = sm(13, 32, sp2), vh = Math.hypot(v.x, v.y);
    const want = vh > 9 && w > .02 ? Math.atan2(v.y, v.x) : (u.seg >= u.path.length - 5 || u.seg < 2 ? 0 : u.az); let da = ((want - u.az) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; u.az += clamp(da, -dt * 1.4, dt * 1.4); if (g.spin) u.spin = 2 * Math.PI * sm(0, 1, t / g.T); else u.spin = 0;
    const H = B[0].set(v.x * .13 + u.acc.x, v.y * .13 + u.acc.y, 9.8 + u.acc.z * .5).normalize(), F = B[1].copy(v).normalize(); F.z += .06; F.normalize(); const n = nn.copy(H).lerp(F, w).normalize(); u.nose.lerp(n, 1 - Math.exp(-dt * 5)).normalize();
    const N = u.nose, hx = Math.cos(u.az), hy = Math.sin(u.az), th = N.x * hx + N.y * hy, U0 = B[2].set(-N.z * hx, -N.z * hy, Math.max(th, 0)); U0.addScaledVector(N, -U0.dot(N)).normalize(); const lat = -u.acc.x * hy + u.acc.y * hx, bank = Math.atan2(lat, 9.8) * w; u.bank = lerp(u.bank || 0, bank, 1 - Math.exp(-dt * 4)); U0.applyAxisAngle(N, -u.bank + u.spin);
    const Y = B[0].copy(N).negate(), X = B[1].crossVectors(Y, U0); u.a.matrix.makeBasis(X, Y, U0).setPosition(u.pos);
    u.goal = lerp(.72 + clamp(u.acc.z / 9.8, -.4, .5) * .6, .5 + .3 * sm(20, 45, sp2), w); if (u.seg < 3) u.goal = Math.max(u.goal, 1); u.el = clamp(u.bank * .5 + Math.sin(u.t * 2.1 + u.i) * .15, -1, 1); u.er = clamp(-u.bank * .5 + Math.sin(u.t * 1.7) * .15, -1, 1); u.gp = clamp(u.acc.x * .12 + Math.sin(u.t * 2.3) * .12, -1, 1) * (1 - w); u.gy = clamp(u.acc.y * .12 * 1, -1, 1) * (1 - w);
    if (st.follow && u.i === st.sel) api.shift([u.pos.x - old.x, u.pos.y - old.y, u.pos.z - old.z]);
  }
  const PH = ['垂直起飛', '離開甲板上空', '轉入平飛', '環繞艦艇飛行', '環繞艦艇飛行', '環繞艦艇飛行', '環繞艦艇飛行', '環繞艦艇飛行', '環繞艦艇飛行', '返航減速', '仰起機身，尾部朝下', '垂直下降', '對準發射架'], PHH = ['垂直起飛', '橫移離艦', '懸停自轉一圈', '懸停移動', '返航', '回到拖車上方', '垂直下降', '對準發射架'];
  const name = u => !u.on ? (st.rail ? '停在發射架上' : '平放在拖車上') : u.phase === 'wait' ? '等待起飛順序' : u.phase === 'prep' ? '展開機翼，豎起發射架' : u.phase === 'fire' ? '點火' : u.phase === 'fly' ? (u.path.length > 10 ? PH : PHH)[u.seg] : u.phase === 'stop' ? '關車' : '再次出動前停留';
  function start(which) {
    if (api.busy()) { api.say('TADF 正在展示垂直起降，請先讓它降落'); return false; } st.test = false; const L = which < 0 ? [2, 3, 0, 1] : [which]; let k = 0;
    for (const i of L) { const u = U[i]; if (!u.show) continue; u.end = false; if (u.on) continue; Object.assign(u, { on: true, phase: 'wait', t: 0, wait: k++ * (api.sea() ? 6 : 9) }); } if (!k) return false; st.rail = true; st.folds = st.doors = st.demo = false; if (which >= 0) st.sel = which; else if (!U[st.sel].on) st.sel = L[0]; return true;
  }
  const stop = () => { for (const u of U) if (u.on) { u.end = true; if (u.phase === 'wait' || u.phase === 'prep' || u.phase === 'rest') { u.on = false; u.phase = ''; u.goal = 0; } } };
  let live = 0, T = 0;
  function tick(dt) {
    if (!root.visible) return false; T += dt; let mv = live > 0; live -= dt; const go = (u, k, t, r) => { if (u[k] !== t) { u[k] += clamp(t - u[k], -dt * r, dt * r); live = .3; mv = true; } };
    for (const u of U) {
      u.g.visible = u.a.visible = u.show; if (!u.show) { u.gl.visible = false; u.thr = 0; continue; }
      if (u.phase !== 'fly') { const lie = !st.rail && !u.on; go(u, 'rail', lie ? 0 : 1, .16); go(u, 'fold', st.folds && !u.on || lie ? 1 : 0, .4); go(u, 'door', st.doors && !u.on ? 1 : 0, .6); if (st.demo && !u.on) { u.el = Math.sin(T * 1.6); u.er = Math.sin(T * 1.6 + 1.6); u.gp = Math.sin(T * 1.1); u.gy = Math.cos(T * 1.1); live = .3; mv = true; } else { go(u, 'el', 0, 2); go(u, 'er', 0, 2); go(u, 'gp', 0, 2); go(u, 'gy', 0, 2); } }
      u.goal = u.on && ['fire', 'fly'].includes(u.phase) ? u.goal : st.test && !u.on && u.rail === 1 && (st.sel === u.i || st.testAll) ? .8 : 0;
      if (u.on) { if (u.phase !== 'fly') u.t += dt;
        if (u.phase === 'wait' && u.t > u.wait) { u.phase = 'prep'; u.t = 0; } else if (u.phase === 'prep' && u.rail === 1 && u.fold === 0 && u.door === 0 && u.t > .8) { u.phase = 'fire'; u.t = 0; u.goal = 1; api.fire(); }
        else if (u.phase === 'fire') { u.goal = 1; if (u.t > 2.2) { u.path = plan(u); u.phase = 'fly'; u.seg = 0; u.t = 0; u.az = 0; u.bank = 0; u.nose.set(0, 0, 1); u.pos.setFromMatrixPosition(dockM(u)); } }
        if (u.phase === 'fly') { fly(u, dt); mv = true; } else if (u.phase === 'stop') { u.goal = 0; if (u.t > 2) { if (st.loop && !u.end) { u.phase = 'rest'; u.t = 0; } else { u.on = false; u.phase = ''; } } } else if (u.phase === 'rest' && u.t > 6) { u.phase = 'prep'; u.t = 0; } }
      u.thr += clamp(u.goal - u.thr, -dt * 1.1, dt * .8); if (u.thr > .001) { mv = true; }
      if (u.phase !== 'fly') u.a.matrix.copy(dockM(u)); u.a.matrixWorldNeedsUpdate = true;
      TN.forEach((n, i) => { if (n.k) { track(n.k, u.rail, u.tn[i].matrix); u.tn[i].matrixWorldNeedsUpdate = true; } });
      XN.forEach((n, i) => { const m = u.xn[i].matrix; if (n.fold) track(n.fold, u.fold, m); else m.identity(); if (n.elev) m.multiply(track(n.elev, .5 + .5 * (n.side > 0 ? u.el : u.er), tm)); if (n.door) track(n.door, u.door, m); if (n.pitch) { track(n.pitch, .5 + .5 * u.gp, m); m.multiply(track(n.yaw, .5 + .5 * u.gy, tm)); } u.xn[i].matrixWorldNeedsUpdate = true; });
      // exhaust
      const p = u.thr, on = p > .02, c = TINT[st.color], fl = .93 + .07 * Math.sin(T * 53 + u.i * 2); for (const [k, m] of u.f.entries()) { m.visible = on; if (!on) continue; const q = m.material.uniforms; q.T.value = T + u.i; q.P.value = p * p * fl; q.B.value = st.bright; q.L.value = Math.max(.1, (k ? 3.4 : 6.2) * st.len * (.25 + .75 * p)); q.R.value = st.wid; q.A.value.set(...c[1]); q.C.value.set(...c[2]); }
      tn.copy(NOZ).applyMatrix4(u.a.matrix); jd.set(0, 1, 0).transformDirection(u.a.matrix); const ht = tn.z, near = on && inDeck(tn) && ht < 14 && jd.z < -.5; u.gl.visible = near; if (near) { const s = (5 + ht * 1.1) * (.7 + .3 * st.wid), e = p * p * fl * st.bright * 1.1 / (1 + ht * .35); u.gl.position.set(clamp(tn.x + jd.x * ht, -14, 17), tn.y, .075); u.gl.scale.set(s, Math.min(s, 2 * (11.3 - Math.abs(tn.y)) + 3), 1); u.gl.material.uniforms.C.value.set(...c[1]).multiplyScalar(e); }
      if (on && st.sparks > 0) { const rate = (u.phase === 'fire' ? 420 : near ? 300 : 70) * st.sparks * p; const n = Math.floor(rate * dt + Math.random()); spark(tn, jd, Math.min(n, 40)); }
      if (on && st.smoke > 0) api.smoke(tn, jd, p * st.smoke, near, dt, u);
    }
    if (sp.n > 0) mv = true; sparkM.uniforms.A.value.set(...TINT[st.color][1]); stepSparks(dt); W.xbTop = Math.max(0, ...U.map(u => u.on && Math.abs(u.pos.x) < 60 && Math.abs(u.pos.y) < 50 ? u.pos.z : 0)); return mv;
  }
  const tm = M4(), tn = V3(), jd = V3(), ray = new THREE.Raycaster(), nd = new THREE.Vector2(), bs = new THREE.Sphere();
  function pick(o, d) { if (!root.visible) return null; ray.ray.origin.set(...o); ray.ray.direction.set(...d).normalize(); let best = null; for (const u of U) { if (!u.show) continue; const q = ray.intersectObjects([u.tn[0], u.xn[1]], false)[0] || ray.intersectObjects(u.xn, false)[0]; if (q && (!best || q.distance < best.far)) best = { u, far: q.distance }; } return best; }
  tick(.001);
  return { root, st, U, TINT, start, stop, tick, pick, name, plan, at, busy: () => U.some(u => u.on), thrust: () => U.map(u => [u.thr, tn.copy(NOZ).applyMatrix4(u.a.matrix).toArray()]) };
}
