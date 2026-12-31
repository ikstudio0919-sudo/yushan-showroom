// TADF on the flight deck. Built from the TADF viewer; uses three.js (MIT licence, see three.LICENSE.txt).
// Materials, geometry unpacking, sky, light, shelter, crew and flame. Space: +X forward, +Y left, +Z up, metres.
function TADFWorld(THREE, canvas, context, TEX, bytes) {
  const small = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer:coarse)').matches;
  const R = new THREE.WebGLRenderer({ canvas, context });
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.localClippingEnabled = true;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .06, 3000); cam.up.set(0, 0, 1); cam.matrixAutoUpdate = cam.matrixWorldAutoUpdate = false;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const W = { R, scene, cam, small, parts: [], props: [], crew: [], changed: () => {} };
  const plane = W.plane = new THREE.Plane(V3(0, -1, 0), 99), clip = [plane];

  // ---- pictures
  const texs = {};
  function tex(n, o = {}) {
    if (texs[n]) return texs[n];
    const t = texs[n] = new THREE.Texture(), im = new Image();
    if (!o.data) t.colorSpace = THREE.SRGBColorSpace;
    t.premultiplyAlpha = !!o.pre; if (!o.clamp) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = small ? 4 : 8;
    im.onload = () => {
      if (small && im.width > 2048) { const c = document.createElement('canvas'); c.width = 2048; c.height = Math.round(2048 * im.height / im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); t.image = c; } else t.image = im;
      t.needsUpdate = true; W.changed();
    };
    im.onerror = () => console.error('picture', n);
    im.src = TEX[n]; return t;
  }
  // nine tiling detail pictures in one array: brushed metal, crinkle paint, rivets, cloth, leather, webbing, chipped paint, tread plate, camouflage
  const LAYER = { Brush: 0, Crinkle: 1, Rivet: 2, Cloth: 3, Leather: 4, Webbing: 5, Chip: 6, Tread: 7, Camo: 8 }, AVG = [.3487, .3425, .3775, .5301, .5501, .5408, .78, .5, 1];
  const NL = 9, DS = 512, detail = new THREE.DataArrayTexture(new Uint8Array(DS * DS * NL * 4).fill(150), DS, DS, NL);
  detail.format = THREE.RGBAFormat; detail.colorSpace = THREE.SRGBColorSpace; detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.magFilter = THREE.LinearFilter; detail.minFilter = THREE.LinearMipmapLinearFilter; detail.generateMipmaps = true; detail.anisotropy = 4; detail.needsUpdate = true;
  { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = DS; c.height = DS * NL; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); detail.image.data.set(g.getImageData(0, 0, DS, DS * NL).data); detail.needsUpdate = true; W.changed(); }; im.src = TEX['T_Detail.jpg']; }
  const b = (n, s, a) => [LAYER[n], s, a], CL = b('Cloth', 6, .8), CH = b('Chip', 1, .9);
  const DET = { Y_Titanium: b('Brush', 4, .4), Y_Bare: b('Brush', 5, .3), Y_FanTi: b('Brush', 7, .18), Y_CompTi: b('Brush', 9, .2), Y_Liner: b('Brush', 4, .4), Y_HotLiner: b('Brush', 5, .4), Y_HotSteel: b('Brush', 6, .3), Y_Cast: b('Crinkle', 12, .35), Y_GreyPaint: b('Crinkle', 10, .2), Y_Composite: b('Cloth', 9, .5),
    M_Fabric: b('Cloth', 9, .8), M_Rubber: b('Leather', 7, .5), M_Strap: b('Webbing', 12, .7), M_Black: b('Crinkle', 5, .5), M_CockpitGray: b('Crinkle', 5, .45), M_CockpitBlue: b('Crinkle', 5, .4), M_PanelGray: b('Crinkle', 5, .3), M_AvionicsBox: b('Crinkle', 5, .5), M_Primer: b('Crinkle', 3, .35), M_PrimerYellow: b('Crinkle', 3, .4), M_Structure: b('Crinkle', 3, .35), M_Steel: b('Brush', 4, .45), M_Alu: b('Brush', 4, .4), M_HeatShield: b('Crinkle', 2, .6), M_KaptonFoil: b('Crinkle', 3, .8), M_Braid: b('Webbing', 22, .8), M_NozzleA: b('Brush', 2, .8), M_NozzleB: b('Brush', 2, .8), M_NozzleIn: b('Brush', 3, .6), M_Duct: b('Brush', 1.5, .4), M_BayWhite: b('Rivet', 2, .85), M_GearWhite: b('Crinkle', 6, .25), M_MissileGrey: b('Brush', 1, .2),
    S_Steel: b('Brush', 3, .4), S_Galv: b('Brush', 1.5, .6), S_Rubber: b('Leather', 4, .5), S_Black: b('Crinkle', 3, .4), S_Yellow: CH, S_DoorSteel: b('Chip', .45, .85), S_RailSteel: b('Chip', .7, .8), S_GpuGreen: CH, S_Olive: b('Chip', 1.2, .6), S_Red: b('Chip', 1.4, .35), S_Blue: b('Chip', 1.3, .4), S_Oxide: b('Chip', 1, .7), S_YellowTread: b('Tread', 2, 1), S_Tread: b('Tread', 2, 1), S_Wood: b('Brush', 1.5, .8), S_Canvas: b('Cloth', 2, .8), S_Cream: b('Chip', .8, .4), S_Grey: b('Crinkle', 3, .3),
    W_Olive: CL, W_GSuit: CL, W_Tan: b('Webbing', 4, .6), W_Blue: CL, W_Navy: CL, W_Yellow: b('Cloth', 5, .35), W_Grey: b('Cloth', 9, .4), W_White: b('Cloth', 6, .4), W_Camo: b('Camo', 2, 1), W_Boot: b('Leather', 5, .7), W_BootTan: b('Leather', 5, .7), W_Glove: b('Leather', 6, .7), W_HiVisY: b('Webbing', 8, .4), W_GloveGrey: b('Leather', 6, .7), P_Suit: b('Cloth', 5, .9), P_GSuit: b('Cloth', 7, .9), P_Gsuit2: b('Cloth', 7, .9), P_Vest: b('Webbing', 4, .9), P_Web: b('Webbing', 9, .9), P_Glove: b('Leather', 6, .9), P_Boot: b('Leather', 5, .9), P_Patch: b('Cloth', 12, .9) };
  const GLOW = { M_NavRed: 1, M_NavGreen: 1, M_Formation: .10, M_LandingLamp: .5, S_Beacon: .6 }, HOT = { Y_HotTurb: 1, Y_HotLiner: .62, Y_HotComp: .12, Y_Liner: .1, M_NozzleIn: .12 };

  // ---- materials
  const U = W.U = { uDet: { value: detail }, uHot: { value: 0 }, uBurn: { value: 0 }, uTint: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uAmt: { value: 0 }, uSplit: { value: 0 }, uBright: { value: 0 }, uContrast: { value: 0 }, uSat: { value: 0 }, uHue: { value: 0 }, uGloss: { value: .56 }, uMetal: { value: .45 }, uLamp: { value: 1 }, uOpen: { value: 0 }, uT: { value: 0 }, uLift: { value: 0 }, uAirInv: { value: new THREE.Matrix4() } };
  // lift fan opening: a rounded rectangle cut straight through the fuselage behind the cockpit. uLift 1 cuts it out, -1 keeps only that piece (the doors)
  const LF = W.LF = { x: 2.25, a: .54, b: .5, r: .14 };
  const LIFTV = ' uniform mat4 uAirInv; uniform float uLift; varying vec3 vLift;', LIFTP = '#include <project_vertex>\n vLift=uLift<0.?position:(uAirInv*modelMatrix*vec4(transformed,1.)).xyz;';
  const LIFTF = ` uniform float uLift,uSide; varying vec3 vLift; void liftCut(){ if(uLift==0.) return; if(uLift<0.&&abs(uSide)<1.5&&vLift.y*uSide<.002) discard; vec2 q=abs(vLift.xy-vec2(${LF.x.toFixed(3)},0.))-vec2(${(LF.a - LF.r).toFixed(3)},${(LF.b - LF.r).toFixed(3)}); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-${LF.r.toFixed(3)}; if(uLift>0.?d<0.:d>-.004) discard; }`;
  function liftCut(s, keep) { s.uniforms.uAirInv = U.uAirInv; s.uniforms.uLift = keep ? { value: -1 } : U.uLift; s.uniforms.uSide = { value: keep || 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIFTV).replace('#include <project_vertex>', LIFTP); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIFTF).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n liftCut();'); }
  const AOF = '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=vAo; reflectedLight.indirectSpecular*=mix(vAo,1.,.15); reflectedLight.directDiffuse*=mix(1.,vAo,.45); reflectedLight.directSpecular*=vAo;';
  const cache = {}, skinM = W.skinM = [];
  function uber(key, o = {}) { // one shader for every plain material: colour, metalness, roughness, glow and detail come with the vertices
    if (cache[key]) return cache[key];
    const m = cache[key] = new THREE.MeshStandardMaterial({ side: 2, roughness: 1, metalness: 1, ...o });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uDet: U.uDet, uHot: U.uHot, uBurn: U.uBurn, uOpen: key === 'crew' ? { value: .4 } : U.uOpen });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 acol; attribute vec4 aux; attribute vec3 det; attribute float ao; varying vec3 vCol; varying vec4 vAux; varying vec4 vDet; varying float vAo; uniform float uOpen;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vCol=acol; vAux=aux; vDet=vec4(uv*det.y,det.x,det.z); vAo=mix(ao,1.,uOpen);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n precision highp sampler2DArray; uniform sampler2DArray uDet; uniform float uHot,uBurn; varying vec3 vCol; varying vec4 vAux; varying vec4 vDet; varying float vAo; vec3 kD;')
        .replace('#include <map_fragment>', `kD=vec3(1.); if(vDet.w>.01){ float L=floor(vDet.z+.5); float av=L<.5?.3487:L<1.5?.3425:L<2.5?.3775:L<3.5?.5301:L<4.5?.5501:L<5.5?.5408:L<6.5?.78:L<7.5?.5:1.; kD=mix(vec3(1.),texture(uDet,vec3(vDet.xy,L)).rgb/av,vDet.w); } diffuseColor.rgb=min(vCol*kD,vec3(.95));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vAux.y*mix(1.,1.6-.6*kD.g,vDet.w),.05,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vAux.x;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 if(vDet.w>.01){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float d=dot(sx,r1), h=kD.g*.0009; vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(d)*normal-g); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCol*vAux.z*36.+vec3(1.,.2,.03)*vAux.w*(uHot*.9+uBurn*1.8);')
        .replace('#include <aomap_fragment>', AOF);
      if (/^air/.test(key)) liftCut(s);
    };
    m.customProgramCacheKey = () => /^air/.test(key) ? 'uberAir' : 'uber';
    return m;
  }
  function withAo(m, extra) {
    m.onBeforeCompile = s => {
      s.uniforms.uOpen = U.uOpen; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float ao; uniform float uOpen; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo=mix(ao,1.,uOpen);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vAo;').replace('#include <aomap_fragment>', AOF);
      extra?.(s);
    };
    return m;
  }
  function paint(side, keep) { // the painted detail stays, only its colour changes
    const up = side === 'Up', m = withAo(new THREE.MeshStandardMaterial({ side: 2, map: tex(`T_${side}_BC.jpg`), normalMap: tex(`T_${side}_N.jpg`, { data: true }), clippingPlanes: clip }), s => {
      for (const k of ['uTint', 'uLow', 'uAmt', 'uSplit', 'uBright', 'uContrast', 'uSat', 'uHue', 'uGloss', 'uMetal']) s.uniforms[k] = U[k];
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 uTint,uLow; uniform float uAmt,uSplit,uBright,uContrast,uSat,uHue,uGloss,uMetal;')
        .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 LW=vec3(.2126,.7152,.0722), c0=diffuseColor.rgb${up ? '*vec3(.80,.815,.83)' : '*1.15'}, tn=${up ? 'uTint' : 'mix(uTint,uLow,uSplit)'}; float base=${up ? '.176' : '.066'}, am=${up ? 'uAmt' : 'max(uAmt,uSplit)'}, l=max(dot(c0,LW),1e-4), bl=mix(base,max(dot(tn,LW),.004),am);
  vec3 c=mix(c0,tn*(l/base),am); c=bl*pow(max(c,1e-4)/bl,vec3(exp2(uContrast*1.4))); c=max(mix(vec3(dot(c,LW)),c,uSat>0.?1.+uSat*4.:1.+uSat),0.);
  float a=uHue*3.14159265; vec3 k=vec3(.57735); c=max(c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a)),0.)*exp2(uBright*2.); diffuseColor.rgb=min(c,vec3(.95)); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(.84,.15,uGloss),.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=uMetal*.8;'); liftCut(s, keep);
    });
    m.customProgramCacheKey = () => 'paint' + side; return m;
  }
  W.doorPaint = (side, half) => paint(side, half); // half: 2 the whole opening, 1 or -1 its left or right side only
  const LAMPS = { value: [] };
  function lit(o, floor) { // concrete: pools of light under the twelve ceiling lamps, computed here instead of twelve real lights
    const m = new THREE.MeshStandardMaterial({ side: 2, ...o });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uLamp: U.uLamp, uLamps: LAMPS, uRefl: W.refl, uRM: W.reflM, uRA: W.reflA });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWp;' + (floor ? ' uniform mat4 uRM; varying vec4 vRp;' : '')).replace('#include <project_vertex>', '#include <project_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;' + (floor ? ' vRp=uRM*vec4(vWp,1.);' : ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vWp; uniform vec3 uLamps[12]; uniform float uLamp;' + (floor ? ' varying vec4 vRp; uniform sampler2D uRefl; uniform float uRA;' : ''))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 wn=inverseTransformDirection(normal,viewMatrix); float e=0.; for(int i=0;i<12;i++){ vec3 d=uLamps[i]-vWp; float q=dot(d,d); d/=sqrt(q); float cone=smoothstep(.12,.75,d.z); e+=max(dot(wn,d),0.)*cone*30./(q+1.2); e+=(.5+.5*dot(wn,-normalize(vec3(vWp.xy-uLamps[i].xy,vWp.z+6.))))*.9/(1.+q*.05); }
  if(vWp.x>21.4||abs(vWp.y)>13.4) e*=.12; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.95,.87)*e*uLamp*RECIPROCAL_PI; }`)
        .replace('#include <opaque_fragment>', floor ? `{ vec2 ruv=vRp.xy/vRp.w; float fr=mix(.045,1.,pow(1.-max(dot(normal,normalize(vViewPosition)),0.),4.)), wet=1.-smoothstep(.18,.62,roughnessFactor); vec3 rr=textureLod(uRefl,ruv+(texture2D(map,vMapUv*7.).rg-.5)*.004,mix(3.6,.8,wet)).rgb; outgoingLight+=rr*fr*mix(.35,1.,wet)*uRA; }\n#include <opaque_fragment>` : '#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'lit' + (floor ? 'F' : ''); return m;
  }
  W.refl = { value: null }; W.reflM = { value: new THREE.Matrix4() }; W.reflA = { value: 0 };
  const HUDV = 'varying vec3 P; void main(){ P=position*100.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  const HUDF = `varying vec3 P; float LN(float d,float w){ return 1.-smoothstep(w*.5,w,abs(d)); } float IN(float x,float h){ return step(abs(x),h); }
void main(){ vec2 q=vec2(-P.y,P.z-316.4); float o=0.,r=length(q); o+=LN(length(q-vec2(0.,1.2))-.55,.10)+LN(q.y-1.2,.09)*step(.55,abs(q.x))*IN(q.x,1.7)+LN(q.x,.09)*step(1.75,q.y)*step(q.y,2.5);
 for(int i=-2;i<3;i++) o+=LN(q.y-float(i)*2.6+.4,.08)*step(1.9,abs(q.x))*IN(q.x,4.2)*(i<0?step(.4,fract(q.x*1.6)):1.);
 o+=LN(fract(q.y/.9)-.5,.10)*step(6.6,abs(q.x))*IN(q.x,7.4)*IN(q.y,5.5)+LN(abs(q.x)-7.5,.07)*IN(q.y,5.5); o+=LN(fract(q.x/1.2)-.5,.08)*step(6.3,q.y)*step(q.y,7.1)*IN(q.x,5.4)+LN(q.y-6.2,.07)*IN(q.x,5.4);
 o=min(o,1.); gl_FragColor=vec4(mix(vec3(.12,.34,.17),vec3(.15,1.,.35),o),mix(.13,.95,o)); }`;
  const CLEAN = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { float a=max(sampledDiffuseColor.a,.004); diffuseColor.rgb=pow(min(pow(sampledDiffuseColor.rgb,vec3(1./2.2))/a,vec3(1.)),vec3(2.2)); }'); }; // colour is stored multiplied by alpha, so empty areas cannot darken the edges
  const DEC = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: 2 };
  function own(n) {
    if (cache[n]) return cache[n];
    const S = o => new THREE.MeshStandardMaterial({ side: 2, ...o });
    const mk = {
      M_Paint: () => paint('Up'), M_PaintLow: () => paint('Low'),
      M_Decal: () => S({ ...DEC, map: tex('T_Decal.png', { clamp: true, pre: true }), roughness: .5, clippingPlanes: clip, onBeforeCompile: s => { CLEAN(s); liftCut(s); } }), Y_Decal: () => S({ ...DEC, map: tex('T_Labels.png', { pre: true }), roughness: .42, clippingPlanes: clip, onBeforeCompile: CLEAN }),
      M_CkptLabel: () => withAo(S({ map: tex('T_Ckpt_BC.jpg'), roughness: .5, clippingPlanes: clip })), M_Display: () => new THREE.MeshBasicMaterial({ map: tex('T_Display.jpg', { clamp: true }), side: 2, color: new THREE.Color(1.5, 1.5, 1.5), clippingPlanes: clip }),
      M_HudGlass: () => new THREE.ShaderMaterial({ vertexShader: HUDV, fragmentShader: HUDF, transparent: true, depthWrite: false, side: 2 }),
      M_Glass: () => S({ color: '#4a3511', roughness: .05, metalness: 0, transparent: true, opacity: .4, depthWrite: false, envMapIntensity: 1.6, clippingPlanes: clip }), M_Ribbon: () => S({ map: tex('T_Ribbon.jpg'), roughness: .8, clippingPlanes: clip }),
      S_Concrete: () => { const m = lit({ map: tex('T_Concrete_BC.jpg'), normalMap: tex('T_Concrete_N.jpg', { data: true }), roughness: .88, color: new THREE.Color(.92, .94, .96) }); for (const t of [m.map, m.normalMap]) t.repeat.set(1 / 14.4, 1 / 14.4); return m; },
      S_Floor: () => lit({ map: tex('T_ShelterFloor_BC.jpg', { clamp: true }), roughnessMap: tex('T_ShelterFloor_R.jpg', { clamp: true, data: true }), roughness: 1.05, color: new THREE.Color(.86, .88, .91) }, true),
      S_Ramp: () => S({ map: tex('T_Ramp_BC.jpg'), roughness: .9 }), S_Forest: () => S({ map: tex('T_Forest_BC.jpg'), color: new THREE.Color(.62, .60, .66), roughness: 1, envMapIntensity: .6 }),
      S_Signs: () => S({ map: tex('T_Signs_BC.jpg'), roughness: .5 }), S_Screens: () => new THREE.MeshBasicMaterial({ map: tex('T_Signs_BC.jpg'), color: new THREE.Color(1.6, 1.6, 1.6), side: 2 }),
      S_LampGlow: () => new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 6.4, 5.2), side: 2 }), W_Badges: () => S({ map: tex('T_Badges_BC.jpg'), roughness: .85 })
    };
    mk.M_GlassEO = mk.M_Glass; if (n === 'M_GlassEO') return cache[n] = own('M_Glass');
    return cache[n] = mk[n]();
  }

  // ---- geometry from the packed files
  const raw = bytes;
  function geometry(d, pal) {
    const n = d.n, q = new Uint16Array(raw(d.pos)), pos = new Float32Array(n * 3), no = new Int8Array(raw(d.nor)), nor = new Float32Array(n * 3), u = new Uint16Array(raw(d.uv)), uv = new Float32Array(n * 2), mt = new Uint8Array(raw(d.mat));
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = d.lo[k] + (d.hi[k] - d.lo[k]) * q[i * 3 + k] / 65535;
      for (let k = 0; k < 2; k++) uv[i * 2 + k] = d.ul[k] + (d.uh[k] - d.ul[k]) * u[i * 2 + k] / 65535;
      let x = no[i * 2] / 127, y = no[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (t >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z) || 1; nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
    }
    const g = new THREE.BufferGeometry(), A = (k, a, s, nm) => g.setAttribute(k, new THREE.BufferAttribute(a, s, nm));
    A('position', pos, 3); A('normal', nor, 3); A('uv', uv, 2); A('ao', new Uint8Array(raw(d.ao)), 1, true);
    if (d.groups.some(x => x[0] === 'U')) {
      const col = new Uint16Array(n * 3), aux = new Uint8Array(n * 4), det = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const [nm, r, gg, bb, me, ro] = pal[mt[i]], D = DET[nm]; const c = nm === 'W_Camo' ? [1, 1, 1] : [r, gg, bb];
        for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.min(1, c[k]) * 65535;
        aux[i * 4] = me * 255; aux[i * 4 + 1] = ro * 255; aux[i * 4 + 2] = (GLOW[nm] || 0) * 255; aux[i * 4 + 3] = (HOT[nm] || 0) * 255;
        if (D) { det[i * 3] = D[0]; det[i * 3 + 1] = D[1]; det[i * 3 + 2] = D[2]; }
      }
      A('acol', col, 3, true); A('aux', aux, 4, true); A('det', det, 3);
    }
    if (d.jw) { A('skinWeight', new Uint8Array(raw(d.jw)), 4, true); A('skinIndex', new Uint8Array(raw(d.ji)), 4); }
    g.setIndex(new THREE.BufferAttribute(new (d.w === 2 ? Uint16Array : Uint32Array)(raw(d.idx)), 1));
    let at = 0; d.groups.forEach(([, c], i) => { g.addGroup(at, c, i); at += c; });
    g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  W.geometry = geometry; W.uber = uber; W.own = own; W.clip = clip;

  // ---- sky, clouds and stars on an endless dome
  const noise = (() => { // tiling value noise in four octaves
    const N = 256, a = new Uint8Array(N * N * 4), h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) {
      let v = 0, am = .5; for (let o = 0; o < 4; o++) { const f = (c < 2 ? 4 : 16) << o, X = x / N * f, Y = y / N * f, i = Math.floor(X), j = Math.floor(Y); let p = X - i, q = Y - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const g = (m, n) => h((i + m) % f, (j + n) % f, c * 7 + o); v += am * lerp(lerp(g(0, 0), g(1, 0), p), lerp(g(0, 1), g(1, 1), p), q); am *= .5; }
      a[(y * N + x) * 4 + c] = clamp(v / .9375, 0, 1) * 255;
    }
    const t = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  })();
  const C3 = h => new THREE.Color(h), SKY = [ // day, dusk, night
    { zen: C3('#2a5f9e'), hor: C3('#b9cfdf'), sun: C3('#fff3df'), lit: C3('#ffffff'), sha: C3('#8fa3bb'), dir: [.62, .42, .66], I: 3.4, gain: 1 },
    { zen: C3('#2b3f6e'), hor: C3('#f0a35e'), sun: C3('#ffab5e'), lit: C3('#ffb877'), sha: C3('#6b4a58'), dir: [.80, .52, .16], I: 2.5, gain: .8 },
    { zen: C3('#050a18'), hor: C3('#16253f'), sun: C3('#a9c4ff'), lit: C3('#6f86b5'), sha: C3('#141d33'), dir: [.45, -.55, .55], I: .42, gain: .55 }];
  const su = { uN: { value: noise }, zen: { value: C3('#000') }, hor: { value: C3('#000') }, sunC: { value: C3('#000') }, lit: { value: C3('#000') }, sha: { value: C3('#000') }, sunD: { value: V3(0, 0, 1) }, uSea: { value: 0 }, uNight: { value: 0 }, uX: { value: 0 }, uT: U.uT, gain: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ side: 2, depthTest: false, depthWrite: false, uniforms: su,
    vertexShader: 'varying vec3 D; void main(){ D=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 D; uniform sampler2D uN; uniform vec3 zen,hor,sunC,lit,sha,sunD; uniform float uSea,uNight,uX,uT,gain;
const float TOP=-130., DEP=380.;
float fb(vec2 p){ return texture2D(uN,p).r*.62+texture2D(uN,p*3.1+.37).g*.26+texture2D(uN,p*9.7).b*.12; }
float top(vec2 p){ vec2 u=vec2(p.x+uX,p.y)*.00021; float n=texture2D(uN,u).r*.6+texture2D(uN,u*2.7+.37).r*.27+texture2D(uN,u*7.3+.11).r*.10+texture2D(uN,u*6.).b*.05; return TOP-DEP*(1.-smoothstep(.30,.72,n)); }
vec3 skyc(vec3 d){ float h=clamp(d.z,0.,1.), s=max(dot(d,sunD),0.); vec3 c=mix(hor,zen,pow(h,.42)); c+=sunC*(pow(s,6.)*.22*(1.-h)+pow(s,60.)*.35); c+=sunC*smoothstep(.99965,.9998,s)*mix(9.,1.6,uNight);
 if(uNight>.4&&d.z>0.){ vec3 q=floor(d*260.); float r=fract(sin(dot(q,vec3(12.98,78.23,37.72)))*43758.5); c+=vec3(.8,.9,1.)*step(.9975,r)*(r-.9975)*340.*smoothstep(.0,.25,d.z)*(uNight-.4); } return c; }
void main(){ vec3 d=normalize(D), c=skyc(d);
 if(uSea<.5){ if(d.z>.01){ vec2 p=d.xy/(d.z+.12)*.09; p.x+=uT*.0006; float n=fb(p), a=smoothstep(.54,.74,n)*smoothstep(.015,.16,d.z), l=clamp((n-fb(p+sunD.xy*.018))*5.+.62,0.,1.); c=mix(c,mix(sha,lit,l)*gain,a*.9); } }
 else if(d.z<-.003){ float t0=TOP/d.z, t1=min((TOP-DEP)/d.z,t0+16000.), n=float(${small ? 26 : 48}), a=t0, b=t1, j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5);
   for(int i=0;i<${small ? 26 : 48};i++){ float f=(float(i)+j)/n, t=mix(t0,t1,f*f*.6+f*.4); vec3 p=d*t; if(p.z<top(p.xy)){ b=t; break; } a=t; }
   for(int i=0;i<6;i++){ float m=(a+b)*.5; if(d.z*m<top(d.xy*m)) b=m; else a=m; }
   vec2 q=d.xy*b; float e=max(38.,b*.012), z=top(q), h=(z-TOP+DEP)/DEP; vec3 N=normalize(vec3(z-top(q+vec2(e,0.)),z-top(q+vec2(0.,e)),e*1.5));
   float l=clamp(dot(N,sunD)*.85+.22,0.,1.)*mix(.35,1.,smoothstep(.05,.75,h))+smoothstep(.5,1.,h)*.14; vec3 k=mix(mix(sha,hor,.18)*mix(.62,1.,h),lit,clamp(l,0.,1.))*gain; c=mix(k,hor*mix(1.,.9,uNight),1.-exp(-b*.00011)); c=mix(c,hor*mix(1.,.9,uNight),smoothstep(-.03,-.003,d.z)); }
 else c=mix(hor*mix(1.,.9,uNight),c,smoothstep(-.003,.05,d.z));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` }));
  dome.frustumCulled = false; dome.renderOrder = -100; scene.add(dome);

  // ---- light
  const sun = new THREE.DirectionalLight('#fff', 3), key = new THREE.DirectionalLight('#fff1dd', 1.1), fill = new THREE.HemisphereLight('#dfe6ee', '#8b8378', .25), fire = new THREE.PointLight('#ffb27a', 0, 22, 1.6), beam = new THREE.SpotLight('#eef4ff', 0, 60, .34, .6, 1.4);
  for (const [l, s, w, h] of [[sun, small ? 1024 : 2048, 15, 15], [key, small ? 1024 : 2048, 21, 13.5]]) { l.castShadow = true; l.shadow.mapSize.set(s, s); l.shadow.bias = -.0005; l.shadow.normalBias = .025; l.shadow.radius = 5; Object.assign(l.shadow.camera, { left: -w, right: w, top: h, bottom: -h, near: 1, far: 90 }); l.shadow.autoUpdate = false; scene.add(l, l.target); }
  key.position.set(1.6, 2.4, 9.6); key.target.position.set(1.6, 0, 0); key.shadow.camera.up.set(1, 0, 0); key.shadow.camera.far = 14; key.shadow.camera.near = .3;
  Object.assign(key.shadow.camera, { left: -13.5, right: 13.5, top: 21, bottom: -21 }); key.shadow.camera.updateProjectionMatrix();
  fire.position.set(-10.5, 0, 2.2); beam.position.set(3.45, 0, 1.1); beam.target.position.set(24, 0, -1.4); scene.add(fill, fire, beam, beam.target);
  W.shadows = () => { sun.shadow.needsUpdate = key.shadow.needsUpdate = true; };
  const E = W.E = { place: 'hall', time: 0, lamps: true, beam: false };
  let night = 0, lampA = 1; const pm = new THREE.PMREMGenerator(R), cubeRT = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: false }), cube = new THREE.CubeCamera(.3, 2500, cubeRT); cube.up.set(0, 0, 1); scene.add(cube);
  let envRT = null, dirtyEnv = true;
  // the flight deck: invisible, it only takes the shadow of the aircraft
  const deck = W.deck = new THREE.Mesh(new THREE.PlaneGeometry(36.5, 21.6).translate(2.4, 0, .055), new THREE.ShadowMaterial({ opacity: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); deck.receiveShadow = true; deck.renderOrder = -5; scene.add(deck); dome.visible = false;
  const air = W.air = new THREE.Group(), hall = W.hall = new THREE.Group(), outd = W.outd = new THREE.Group(), kit = W.kit = new THREE.Group(), folk = W.folk = new THREE.Group(); scene.add(air, hall, outd, kit, folk);
  function light() { // everything that follows the time of day and the place
    const t = night, i = Math.min(1, Math.floor(t)), f = t - i, a = SKY[i], b2 = SKY[i + 1], inside = E.place === 'hall', fly = E.place === 'sky', jet = E.place === 'fly'; (jet ? W.fw : scene).add(dome); { const s = sun.shadow, f = jet ? 230 : 90; if (s.camera.far !== f) { s.camera.far = f; s.bias = jet ? -.0002 : -.0005; s.camera.updateProjectionMatrix(); } } if (fire.parent !== air) air.add(fire, beam, beam.target);
    for (const [k, s] of [['zen', 'zen'], ['hor', 'hor'], ['lit', 'lit'], ['sha', 'sha'], ['sunC', 'sun']]) su[k].value.copy(a[s]).lerp(b2[s], f);
    const d = su.sunD.value.set(...a.dir).lerp(V3(...b2.dir), f).normalize(); su.gain.value = lerp(a.gain, b2.gain, f); su.uNight.value = clamp(t - 1, 0, 1); su.uSea.value = fly ? 1 : 0;
    sun.color.copy(su.sunC.value); sun.intensity = lerp(a.I, b2.I, f) * (fly && t > 1.5 ? 2.6 : 1); sun.position.copy(d).multiplyScalar(45); sun.target.position.set(0, 0, 1);
    
    key.intensity = inside ? 2.1 * lampA : 0; key.castShadow = inside; U.uLamp.value = inside ? lampA : 0; fill.intensity = inside ? .1 + 1.25 * lampA : jet ? .5 : .3;
    own('S_LampGlow').color.setRGB(.25 + 6.7 * lampA, .24 + 6.1 * lampA, .2 + 5 * lampA);
     beam.intensity = E.beam ? 900 : 0;
    hall.visible = outd.visible = false; W.onLight?.(su, sun, fill, scene); W.shadows(); dirtyEnv = true; W.changed();
  }
  W.light = light; W.su = su; W.dome = dome; W.sun = sun; W.dark = () => night;
  let cubeFar = null;
  function capture() {
    dirtyEnv = false; const v = [air.visible, folk.visible, kit.visible], xb = W.xb && W.xb.visible; const tk = W.tank && W.tank.visible; if (W.tank) W.tank.visible = false; if (W.xb) W.xb.visible = false; dome.visible = true; deck.visible = false; air.visible = folk.visible = kit.visible = false; const old = scene.environment; if (!envRT) scene.environment = null; const ra = W.reflA.value; W.reflA.value = 0;
    cube.position.set(1, 0, E.place === 'hall' ? 3.2 : 3); const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; if (E.place === 'fly') { if (!cubeFar) { cubeFar = new THREE.CubeCamera(2, 60000, cubeRT); cubeFar.up.set(0, 0, 1); W.fw.add(cubeFar); } cubeFar.position.set(0, 0, 30); cubeFar.update(R, W.fw); } else cube.update(R, scene); R.toneMapping = tm; scene.environment = old; W.reflA.value = ra;
    [air.visible, folk.visible, kit.visible] = v; if (W.tank) W.tank.visible = tk; if (W.xb) W.xb.visible = xb; dome.visible = false; deck.visible = true; const n = pm.fromCubemap(cubeRT.texture); envRT?.dispose(); envRT = n; scene.environment = n.texture; W.changed();
  }
  let second = 0;
  W.stepLight = (dt, still) => { const nt = still ? E.time : night + clamp(E.time - night, -dt * .8, dt * .8), nl = still ? +E.lamps : lampA + clamp(+E.lamps - lampA, -dt * 3, dt * 3); if (nt !== night || nl !== lampA) { night = nt; lampA = nl; light(); second = 2; } if (dirtyEnv && (night === E.time && lampA === +E.lamps || !envRT)) { capture(); if (second-- > 0) dirtyEnv = true; } };
  W.isDark = () => night > .6; W.seaX = x => { su.uX.value = x; };

  // ---- mirror image of the scene in the wet floor
  const mirRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), mcam = new THREE.PerspectiveCamera(); W.refl.value = mirRT.texture; let mirrorOn = !small;
  W.mirror = v => { if (v !== undefined) mirrorOn = v; return mirrorOn; };
  function mirror() {
    const on = mirrorOn && E.place === 'hall' && cam.position.z > .05; W.reflA.value = on ? 1 : 0; if (!on) return;
    const d = cam.getWorldDirection(V3()); mcam.fov = cam.fov; mcam.aspect = cam.aspect; mcam.near = cam.near; mcam.far = 400; mcam.position.set(cam.position.x, cam.position.y, -cam.position.z); const u = V3(0, 1, 0).applyQuaternion(cam.quaternion); mcam.up.set(u.x, u.y, -u.z); mcam.lookAt(mcam.position.x + d.x, mcam.position.y + d.y, mcam.position.z - d.z); mcam.updateProjectionMatrix(); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.updateMatrixWorld();
    W.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    const fl = W.floor; if (fl) fl.visible = false; outd.children.forEach(o => { if (o.userData.ramp) o.visible = false; }); const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(mirRT); R.clear(); R.render(scene, mcam); R.setRenderTarget(null); R.toneMapping = tm; if (fl) fl.visible = true; outd.children.forEach(o => { o.visible = true; });
  }
  let rt = null, rfb = null; const inv = new THREE.Matrix4();
  W.relight = () => { light(); }; W.envNow = () => { if (dirtyEnv) { R.resetState(); capture(); R.setRenderTarget(null); R.resetState(); plain(); } };
  const plain = () => { const g = context; g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.BROWSER_DEFAULT_WEBGL); g.pixelStorei(g.UNPACK_ROW_LENGTH, 0); g.pixelStorei(g.UNPACK_IMAGE_HEIGHT, 0); g.pixelStorei(g.UNPACK_SKIP_PIXELS, 0); g.pixelStorei(g.UNPACK_SKIP_ROWS, 0); g.pixelStorei(g.UNPACK_SKIP_IMAGES, 0); }; plain();
  W.camera = (proj, view) => { cam.projectionMatrix.fromArray(proj); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.matrixWorldInverse.fromArray(view); cam.matrixWorld.copy(cam.matrixWorldInverse).invert(); cam.matrix.copy(cam.matrixWorld); cam.matrix.decompose(cam.position, cam.quaternion, cam.scale); };
  W.draw = (fb, w, h) => { // colour and depth go straight into the ship's frame buffer, so both hide each other correctly
    R.resetState(); if (rfb !== fb) { rfb = fb; rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }); R.setRenderTargetFramebuffer(rt, fb); }
    const s = sun.shadow, z = Math.max(0, air.visible ? air.position.z : 0, W.xbTop || 0), q = (W.tank || W.xb && W.xb.visible ? 24 : 13.5) + z * .7; if (Math.abs(s.camera.right - q) > .5) { Object.assign(s.camera, { left: -q, right: q, top: q, bottom: -q }); s.camera.updateProjectionMatrix(); } sun.target.position.set(0, 0, 1 + z * .5); sun.position.copy(su.sunD.value).multiplyScalar(45).add(sun.target.position);
    R.autoClear = false; R.setRenderTarget(rt); R.render(scene, cam); R.setRenderTarget(null); R.resetState(); plain();
  };

  // ---- shelter and ground equipment
  W.buildEnv = J => {
    LAMPS.value = J.lamps.map(p => V3(...p)); const by = {};
    for (const q of J.parts) {
      const src = q.share ? by[q.share] : q; if (!q.share) { q.g = geometry(q.geo, J.pal); q.kinds = q.geo.groups.map(x => x[0]); delete q.geo; } by[q.name] = q;
      const m = q.mesh = new THREE.Mesh(src.g, src.kinds.map(k => k === 'U' ? uber('world') : own(k))), [x, y, z, rz] = q.at || [0, 0, 0, 0]; m.position.set(x, y, z); m.rotation.z = rz * Math.PI / 180; m.userData.q = q; q.at = [x, y, z, rz];
      const flat = /^(S_Floor|O_Ramp|O_Hills)$/.test(q.name); m.castShadow = !flat && !/^(S_LampGlow|S_LampBodies|S_Pipes|S_Conduits|O_Shelters)/.test(q.name); if (q.layer === 'shelter' && m.castShadow) { m.onBeforeShadow = (r, o, c, sc, g) => { if (sc === key.shadow.camera) g.setDrawRange(0, 0); }; m.onAfterShadow = (r, o, c, sc, g) => g.setDrawRange(0, Infinity); } // walls stop the sun, not the ceiling light
      m.receiveShadow = q.name !== 'O_Hills'; if (q.name === 'S_Floor') W.floor = m; if (q.name === 'O_Ramp') { m.userData.ramp = true; m.position.z -= .01; }
      kit.add(m); W.props.push(q);
    }
    W.env = by; W.loader = J.loader; W.radar = J.radar;
  };

  // ---- people: sampled actions, blended between samples
  W.buildCrew = (J, cast) => {
    const NB = J.bones.length, clips = {}; for (const [k, c] of Object.entries(J.clips)) clips[k] = { n: c.n, dt: c.dt, m: new Float32Array(raw(c.m)), len: (c.n - 1) * c.dt }; W.clips = clips;
    const g = {}, box = new THREE.BoxGeometry(.62, .62, 1.86); box.translate(0, 0, .93); const hitM = new THREE.MeshBasicMaterial({ visible: false });
    for (const [body, label, x, y, tag, yaw, note] of cast) {
      g[body] ||= geometry(J.people[body], J.pal); const bones = J.bones.map(() => new THREE.Bone()), sk = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())); sk.update = () => {};
      const m = new THREE.SkinnedMesh(g[body], J.people[body].groups.map(([k]) => k === 'U' ? uber('crew') : own(k))); m.bindMode = 'detached'; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      const root = new THREE.Group(); root.position.set(x, y, 0); root.rotation.z = yaw; root.add(m); const hit = new THREE.Mesh(box, hitM); root.add(hit); folk.add(root);
      const c = { label, note, tag, root, mesh: m, sk, hit, clip: tag === 'worker' ? 'Work' : tag === 'notes' ? 'Notes' : 'Idle', t: Math.random() * 4, from: null, mix: 1, wait: 1 + Math.random() * 5, path: null, greet: 0, yaw }; hit.userData.c = c; c.rest = c.clip; W.crew.push(c); poseCrew(c, 0);
    }
  };
  function play(c, n) { if (c.clip === n) return; c.from = { clip: c.clip, t: c.t }; c.mix = 0; c.clip = n; c.t = 0; }
  const bufA = new Float32Array(12);
  function sample(cl, t, bone, out) { const f = (t % cl.len) / cl.dt, i = Math.floor(f), k = f - i, n = bone * 12, w = cl.m.length / cl.n, a = i * w + n, bb = Math.min(cl.n - 1, i + 1) * w + n; for (let j = 0; j < 12; j++) out[j] = cl.m[a + j] + (cl.m[bb + j] - cl.m[a + j]) * k; }
  const bufB = new Float32Array(12);
  function poseCrew(c, dt) {
    const cl = W.clips[c.clip]; c.t += dt; if (c.mix < 1) c.mix = Math.min(1, c.mix + dt / .3); const M = c.sk.boneMatrices, nb = c.sk.bones.length, w = c.mix * c.mix * (3 - 2 * c.mix);
    for (let i = 0; i < nb; i++) { sample(cl, c.clip === 'Salute' ? Math.min(c.t, cl.len - .001) : c.t, i, bufA); if (c.mix < 1 && c.from) { sample(W.clips[c.from.clip], c.from.t, i, bufB); for (let j = 0; j < 12; j++) bufA[j] = bufB[j] + (bufA[j] - bufB[j]) * w; } for (let q = 0; q < 4; q++) { M[i * 16 + q * 4] = bufA[q * 3]; M[i * 16 + q * 4 + 1] = bufA[q * 3 + 1]; M[i * 16 + q * 4 + 2] = bufA[q * 3 + 2]; M[i * 16 + q * 4 + 3] = q === 3 ? 1 : 0; } }
    if (c.sk.boneTexture) c.sk.boneTexture.needsUpdate = true;
  }
  const solids = () => { const l = []; for (let x = -8; x <= 9; x += 1.7) l.push([x, 0, x < 5 ? 1.9 : 1.3]); for (const q of W.props) if (q.layer === 'gear' && q.mesh.visible && !/Cable|Chocks|LoaderArm|LoaderTable|HoseReel/.test(q.name)) { const s = q.mesh.geometry.boundingSphere, p = s.center.clone().applyQuaternion(q.mesh.quaternion); l.push([q.mesh.position.x + p.x, q.mesh.position.y + p.y, Math.min(s.radius, 2.4) * .8 + .35]); } return l; };
  const free = (l, a, b2) => l.every(([x, y, r]) => { const dx = b2[0] - a[0], dy = b2[1] - a[1], q = dx * dx + dy * dy || 1, t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / q, 0, 1); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) > r || (Math.hypot(a[0] - x, a[1] - y) < r && Math.hypot(b2[0] - x, b2[1] - y) > Math.hypot(a[0] - x, a[1] - y) + .5); });
  const turn = (c, want, d) => { let e = ((want - c.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; c.yaw += clamp(e, -d, d); c.root.rotation.z = c.yaw; };
  W.greet = c => { if (c.rest === 'Work') return false; c.path = null; c.greet = 3; play(c, 'Salute'); return true; };
  W.stepCrew = (dt, still) => {
    let l = null; for (const c of W.crew) {
      const p = c.root.position;
      if (c.greet > 0) { c.greet -= dt; turn(c, Math.atan2(cam.position.y - p.y, cam.position.x - p.x), dt * 7); if (c.greet <= 0) play(c, c.rest); }
      else if (c.tag === 'walk' && !still) {
        if (c.path) { const dx = c.path[0] - p.x, dy = c.path[1] - p.y, d = Math.hypot(dx, dy); if (d < .2) { c.path = null; c.wait = 3 + Math.random() * 7; play(c, Math.random() < .5 ? 'Look' : Math.random() < .5 ? 'Notes' : 'Idle'); } else { turn(c, Math.atan2(dy, dx), dt * 4); const v = Math.min(1.25, d * 2) * dt; p.x += Math.cos(c.yaw) * v; p.y += Math.sin(c.yaw) * v; for (const o of W.crew) if (o !== c) { const ex = p.x - o.root.position.x, ey = p.y - o.root.position.y, e = Math.hypot(ex, ey); if (e < .8 && e > .01) { p.x += ex / e * dt * .9; p.y += ey / e * dt * .9; } } if ((c.over -= dt) < 0) c.path = null, c.wait = 1, play(c, 'Idle'); } }
        else if ((c.wait -= dt) < 0) { l ||= solids(); for (let i = 0; i < 14; i++) { const q = [-13 + Math.random() * 29, -8.6 + Math.random() * 17.2]; const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d > 3 && d < 16 && free(l, [p.x, p.y], q)) { c.path = q; c.over = d / 1.25 + 3; play(c, 'Walk'); break; } } if (!c.path) c.wait = 1; }
      }
      if (!still || c.greet > 0 || c.mix < 1) poseCrew(c, dt);
    }
  };

  // ---- afterburner: a volume of flame sampled along each line of sight
  const FA = V3(-11, -.85, -.95), FB = V3(.65, .85, .95), fu = { uA: { value: 0 }, uT: U.uT, uLn: { value: 6 }, uI: { value: 0 }, uC: { value: new THREE.Vector4(0, 0, 0, 1) }, uGz: { value: -1e6 } };
  const fireM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fu, vertexShader: 'varying vec3 vP,vO; varying vec4 vRx,vRy,vRz; void main(){ vP=position; vRx=vec4(modelMatrix[0].x,modelMatrix[1].x,modelMatrix[2].x,modelMatrix[3].x); vRy=vec4(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y,modelMatrix[3].y); vRz=vec4(modelMatrix[0].z,modelMatrix[1].z,modelMatrix[2].z,modelMatrix[3].z); vO=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); } float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
varying vec3 vP,vO; varying vec4 vRx,vRy,vRz; uniform float uA,uT,uLn,uI,uGz; uniform vec4 uC; const vec3 b0=vec3(-11.,-.85,-.95), b1=vec3(.65,.85,.95);
vec3 fire(vec3 p){ vec4 p1=vec4(p,1.); vec3 pw=vec3(dot(vRx,p1),dot(vRy,p1),dot(vRz,p1)); if(pw.z<uGz||dot(uC.xyz,pw)+uC.w<0.) return vec3(0.); float x=-p.x,s=x/uLn; if(s>1.) return vec3(0.); float X=max(x,0.),k=smoothstep(.6,4.5,X),tp=1.-.42*pow(clamp(s,0.,1.),1.6),w=mix(.36,.37,k)*tp,h=mix(.19,.29,k)*tp,e=mix(6.,2.,k);
 float tb=(n3(vec3(x*2.6-uT*38.,p.y*5.,p.z*5.+uT*3.))-.5)*(.10+.55*s), r=pow(pow(abs(p.y)/w,e)+pow(abs(p.z)/h,e),1./e)+tb, sh=smoothstep(1.12,.55,r),co=smoothstep(.72,0.,r),rim=smoothstep(1.15,.92,r)*smoothstep(.55,.95,r);
 float dm=1.-abs(fract(X/1.02+.18)*2.-1.),dd=smoothstep(-.05,.60,dm*1.05-r*.85)*exp(-X*.20)*smoothstep(.15,.5,X),fade=pow(1.-clamp(s,0.,1.),1.05); vec3 org=vec3(3.1,1.18,.30),q=mix(vec3(.34,.62,2.3),vec3(1.05,.62,1.75),smoothstep(0.,.30,s)); q=mix(q,org,smoothstep(.12,.55,s+r*.12));
 vec3 o=q*sh*.62+org*rim*.30*smoothstep(.02,.25,s)+vec3(4.6,3.5,2.5)*dd*.95+mix(vec3(1.3,1.6,3.),org,smoothstep(.05,.5,s))*co*.75; return o*fade*uA+vec3(1.5,.42,.10)*co*smoothstep(1.4,0.,X)*uI; }
void main(){ vec3 d=normalize(vP-vO),iv=1./(d+vec3(1e-6)),a=(b0-vO)*iv,b=(b1-vO)*iv,lo=min(a,b),hi=max(a,b); float t0=max(max(max(lo.x,lo.y),lo.z),0.),t1=min(min(hi.x,hi.y),hi.z); if(t1<=t0) discard; float tE=(-uLn-vO.x)*iv.x; if(d.x<0.) t1=min(t1,tE); else t0=max(t0,tE); if(t1<=t0) discard;
 const int N=${small ? 18 : 32}; float dt=(t1-t0)/float(N),j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 c=vec3(0.); for(int i=0;i<N;i++) c+=fire(vO+d*(t0+(float(i)+j)*dt)); c*=min(dt,.35)*1.15; vec3 e=1.-exp(-c*1.1); float al=max(e.r,max(e.g,e.b)); gl_FragColor=vec4(e/max(al,1e-4),al);
 #include <colorspace_fragment>
}` });
  W.fires = [1, -1].map(s => { const g = new THREE.BoxGeometry(11.65, 1.7, 1.9); g.translate(-5.175, 0, 0); const m = new THREE.Mesh(g, fireM); m.position.set(-8.05, s * 1.17, 2.2); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; air.add(m); return m; });
  W.groundZ = fu.uGz; W.aimFires = (v, up) => { // v 0: straight back, 1: straight down, turning about the hinge of the deflector hood
    const t = -v * Math.PI / 2, c = Math.cos(t), s = Math.sin(t), dx = -.23, dz = .58; W.fires.forEach((f, i) => { f.position.set(-7.82 + dx * c + dz * s, (i ? -1 : 1) * 1.17, 1.62 - dx * s + dz * c + up); f.rotation.y = t; }); };
  let inFire = false; const fv = V3();
  W.flame = (rpm, ab, still) => {
    const t = U.uT.value; U.uHot.value = rpm * rpm; U.uBurn.value = ab; fu.uA.value = ab * (still ? 1 : .93 + .07 * Math.sin(t * 61)); fu.uI.value = rpm * (.35 + ab) * .5; fu.uLn.value = (1.6 + 6.2 * ab) * (still ? 1 : .98 + .02 * Math.sin(t * 43)); if (E.place === 'fly') fu.uC.value.set(0, 0, 0, 1); else fu.uC.value.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); fire.intensity = ab * 130 * (still ? 1 : .94 + .06 * Math.sin(t * 57));
    let any = false; for (const m of W.fires) { m.visible = rpm > .02; m.updateWorldMatrix(true, false); fv.copy(cam.position); m.worldToLocal(fv); any ||= fv.x > FA.x - .2 && fv.x < FB.x + .2 && Math.abs(fv.y) < 1.05 && Math.abs(fv.z) < 1.15; }
    if (any !== inFire) { inFire = any; fireM.side = any ? THREE.BackSide : THREE.FrontSide; fireM.depthTest = !any; fireM.needsUpdate = true; }
  };
  // ---- vertical lift: fan, duct, doors and the turning hoods behind the engines
  W.buildLift = (air, skin, pal) => {
    const L = W.lift = { g: new THREE.Group(), doors: [], hoods: [] }, m = uber('airLift', { clippingPlanes: clip }); air.add(L.g);
    m.onBeforeCompile = (f => s => { f(s); s.uniforms.uLift = { value: 0 }; })(m.onBeforeCompile);
    const mk = (pos, nor, idx, name, boost = 1) => { // plain geometry in the same material system as the rest of the aircraft
      const n = pos.length / 3, g = new THREE.BufferGeometry(), p = pal.find(q => q[0] === name) || [name, .4, .4, .4, .8, .4], D = DET[name] || [0, 1, 0], col = new Float32Array(n * 3), aux = new Float32Array(n * 4), det = new Float32Array(n * 3), uv = new Float32Array(n * 2), ao = new Float32Array(n).fill(1);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { col[i * 3 + k] = Math.min(1, p[1 + k] * boost); det[i * 3 + k] = D[k]; } aux[i * 4] = p[4]; aux[i * 4 + 1] = p[5]; aux[i * 4 + 3] = HOT[name] || 0; uv[i * 2] = pos[i * 3] + pos[i * 3 + 2]; uv[i * 2 + 1] = pos[i * 3 + 1] + pos[i * 3 + 2] * .5; }
      const A = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); A('position', pos, 3); A('uv', uv, 2); A('acol', col, 3); A('aux', aux, 4); A('det', det, 3); A('ao', ao, 1); g.setIndex(idx); if (nor) A('normal', nor, 3); else g.computeVertexNormals(); return g; };
    const strip = (rows, name, boost) => { const pos = [], idx = [], w = rows[0].length; for (const q of rows) for (const p of q) pos.push(...p); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } return mk(pos, null, idx, name, boost); };
    const add = (g, to = L.g) => { const q = new THREE.Mesh(g, m); q.castShadow = false; q.receiveShadow = false; to.add(q); return q; };
    // height of the skin around the rim of the opening
    const probe = new THREE.Mesh(skin.g, new THREE.MeshBasicMaterial({ side: 2 })), ray = new THREE.Raycaster(); probe.updateMatrixWorld(); const zAt = (x, y, up) => { ray.set(V3(x, y, up ? 6 : -3), V3(0, 0, up ? -1 : 1)); const h = ray.intersectObject(probe, false)[0]; return h && h.point.z > 2.35 === !!up ? h.point.z : up ? 3.2 : 1.3; };
    const N = 56, rim = (s, i) => { const t = i / N * 2 * Math.PI, c = Math.cos(t), q = Math.sin(t), k = 1 / Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(q), 7), 1 / 7); return [LF.x + c * k * LF.a * s, q * k * LF.b * s]; }, ring = f => Array.from({ length: N + 1 }, (_, i) => f(i % N)), R0 = .455;
    const zt = ring(i => zAt(...rim(1, i), true)), zb = ring(i => zAt(...rim(1, i), false)), T = Math.min(...zt) - .10, B = Math.max(...zb) + .06, circ = (r, z) => ring(i => { const t = i / N * 2 * Math.PI; return [LF.x + Math.cos(t) * r, Math.sin(t) * r, z]; });
    add(strip([ring(i => [...rim(1.012, i), zt[i] - .004]), ring(i => [...rim(1.012, i), T])], 'M_BayWhite')); add(strip([ring(i => [...rim(1.012, i), zb[i] + .004]), ring(i => [...rim(1.012, i), B])], 'M_BayWhite'));
    add(strip([ring(i => [...rim(1.02, i), T]), circ(R0 + .03, T + .012), circ(R0 + .008, T - .012), circ(R0, T - .06), circ(R0, B + .02), circ(R0 + .02, B)], 'M_Alu', .9)); add(strip([ring(i => [...rim(1.02, i), B]), circ(R0 + .02, B)], 'M_Alu', .7));
    const blades = (n, r0, r1, z, h, tw, name, sgn) => { const pos = [], idx = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI; for (let q = 0; q <= 5; q++) { const r = r0 + (r1 - r0) * q / 5, w = (.40 + .28 * q / 5) * 2 * Math.PI * (r0 + r1) / 2 / n / r, a = tw * (1 - .45 * q / 5); for (const s of [-1, 1]) { const u = t + s * w * Math.cos(a) * .9 * sgn; pos.push(Math.cos(u) * r, Math.sin(u) * r, z + s * h * Math.sin(a)); } if (q) { const b = pos.length / 3 - 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } } return mk(pos, null, idx, name); };
    const hub = (r, z0, z1, name) => { const rows = [], M = 28; for (let q = 0; q <= 8; q++) { const e = q / 8 * Math.PI / 2, rr = r * Math.cos(e), z = z1 + (z0 - z1) * Math.sin(e); rows.push(Array.from({ length: M + 1 }, (_, i) => [Math.cos(i / M * 6.28319) * rr, Math.sin(i / M * 6.28319) * rr, z])); } return strip(rows, name); };
    const fan = L.fan = new THREE.Group(); fan.position.set(LF.x, 0, 0); L.g.add(fan); add(blades(22, .125, R0 - .008, T - .17, .05, .75, 'Y_FanTi', 1), fan); add(hub(.13, T - .06, T - .22, 'Y_Titanium'), fan);
    const fan2 = L.fan2 = new THREE.Group(); fan2.position.set(LF.x, 0, 0); L.g.add(fan2); add(blades(20, .125, R0 - .008, T - .40, .05, .75, 'Y_FanTi', -1), fan2);
    const st = new THREE.Group(); st.position.set(LF.x, 0, 0); L.g.add(st); add(blades(9, .11, R0 + .002, B + .16, .10, 1.45, 'Y_Titanium', 1), st); add(hub(.13, B + .04, B + .22, 'Y_Titanium'), st); add(strip([Array.from({ length: 29 }, (_, i) => [Math.cos(i / 28 * 6.28319) * .13, Math.sin(i / 28 * 6.28319) * .13, T - .22]), Array.from({ length: 29 }, (_, i) => [Math.cos(i / 28 * 6.28319) * .13, Math.sin(i / 28 * 6.28319) * .13, B + .22])], 'Y_Titanium'), st);
    // doors: the skin of the aircraft itself, cut to the opening and turned about a hinge
    const src = skin.g, ip = src.index.array, pa = src.attributes.position.array, kinds = skin.kinds; L.paint = [];
    const piece = f => { const out = []; let n = 0; const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(src.attributes)) g.setAttribute(k, v); for (const gr of src.groups) { const s = n; for (let i = gr.start; i < gr.start + gr.count; i += 3) { const v = [ip[i], ip[i + 1], ip[i + 2]], X = v.map(q => pa[q * 3]), Y = v.map(q => pa[q * 3 + 1]), Zc = (pa[v[0] * 3 + 2] + pa[v[1] * 3 + 2] + pa[v[2] * 3 + 2]) / 3; if (Math.max(...X) < LF.x - LF.a || Math.min(...X) > LF.x + LF.a || Math.max(...Y) < -LF.b || Math.min(...Y) > LF.b || !f(Zc)) continue; out.push(...v); n += 3; } g.addGroup(s, n - s, kinds[gr.materialIndex] === 'M_Paint' ? 0 : 1); } g.setIndex(out); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
    const door = (f, h, axis, deg, half) => { const ms = [W.doorPaint('Up', half), W.doorPaint('Low', half)], p = new THREE.Group(), q = new THREE.Mesh(piece(f), ms); L.paint.push(...ms); p.position.set(...h); q.position.set(-h[0], -h[1], -h[2]); p.add(q); L.g.add(p); q.castShadow = true; q.receiveShadow = true; L.doors.push({ p, axis: V3(...axis), a: deg * Math.PI / 180, q }); return p; };
    const zm = 2.35, hz = zAt(LF.x - LF.a, 0, true); door(z => z > zm, [LF.x - LF.a, 0, hz], [0, 1, 0], -64, 2);
    for (const s of [1, -1]) door(z => z <= zm, [LF.x, s * LF.b, zAt(LF.x, s * (LF.b - .02), false)], [1, 0, 0], s * 96, s);
    // three nested hood segments per engine; they slide out from under the upper nozzle flap and turn the exhaust down
    for (const s of [1, -1]) for (let i = 1; i <= 3; i++) { const r = .70 + i * .028, w = .435 - i * .008, a1 = 33 * Math.PI / 180, n = 9, p = new THREE.Group(); p.position.set(-7.82, s * 1.17, 1.62); const at = (q, rr, y) => [-Math.sin(q) * rr, y, Math.cos(q) * rr], A = Array.from({ length: n + 1 }, (_, q) => -a1 * q / n);
      add(strip([A.map(q => at(-q - a1, r, -w)), A.map(q => at(-q - a1, r, w))], i % 2 ? 'M_NozzleA' : 'M_NozzleB'), p); add(strip([A.map(q => at(-q - a1, r + .016, -w)), A.map(q => at(-q - a1, r + .016, w))], i % 2 ? 'M_NozzleA' : 'M_NozzleB'), p); for (const y of [-w, w]) add(strip([A.map(q => at(-q - a1, r + .016, y)), A.map(q => at(-q - a1, .10, y))], 'M_NozzleB'), p); { const e = 0; add(strip([[at(e, r - .004, -w), at(e, r - .004, w)], [at(e, r + .030, -w), at(e, r + .030, w)], [at(-.05, r + .030, -w), at(-.05, r + .030, w)]], 'M_NozzleA', 1.2), p); } p.traverse(q => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); L.g.add(p); L.hoods.push({ p, i }); }
    // cool air below the fan
    const jm = L.jet = new THREE.Mesh(new THREE.CylinderGeometry(.40, .62, 1, 28, 12, true).rotateX(Math.PI / 2).translate(0, 0, -.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, uniforms: { uT: U.uT, uP: { value: 0 }, uK: { value: C3('#fff') } }, vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vE; void main(){ vP=position; vec4 e=modelViewMatrix*vec4(position,1.); vE=e.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*e; }', fragmentShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vE; uniform float uT,uP; uniform vec3 uK; void main(){ float a=atan(vP.y,vP.x), z=-vP.z; float n=sin(a*9.+uT*7.)*.5+sin(a*17.-uT*11.+z*6.)*.3+sin(z*26.+uT*60.+a*3.)*.35; float f=abs(dot(normalize(vN),normalize(vE))); float al=uP*(.10+.09*n)*smoothstep(0.,.08,z)*(1.-z)*smoothstep(.0,.5,f); if(al<.004) discard; gl_FragColor=vec4(uK,al);\n#include <colorspace_fragment>\n}' })); jm.position.set(LF.x, 0, B); jm.renderOrder = 8; jm.frustumCulled = false; L.g.add(jm); L.B = B;
    L.g.visible = false; return L;
  };
  // o: how far the doors are open, v: how far the nozzles are turned, on: power
  W.poseLift = (o, v, spin, on, gap) => { const L = W.lift; if (!L) return; const vis = o > .002; L.g.visible = vis || v > .002; U.uLift.value = vis ? 1 : 0; L.g.children.forEach(c => { c.visible = vis; }); for (const d of L.doors) d.p.quaternion.setFromAxisAngle(d.axis, d.a * Math.min(1, o)); L.fan.rotation.z = spin; L.fan2.rotation.z = -spin * .93; for (const h of L.hoods) { h.p.visible = v > .004; h.p.rotation.y = -v * 94 * Math.PI / 180 * h.i / 3; } const len = Math.min(3.6, Math.max(.05, gap)); L.jet.visible = vis && on > .05; L.jet.scale.set(1, 1, len); L.jet.material.uniforms.uP.value = on; L.jet.material.uniforms.uK.value.copy(su.hor.value).lerp(su.sunC.value, .35); };

  W.plume = () => { const g = new THREE.ConeGeometry(.09, 1.7, 14, 1, true); g.rotateZ(Math.PI / 2); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, .8), transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending, side: 2 })); };
  return W;
}

// The controls of the TADF viewer, running on the flight deck of the ship. Units are metres, seconds and degrees.
function TADFDeck(THREE, api, DATA, bytes) {
  const root = document.createElement('div'); root.className = 'tadf'; root.innerHTML = '<div class="t-info" hidden></div><div class="t-tabs" role="tablist"></div><div class="t-body"></div>';
  const $ = q => root.querySelector(q), el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) n === 'on' ? e.addEventListener('click', v) : n in e && n !== 'list' ? e[n] = v : e.setAttribute(n, v); e.append(...k); return e; };
  const canvas = api.canvas, D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const W = TADFWorld(THREE, canvas, api.gl, DATA.tex, bytes);
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ZH = { skin: '蒙皮', control: '舵面', doors: '艙門與艙板', canopy: '座艙罩', decal: '標誌與標示', lights: '航行燈', structure: '結構', engine: '發動機', enginecase: '發動機外殼與附件', intake: '進氣道', nozzle: '噴嘴', fuel: '燃油', hydraulic: '液壓', actuator: '致動器', mechanical: '機械與艙區', electrical: '電力與資料線', avionics: '航電', ecs: '環控', radar: '雷達與光電', cockpit: '座艙', gear: '起落架', weapons: '武器', ground: '飛行前移除標籤' };
  const EV = { documented: '公開文件', photo: '參考圖', inferred: '依參考圖推定', illustrative: '示意' };
  const SKIN = new Set(['skin', 'control', 'doors', 'canopy', 'decal', 'lights']);
  const st = { gear: true, bay: false, canopy: true, radome: false, panels: false, run: false, burner: false, vtol: false, demo: false, seat: false, cut: 0, xray: 0, boom: 0, place: 'ramp', kit: false, time: 0, lamps: true, beam: false, door: .3, loader: false, spin: false, orbit: false, drone: false, paint: 0, color: '#a7afb5', bright: 0, contrast: 0, sat: 0, hue: 0, gloss: 56, metal: 45, hide: [], tab: 0 };
  const A = { Gear: 0, GearDoor: 1, Bay: 0, Trapeze: 0, Canopy: 1, Radome: 0, EnginePanel: 0, Nozzle: 0, FwdValve: 0, AftValve: 0, RearVabi: 0, Throttle: 0, Stick: 0, LEF: 0, FlapI: 0, FlapO: 0, NI: 0, NO: 0, Door: .3, Loader: 0, cut: 15, skin: 1, boom: 0, rpm: 0, burn: 0, lift: 0, vt: 0, fan: 0, N1: 0, N2: 0, radar: 0, fly: 0 };
  // ---- covers: each leaf has a wanted state (st.cov) and a position (C)
  const COVER = [
    ['canopy', '座艙罩', /^Canopy/, .3, [48, 32, 4.4, [4.5, 0, 2.9]]], ['radome', '雷達罩', /^Radome$/, .32, [40, 10, 6.5, [7.8, 0, 2.1]]],
    ['avio', '機鼻航電艙蓋', /^AvioDoor/, .6, [72, -2, 2.6, [6.7, .6, 1.95]]], ['nose', '前起落架艙門', /^NoseDoor/, .8, [38, -4, 4.2, [4.2, 0, 1.3]]], ['ecs', '環控設備艙蓋', /^EcsDoor/, .6, [42, -24, 2.4, [1.25, 0, 1.45]]],
    ['bay', '彈艙門', /^BayDoor/, .8, [171, -6, 3.6, [-1.7, 0, 1.4]]], ['main', '主起落架艙門', /^MainDoor/, .8, [52, -5, 4.6, [-2.2, 1.5, 1.35]]], ['ref', '空中加油受油口蓋', /^RefuelDoor/, .6, [38, 44, 3, [-.85, 0, 2.95]]],
    ['acc', '附件檢修口蓋', /^AccessDoor/, .5, [70, 44, 3.4, [-1.3, .85, 2.9]]], ['eng', '發動機艙蓋', /^(EnginePanel|PanelStruts)/, .35, [128, 38, 7, [-5.2, .8, 2.3]]], ['apu', '輔助動力單元艙蓋', /^ApuDoor/, .6, [158, -20, 2.8, [-5.6, 0, 1.75]]]];
  const ONE = ['canopy', 'radome'], leaf = c => ONE.includes(c[0]) ? [c[0]] : [c[0] + 'L', c[0] + 'R'], LEAF = COVER.flatMap(leaf), C = {}, GD = ['noseL', 'noseR', 'mainL', 'mainR'], PN = ['engL', 'engR', 'accL', 'accR'], SPEED = {}; st.cov = {};
  for (const c of COVER) for (const k of leaf(c)) { SPEED[k] = c[3]; st.cov[k] = k === 'canopy' || GD.includes(k); C[k] = +st.cov[k]; }
  const both = (o, L) => L.every(k => o[k]), set = (o, L, v) => { for (const k of L) o[k] = v; };
  for (const [n, L] of [['canopy', ['canopy']], ['radome', ['radome']], ['panels', PN]]) { delete st[n]; Object.defineProperty(st, n, { get: () => both(st.cov, L), set: v => set(st.cov, L, v) }); }
  for (const [n, L] of [['Canopy', ['canopy']], ['Radome', ['radome']], ['EnginePanel', PN]]) { delete A[n]; Object.defineProperty(A, n, { get: () => Math.max(...L.map(k => C[k])), set: v => set(C, L, v) }); }
  const shut = () => { for (const k of LEAF) if (!GD.includes(k)) st.cov[k] = false; }, snap = () => { for (const k of LEAF) C[k] = +st.cov[k]; };
  const LIMIT = { noseL: .42, noseR: .42, mainL: .62, mainR: .62 }; // gear down: a leaf stops before it meets the leg
  let told = false;
  function cover(k, v) {
    if (k.startsWith('bay') && !v && st.bay) { st.bay = false; queue = false; st.cov[k === 'bayL' ? 'bayR' : 'bayL'] = true; }
    st.cov[k] = v; if (GD.includes(k) && !v && st.gear && !told) { told = true; say('起落架放下時，艙門會停在不碰到支柱的位置。收起起落架後就能完全關閉。', 8000); }
  }
  function allCovers(v) { if (!v && st.bay) st.bay = queue = false; for (const k of LEAF) cover(k, v); }
  const msl = [-1, -1, -1, -1]; let fired = 0, queue = false, demoT = 0, parts = [], P = {}, sel = null, only = null, ready = false, saved = null, tour = -1, tourT = 0, dirty = true; W.changed = () => { dirty = true; };
  const hiddenParts = new Set();

  const aloft = () => false;
  // ---- controls that switch something
  const say = (t, s) => { if (t) api.say(t); };
  const ACT = {
    gear: ['起落架', 'G', () => st.gear, () => { st.gear = !st.gear; set(st.cov, GD, st.gear); if (!st.gear && st.place !== 'sky') say('收放示範，機身保持原高度，輪擋已移除'); }],
    bay: ['彈艙', 'B', () => st.bay, () => { st.bay = !st.bay; set(st.cov, ['bayL', 'bayR'], st.bay); queue = false; }],
    fire: [() => fired > 3 ? '重新掛載' : '發射飛彈', 'Enter', null, () => { if (fired > 3) { msl.fill(-1); fired = 0; say('四枚飛彈已重新掛載'); } else { st.bay = true; set(st.cov, ['bayL', 'bayR'], true); queue = true; if (!fired && !VT.on) goto('msl'); } }],
    canopy: ['座艙罩', 'V', () => st.canopy, () => cover('canopy', !st.canopy)],
    radome: ['雷達罩', 'O', () => st.radome, () => { st.radome = !st.radome; }],
    panels: ['發動機艙板', 'Z', () => st.panels, () => { st.panels = !st.panels; }],
    demo: ['舵面示範', 'F', () => st.demo, () => { st.demo = !st.demo; demoT = 0; }],
    run: ['發動機運轉', 'R', () => st.run, () => { st.run = !st.run; if (!st.run) st.burner = false; }],
    burner: ['後燃器', 'Y', () => st.burner, () => { st.burner = !st.burner; if (st.burner) { st.run = true; if (A.rpm < .9) say('發動機加速中，轉速足夠後點燃後燃器'); } }],
    seat: ['進入座艙', 'C', () => st.seat, () => seat(!st.seat)],
    vtol: ['垂直起降機構', 'P', () => st.vtol, () => { st.vtol = !st.vtol; if (st.vtol) { st.run = true; if (st.boom) st.boom = 0; say('升力風扇艙門打開，後方噴口轉向下方。到「起降」分頁可以實際垂直起降', 8000); goto('lift'); } }],
    covers: [() => LEAF.some(k => !st.cov[k]) ? '全部打開' : '全部關閉', 'N', null, () => allCovers(LEAF.some(k => !st.cov[k]))],
    beam: ['落地燈', 'J', () => st.beam, () => { st.beam = !st.beam; W.E.beam = st.beam; W.light(); }],
    lamps: ['展廳燈光', 'K', () => api.lamps(), () => api.lamps(true)],
    door: ['艦上機庫門', 'U', () => api.hangar(), () => api.hangar(true)],
    loader: ['掛彈車舉臂', 'I', () => st.loader, () => { st.loader = !st.loader; }],
    spin: ['雷達測試架轉動', 'T', () => st.spin, () => { st.spin = !st.spin; }],
    orbit: ['自動環繞', 'X', () => st.orbit, () => { st.orbit = !st.orbit; }],
    kit: ['地勤人員與裝備', '', () => st.kit, () => kit(!st.kit)],
    tour: ['導覽', 'H', () => tour >= 0, () => startTour(tour < 0)]
  };
  for (const c of COVER) for (const k of leaf(c)) if (k !== 'canopy' && k !== 'radome') ACT['c_' + k] = [() => `${c[1]}（${k.endsWith('L') ? '左' : '右'}）${st.cov[k] ? '關閉' : '打開'}`, '', () => st.cov[k], () => cover(k, !st.cov[k])];
  const KEY = {}; for (const [k, a] of Object.entries(ACT)) if (a[1]) KEY[a[1].toLowerCase()] = k;
  function act(k) { if (!ready) return; if (VT.on && !['gear', 'bay', 'fire', 'beam', 'seat', 'orbit', 'lamps', 'door'].includes(k)) { say('垂直起降展示進行中，請先按「降落並停止」'); return; } if (VT.on && k === 'gear' && VT.phase !== 'air') { say('起飛與降落過程由程式控制起落架'); return; } ACT[k][3](); dirty = true; sync(); }
  const actOf = n => /^Canopy/.test(n) ? 'canopy' : P[n]?.cv && P[n].cv !== 'radome' ? 'c_' + P[n].cv : /^(NoseGear|MainGear|LandingLamps)/.test(n) ? 'gear' : /^WeaponBay/.test(n) ? 'bay' : /^(Missile_|Launcher)/.test(n) ? 'fire' : /^(Radome|RadarArray)/.test(n) ? 'radome' : /^Nozzle/.test(n) ? 'burner' : /^(Eng_|Throttle)/.test(n) ? 'run' : /^(SideStick|LEF|Flap)/.test(n) ? 'demo' : /^(EjectionSeat|PanoramicDisplay)/.test(n) ? 'seat' : { S_DoorL: 'door', S_DoorR: 'door', S_LampBodies: 'lamps', S_LampGlow: 'lamps', E_LoaderArm: 'loader', E_LoaderTable: 'loader', E_Loader: 'loader', E_RadarCradle: 'spin', CradleArray: 'spin' }[n];

  // ---- camera
  const o = { yaw: 28, pitch: 9, dist: 17, f: V3(1.2, 0, 1.6) }, to = { yaw: 28, pitch: 9, dist: 17, f: V3(1.2, 0, 1.6) }, free = { p: V3(), yaw: 0, pitch: 0, roll: 0, v: V3() }, look = { yaw: 0, pitch: -14 }; let moved = true, viewNow = 'all';
  const VIEW = { all: ['全機', 28, 9, 17, [1.2, 0, 1.6]], side: ['側面', 90, 6, 15.5, [0, 0, 1.9]], front: ['正前方', 2, 7, 17, [1, 0, 1.8]], rear: ['機尾噴嘴', 197, 9, 8, [-7.2, 0, 2]], top: ['俯視', 40, 48, 13, [-.5, 0, 1.6]], cockpit: ['座艙外', 48, 32, 4.4, [4.5, 0, 2.9]], engine: ['發動機', 138, 38, 7.2, [-5.4, .6, 2.2]], bay: ['彈艙', 171, -6, 3.6, [-1.7, 0, 1.4]], wheels: ['起落架', 40, 4, 8, [0, .6, 1]], lift: ['升力風扇', 118, 34, 8.6, [-1.2, 0, 2.3]], crew: ['地勤裝備', 35, 13, 9, [3, -7.4, .9]], radar: ['雷達測試區', 28, 12, 7, [-15.6, -7.2, 1]], gate: ['艦艉上空', 152, 24, 34, [2, 0, 3.2]], msl: [null, 52, 3, 16, [3, 0, 1.7]] };
  function goto(k) { const v = VIEW[k]; if (st.seat) seat(false); viewNow = k; to.yaw = o.yaw + ((v[1] - o.yaw) % 360 + 540) % 360 - 180; to.pitch = v[2]; const a = api.aspect(); to.dist = v[3] * (a < 1.25 ? Math.min(1.75, Math.pow(1.25 / a, .8)) : 1); to.f.set(...v[4]); moved = true; dirty = true; sync(); }
  const aim = (k, v) => { if (st.seat) seat(false); viewNow = ''; const m = k.endsWith('R') && !['bay', 'nose', 'ecs', 'apu', 'ref'].includes(k.slice(0, -1)) ? -1 : 1, near = api.aspect() < 1 ? 1.35 : 1; to.yaw = o.yaw + ((v[0] * m - o.yaw) % 360 + 540) % 360 - 180; to.pitch = v[1]; to.dist = v[2] * near; to.f.set(v[3][0], v[3][1] * m, v[3][2]); moved = dirty = true; };
  const dirOf = (y, p) => V3(Math.cos(p * D) * Math.cos(y * D), Math.cos(p * D) * Math.sin(y * D), Math.sin(p * D));
  function place(dt) { // the ship's camera does the work; this only tells it where to go
    if (st.orbit && !st.seat) api.turn(dt * 9 * D);
    if (moved) { moved = false; if (!st.seat) { const d = dirOf(to.yaw, to.pitch); api.cam(to.f.clone().addScaledVector(d, to.dist).add(W.air.position).toArray(), to.f.clone().add(W.air.position).toArray(), 46 * D); } }
    if (st.seat) { const p = V3(4.70, 0, 3.325).applyMatrix4(W.air.matrixWorld); if (!api.seated(p.toArray())) { st.seat = false; sync(); } }
  }
  function seat(on) { st.seat = on; if (on) { st.boom = 0; st.orbit = false; W.air.updateMatrixWorld(true); api.sit(V3(4.70, 0, 3.325).applyMatrix4(W.air.matrixWorld).toArray(), V3(.968, 0, -.25).transformDirection(W.air.matrixWorld).toArray()); say('拖曳可環顧座艙，再按一次「進入座艙」離開'); } else { api.stand(); viewNow = ''; to.yaw = 48; to.pitch = 32; to.dist = 5; to.f.set(4.5, 0, 2.9); moved = true; } dirty = true; }

  // ---- motion: each value moves at its own speed and waits for the one before it
  function step(dt) {
    let live = false; const go = (k, t, v) => { if (A[k] !== t) { A[k] += clamp(t - A[k], -v * dt, v * dt); live = true; } return A[k] === t; };
    const wantUp = st.gear ? 0 : 1, busy = A.Gear !== wantUp, bay = st.bay;
    if (false) { go('GearDoor', st.gear || busy ? 1 : 0, .8); go('Bay', bay || A.Trapeze > .02 ? 1 : 0, .8); }
    else {
      for (const k of LEAF) { let t = +st.cov[k]; if (GD.includes(k)) t = busy ? 1 : !t && st.gear ? LIMIT[k] : t; if (k.startsWith('bay') && (bay || A.Trapeze > .02)) t = 1; if (C[k] !== t) { C[k] += clamp(t - C[k], -SPEED[k] * dt, SPEED[k] * dt); live = true; } }
      A.GearDoor = Math.min(...GD.map(k => C[k])); A.Bay = Math.min(C.bayL, C.bayR);
    }
    if (A.GearDoor > .95) go('Gear', wantUp, .3); go('Trapeze', bay && A.Bay > .95 ? 1 : 0, .7);
    if (queue && A.Trapeze === 1) { queue = false; if (fired < 4) { msl[fired++] = 0; sync(); } }
    for (let i = 0; i < 4; i++) if (msl[i] >= 0 && msl[i] < 4) { msl[i] += dt; live = true; }
    go('rpm', false ? A.fr ?? .5 : +st.run, false ? .45 : .25); go('burn', st.burner && st.run && A.rpm > .93 ? 1 : 0, .9);
    go('Nozzle', clamp(A.rpm * 1.4, 0, 1) * -.55 + A.burn * 1.45, .7); go('FwdValve', clamp(A.rpm * 2.4, 0, 1), 1); go('AftValve', A.rpm > .86 ? 1 : 0, 1); go('RearVabi', clamp((A.rpm - .35) * 1.5, 0, 1), 1); go('Throttle', A.rpm * .7 + A.burn * .3, 1);
    if (true) { const on = st.vtol && A.boom < .02; go('vt', on && A.lift > .9 ? 1 : 0, .4); go('lift', on || A.vt > .04 ? 1 : 0, .5); if (A.lift > 0 && A.rpm > 0) A.fan = (A.fan + dt * 40 * A.rpm * A.lift) % (2 * Math.PI); }
    if (st.demo) demoT = (demoT + dt) % 16; const w = Math.sin(demoT * Math.PI / 2), seg = a => st.demo && demoT >= a && demoT < a + 4 ? w : 0, pi = seg(0), ro = seg(4), ya = seg(8), le = Math.abs(seg(12)); if (st.demo || A.FlapI || A.NO || A.LEF || A.Stick) live = true;
    if (true) { A.FlapI = pi; A.NI = -.8 * ya; A.FlapO = pi * .6; A.NO = ro + ya; A.LEF = le + Math.abs(pi) * .5; A.Stick = pi + ro * .5; }
    if (A.rpm > 0) { A.N1 = (A.N1 - A.rpm * dt * 900) % 360; A.N2 = (A.N2 + A.rpm * dt * 1210) % 360; live = true; }
    go('Loader', +st.loader, .22); go('cut', st.cut === 1 ? 0 : st.cut === 2 ? -1.17 : 7.2, 7); go('skin', 1 - st.xray / 100, 1.2); go('boom', st.boom / 100, .9);
    stepVT(dt); if (st.spin) { A.radar = (A.radar + dt * 22) % 360; live = true; }
    if (false) { A.fly += dt; W.seaX(A.fly * 210); live = true; }
    if (false) live = FL.step(dt);
    return live;
  }
  // ---- vertical take-off and landing over the deck circle, flown by a small sequence
  const VT = W.VT = { on: false, phase: '', t: 0, x: 0, y: 0, z: 0, vz: 0, yaw: 0, bank: 0, nod: 0, alt: 14, rate: 20, loop: false, follow: true, show: true, end: false };
  const NAMES = { prep: '關閉艙蓋，發動機加速，升力風扇與噴口就位', up: '垂直起飛', air: '懸停', turn: '懸停迴轉一圈', slide: '左右橫移', back: '回到圓心上方，放下起落架', down: '垂直降落', stop: '關車，噴口與風扇艙門收回', rest: '停留後再次起飛' };
  function vtol(on, show = true) {
    if (on) { if (VT.on) { VT.end = false; return; } if (api.xbusy()) { say('X-BAT 正在飛行，請等它們降落後再展示 TADF'); return; } if (tour >= 0) startTour(false); if (st.seat && show) seat(false); only = null; hiddenParts.clear(); st.hide = []; systems(); select(null); Object.assign(st, { cut: 0, boom: 0, xray: 0, bay: false, demo: false, burner: false, gear: true, run: true, vtol: true, beam: true }); W.E.beam = true; W.relight(); shut(); set(st.cov, GD, true); queue = false; Object.assign(VT, { on: true, phase: 'prep', t: 0, x: 0, y: 0, z: 0, vz: 0, yaw: 0, end: false, show }); W.kit.visible = W.folk.visible = false; if (show && !st.seat) { goto('gate'); Object.assign(to, { yaw: 38, pitch: 12, dist: 27 }); to.f.set(0, 0, 3); moved = true; } }
    else if (VT.on) VT.end = true;
    dirty = true; sync();
  }
  function stepVT(dt) {
    if (!VT.on) return; const p0 = [VT.x, VT.y, VT.z], next = n => { VT.phase = n; VT.t = 0; sync(); }, ease = (k, t, r) => { VT[k] += (t - VT[k]) * (1 - Math.exp(-dt * r)); }; VT.t += dt; const T = VT.t;
    const climb = (to, vmax, acc) => { const d = to - VT.z, v = clamp(Math.sign(d) * Math.sqrt(2 * acc * .7 * Math.abs(d)), -vmax, vmax); VT.vz += clamp(v - VT.vz, -acc * dt, acc * dt); VT.z += VT.vz * dt; };
    const P = VT.phase, home = () => { ease('x', 0, 1.1); ease('y', 0, 1.1); };
    if (P === 'prep') { if (A.vt === 1 && A.lift === 1 && A.rpm === 1 && C.canopy === 0 && T > 2) next(VT.end ? 'stop' : 'up'); }
    else if (P === 'up') { climb(VT.alt, 2.4, .8); if (VT.z > 5.5 && st.gear) { st.gear = false; set(st.cov, GD, false); sync(); } if (Math.abs(VT.alt - VT.z) < .12 && Math.abs(VT.vz) < .15) next('air'); if (VT.end) next('back'); }
    else if (P === 'air') { climb(VT.alt, 1.6, .8); home(); if (VT.end) next('back'); else if (VT.show && T > 3) next('turn'); }
    else if (P === 'turn') { climb(VT.alt, 1.6, .8); const w = VT.rate * Math.min(1, T / 2, Math.max(.05, (360 - VT.yaw) / 25)); VT.yaw += w * dt; ease('bank', w * .12, 2); if (VT.yaw >= 359.9) { VT.yaw = 0; next(VT.end ? 'back' : 'slide'); } }
    else if (P === 'slide') { climb(VT.alt, 1.6, .8); const s = Math.min(1, T / 16), y = 5.5 * Math.sin(s * 2 * Math.PI) * Math.sin(s * Math.PI), v = (y - VT.y) / Math.max(dt, .001); VT.y = y; ease('bank', clamp(-v * 2.2, -7, 7), 2.5); if (s >= 1 || VT.end && Math.abs(VT.y) < .1) next('back'); }
    else if (P === 'back') { climb(VT.alt, 1.6, .8); home(); if (VT.yaw) { VT.yaw += (VT.yaw > 180 ? 1 : -1) * Math.min(24 * dt, VT.yaw > 180 ? 360 - VT.yaw : VT.yaw); if (VT.yaw >= 359.99) VT.yaw = 0; } if (!st.gear) { st.gear = true; set(st.cov, GD, true); sync(); } if (A.Gear === 0 && !VT.yaw && T > 2 && Math.hypot(VT.x, VT.y) < .06) next('down'); }
    else if (P === 'down') { climb(0, VT.z < 2.2 ? .55 : 1.9, .8); home(); if (VT.z < .015) { VT.z = VT.x = VT.y = VT.vz = 0; next('stop'); api.thud(); } }
    else if (P === 'stop') { if (T > 1.2 && st.vtol) { st.vtol = false; st.run = false; sync(); } if (A.lift === 0 && A.rpm === 0) { if (VT.loop && !VT.end) next('rest'); else { VT.on = false; VT.phase = ''; st.beam = W.E.beam = false; W.relight(); st.canopy = true; W.kit.visible = W.folk.visible = st.kit; say('垂直起降展示完成，TADF 已停回圓心'); sync(); } } }
    else if (P === 'rest' && (T > 5 || VT.end)) { if (VT.end) { VT.on = false; VT.phase = ''; st.canopy = true; sync(); } else { st.run = st.vtol = true; next('prep'); } }
    if (P !== 'turn' && P !== 'slide') ease('bank', 0, 2); ease('nod', clamp(VT.vz * .5, -1.2, 1.2), 1.5);
    const h = VT.z, f = clamp(A.rpm * 1.2 - .2, 0, 1) * A.vt; api.wash(h, f, dt, [VT.x, VT.y, VT.yaw * D]);
    if (VT.follow && !st.seat) api.shift([VT.x - p0[0], VT.y - p0[1], VT.z - p0[2]]);
    A.fly += dt; dirty = true;
  }
  const LIFT = { skin: 3.9, control: 3.9, decal: 3.9, lights: 3.9, canopy: 4.5, structure: 2.9, fuel: 2.3, hydraulic: 1.7, actuator: 1.7, electrical: 1.9, avionics: 1.2, ecs: 1.2, cockpit: 1.3, radar: .3, engine: .9, enginecase: .9, nozzle: .9, intake: .9, mechanical: .4, doors: 0, gear: 0, weapons: 0, ground: 0 };
  const q1 = new THREE.Quaternion(), ax = V3();
  const SHOWN = new Set(['skin', 'control', 'doors', 'canopy', 'decal', 'lights', 'nozzle', 'gear', 'cockpit', 'weapons', 'intake']);
  function pose() {
    const far = W.cam.position.distanceTo(W.air.position) > 45 && !st.cut && !st.xray && !st.boom && !st.hide.length && !only && A.skin === 1 && !A.EnginePanel;
    W.air.position.x = W.air.position.y = 0; const roll = false && !calm.matches && !st.cut ? Math.sin(A.fly * .33) : 0; W.air.rotation.set(roll * .11, Math.sin(A.fly * .5) * .012 * +(false), 0); W.air.position.z = false && !calm.matches ? Math.sin(A.fly * .6) * .12 : 0; if (VT.on) { const h = clamp(VT.z / 3, 0, 1), t = A.fly, s = calm.matches ? 0 : h; W.air.position.set(VT.x + Math.sin(t * .7) * .06 * s, VT.y + Math.sin(t * .53 + 1) * .08 * s, VT.z + Math.sin(t * .9) * .07 * s); W.air.rotation.set((VT.bank + Math.sin(t * .8) * .5 * s) * D, -(VT.nod + Math.sin(t * .6) * .35 * s) * D, VT.yaw * D, 'ZYX'); }
    for (const p of parts) {
      const m = p.mesh, k = p.motion, b = A.boom * p.lift; let z = p.pivot[2] + b, x = p.pivot[0], y = p.pivot[1] + A.boom * p.spread;
      if (k) {
        const g = k.group;
        if (k.kind === 'rot' || k.kind === 'spin') { let a; if (k.kind === 'spin') a = A[g]; else { let v = p.cv && true ? C[p.cv] : A[g] ?? 0; if (g === 'FlapI') v += A.NI * k.side; if (g === 'FlapO') v += A.NO * k.side; a = v * k.deg; if (A.vt && p.name.startsWith('NozzleFlapD')) a -= 88 * A.vt; } m.quaternion.setFromAxisAngle(ax.set(...k.axis), a * D); }
        else if (k.kind === 'move') { let v = A[g], mx = 0; if (g.startsWith('Msl')) { const t = msl[+g[3] - 1], r = Math.max(0, t - .45), f = Math.max(0, t); v = 0; mx = 52 * r * r; z -= A.Trapeze * .16 + Math.min(2.1 * f * f, .42); p.gone = t >= 3.6; const pl = W.plumes[+g[3] - 1]; pl.visible = t > .45 && t < 3.6 && !p.off; pl.position.set(x + mx + p.tail - .85, y, z + p.cz); pl.scale.setScalar(.85 + Math.random() * .3); } x += k.axis[0] * v + mx; y += k.axis[1] * v; z += k.axis[2] * v; }
      }
      m.position.set(x, y, z); m.visible = !p.off && !p.gone && !(far && !SHOWN.has(p.system)) && !(p.system === 'ground' && aloft()) && !(p.name === 'HUDGlass' && false) && !(p.name === 'CanopyGlass' && false && FL.inside) && (!only || only === p) && !(k?.kind === 'show' && !(C[p.cv] > .96));
    }
    W.U.uOpen.value = Math.max(.72 * (1 - A.skin), .72 * A.boom, st.cut ? .72 : 0, .35 * Math.max(C.bayL, C.bayR, A.Bay), .35 * A.EnginePanel, .3 * A.Radome); W.plane.constant = VT.on ? 99 : A.cut; const s = A.skin, fade = s < .999; for (const m of skinMats) { if (m.transparent !== (m.userData.t || fade)) { m.transparent = m.userData.t || fade; m.needsUpdate = true; } m.depthWrite = !m.userData.t && s > .6; m.opacity = (m.userData.o ?? 1) * (fade ? .04 + .96 * s * s : 1); }
    { const jet = false, pw = jet ? FL.power : clamp(A.rpm * 1.2 - .2, 0, 1), gz = jet ? FL.ground : false ? -1e6 : .01; W.air.updateMatrixWorld(); W.U.uAirInv.value.copy(W.air.matrixWorld).invert(); W.groundZ.value = A.vt > .02 ? gz : -1e6; W.aimFires(A.vt, A.boom * LIFT.nozzle); W.flame(A.rpm, Math.max(A.burn, .46 * A.vt * pw), calm.matches);
      W.poseLift(st.cut || only || A.boom > .02 || st.hide.includes('skin') ? 0 : A.lift, A.vt, jet ? FL.spin : A.fan, A.lift * pw, W.air.position.z + W.lift.B - gz); }
    if (W.env) { const e = W.env, L = W.loader, a = (A.Loader * (L.lo - L.hi) - L.lo) * D, pv = e.E_LoaderArm; pv.mesh.rotation.set(0, -a, pv.at[3] * D, 'ZYX'); const len = L.length, c = Math.cos(a) * len; e.E_LoaderTable.mesh.position.set(pv.at[0] + Math.cos(pv.at[3] * D) * c, pv.at[1] + Math.sin(pv.at[3] * D) * c, pv.at[2] + Math.sin(a) * len); e.E_Chocks.mesh.visible = st.gear && A.Gear < .02; if (W.cradle) W.cradle.rotation.z = A.radar * D; }
  }
  const systems = () => { for (const p of parts) p.off = st.hide.includes(p.system) || hiddenParts.has(p.name); dirty = true; };

  // ---- paint
  const PAINT = [['原廠雙灰'], ['隱形黑', '#1d2024'], ['淺灰', '#a7afb5'], ['沙漠', '#b4935f', '#cbbd9d'], ['海軍藍', '#21456f', '#8fa0ae'], ['叢林綠', '#47562f', '#8b9385'], ['極地白', '#e2e7ea'], ['金屬銀', '#b9bfc5'], ['火紅', '#a81810'], ['自選顏色']];
  function paint() { const p = PAINT[st.paint], U = W.U, up = st.paint === 9 ? st.color : p[1]; U.uAmt.value = up ? 1 : 0; U.uSplit.value = up && p[2] ? 1 : 0; if (up) U.uTint.value.set(up); if (p[2]) U.uLow.value.set(p[2]); U.uBright.value = st.bright / 100; U.uContrast.value = st.contrast / 100; U.uSat.value = st.sat / 100; U.uHue.value = st.hue / 180; U.uGloss.value = st.gloss / 100; U.uMetal.value = st.metal / 100; dirty = true; }
  // ---- guided tour
  const TOUR = [['all', '全長 18.92 公尺，無尾翼的菱形主翼構型，雙發動機並列於機背後段。', () => { st.canopy = true; }], ['cockpit', '座艙罩以後方鉸鏈掀起。座艙內有全景顯示器、右側桿與左油門。', () => { st.canopy = true; }], ['front', '機鼻雷達罩向側面掀開，內部是六角陣元的 AESA 雷達。', () => { st.radome = true; }], ['bay', '腹部彈艙打開後，掛架先下降再投放飛彈。', () => { st.radome = false; st.bay = true; }], ['engine', '掀開發動機艙板，可以看到變循環發動機與隔熱毯。', () => { st.bay = false; st.panels = true; }], ['lift', '垂直起降時，座艙後方的升力風扇艙門會打開，後方噴口同時轉向下方。', () => { st.panels = false; st.vtol = st.run = true; }], ['rear', '矩形噴嘴的上下兩片會隨推力改變開度，點燃後燃器時可見菱形震波。', () => { st.vtol = false; st.run = st.burner = true; }], ['all', '到「起降」分頁，可以看 TADF 從玉山艦飛行甲板自動垂直起降。', () => { st.run = st.burner = false; }]];
  function startTour(on) { if (on) { if (st.seat) seat(false); tour = -1; tourT = 0; next(); } else { tour = -1; } }
  function next() { tour++; if (tour >= TOUR.length) { tour = -1; st.loader = st.vtol = false; goto('all'); say('導覽結束'); return; } const t = TOUR[tour]; t[2](); goto(t[0]); say(t[1], 9000); tourT = 9; sync(); }

  // ---- picking
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  function pick(x, y) {
    if (!W.air.visible) return null; const r = canvas.getBoundingClientRect(); nd.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(nd, W.cam); const L = [], ghost = A.skin < .75;
    for (const p of parts) if (p.mesh.visible && !(ghost && p.skin) && p.system !== 'decal') L.push(p.mesh);
    if (W.kit.visible && !only) { for (const c of W.crew) L.push(c.hit); W.kit.children.forEach(m => m.visible && L.push(m)); for (const q of W.props) void q; }
    for (const h of ray.intersectObjects(L, false)) { const u = h.object.userData; if (u.p && h.point.y > W.plane.constant + .001 && !u.p.name.startsWith('HUDGlass')) continue; if (u.p?.name === 'HUDGlass') continue; return { ...u, point: h.point, far: h.distance }; } return null;
  }
  const hl = new THREE.MeshBasicMaterial({ color: '#7fd6a6', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: 2, clippingPlanes: W.clip }); let halo = null;
  function mark(m) { halo?.removeFromParent(); halo = null; if (m && m.geometry) { halo = new THREE.Mesh(m.geometry, hl); halo.raycast = () => {}; halo.renderOrder = 5; m.add(halo); } dirty = true; }
  let seen = null; // see-through setting from before a search
  function select(h) { if (!h && seen !== null) { st.xray = seen; seen = null; setTimeout(sync); } sel = h; mark(h && (h.p?.mesh || h.q?.mesh)); info(); if (h && !api.open()) say(h.p?.label || h.q?.label || h.c?.label || h.label); }
  function zoomTo(m) { const b = new THREE.Box3().setFromObject(m), c = b.getCenter(V3()), r = b.getSize(V3()).length() / 2; if (st.seat) seat(false); viewNow = ''; c.sub(W.air.position); to.f.copy(c); to.dist = clamp(r * 2.6, 1.1, 24); if (to.pitch < 0 && c.z < 1.2) to.pitch = 10; moved = dirty = true; sync(); }
  function info() {
    const b = $('.t-info'); b.hidden = !sel; b.replaceChildren(); if (!sel) return; const { p, q, c } = sel, d = p || q || c || sel, k = p ? actOf(p.name) : q ? actOf(q.name) : sel.act;
    const B = (t, f) => el('button', { on: f }, t), btn = el('div', { className: 'btns' });
    b.append(el('button', { className: 'x', on: () => select(null) }, '關閉'), el('h2', {}, d.label)); if (p) b.append(el('p', { className: 'note' }, `${ZH[p.system]}，依據：${EV[p.evidence] || p.evidence}`)); if (d.note) b.append(el('p', {}, d.note));
    if (k) btn.append(B(typeof ACT[k][0] === 'function' ? ACT[k][0]() : ACT[k][0], () => { act(k); info(); }));
    if (p) btn.append(B('拉近', () => zoomTo(p.mesh)), B(only === p ? '顯示全部' : '只看這件', () => { only = only === p ? null : p; if (only) zoomTo(p.mesh); dirty = true; info(); }), B('隱藏', () => { hiddenParts.add(p.name); systems(); select(null); sync(); }));
    if (q?.grab) { btn.append(B('旋轉 45 度', () => { q.at[3] += 45; q.mesh.rotation.z = q.at[3] * D; W.shadows(); dirty = true; }), B('放回原位', () => { q.at = [...q.home]; q.mesh.position.set(q.at[0], q.at[1], q.at[2]); q.mesh.rotation.z = q.at[3] * D; W.shadows(); dirty = true; }));  }
    if (c) btn.append(B('敬禮', () => { if (!W.greet(c)) say('正在作業中，無法敬禮'); }), B('拉近', () => { c.path = null; c.wait = 8; to.f.copy(c.root.position); to.f.z = 1.15; to.dist = 3.4; to.yaw = c.yaw / D; to.pitch = 4; moved = true; })); b.append(btn);
  }
  const click = h => { if (!h) { select(null); return; } if (h.c) { select(h); if (!W.greet(h.c)) say(`${h.c.label}正在作業中`); return; } const n = h.p?.name || h.q?.name || h.name, k = n && actOf(n); select(h.p || h.q || h.name ? h : null); if (k) act(k); info(); };

  // ---- what the ship's own pointer code asks for
  const hint = h => { const d = h.p || h.q || h.c || h; if (!d.label) return ''; const n = h.p?.name || h.q?.name || h.name, k = n && actOf(n), a = k && ACT[k][0]; return d.label + (h.c ? '：點選敬禮' : k ? `：點選${typeof a === 'function' ? a() : a}` : ''); };
  // ---- panel
  const btns = [], ranges = [], tabs = ['操作', '起降', '艙蓋', '塗裝', '系統', '場景'], secs = [];
  const B = k => { const a = ACT[k], s = el('span'), b = el('button', { on: () => act(k) }, s, ''); btns.push(() => { s.textContent = typeof a[0] === 'function' ? a[0]() : a[0]; if (a[2]) b.setAttribute('aria-pressed', !!a[2]()); }); return b; };
  const grid = (...k) => el('div', { className: 'grid' }, ...k.map(B)), H = t => el('h2', {}, t);
  const seg = (opts, get, set) => el('div', { className: 'seg' }, ...opts.map(([t, v]) => { const b = el('button', { on: () => { set(v); dirty = true; sync(); } }, t); btns.push(() => b.setAttribute('aria-pressed', get() === v)); return b; }));
  const range = (t, k, lo, hi, f, u = '') => { const out = el('output'), i = el('input', { type: 'range', min: lo, max: hi, step: 1, 'aria-label': t }); i.addEventListener('input', () => { st[k] = +i.value; out.textContent = i.value + u; f?.(); dirty = true; }); ranges.push(() => { i.value = st[k]; out.textContent = Math.round(st[k]) + u; }); return el('label', { className: 'row' }, el('span', {}, t), i, out); };
  function panel() {
    secs[0] = el('section', {}, H('機體動作'), grid('gear', 'bay', 'fire', 'canopy', 'demo', 'run', 'burner', 'vtol', 'seat', 'beam', 'covers'), H('觀察內部'), seg([['完整', 0], ['中央剖面', 1], ['發動機剖面', 2]], () => st.cut, v => { st.cut = v; if (v && !st.seat) goto(v === 2 ? 'engine' : 'side'); if (v === 2) { to.yaw = o.yaw + ((92 - o.yaw) % 360 + 540) % 360 - 180; to.pitch = 8; } }), range('蒙皮透視', 'xray', 0, 100, null, '%'), range('分解', 'boom', 0, 100, () => { if (st.boom > 5 && !['all', 'side'].includes(viewNow)) goto('all'); }, '%'), H('觀看方式'), el('div', { className: 'grid t-views' }), grid('orbit', 'tour'), el('p', { className: 'note' }, '也可以直接點選機身上的艙門、噴嘴、起落架或座艙罩。'));
    const cb = (c, k, t) => { const b = el('button', { 'aria-label': `${c[1]}${t}`, on: () => { const v = !st.cov[k]; cover(k, v); if (v) aim(k, c[4]); dirty = true; sync(); } }); btns.push(() => { b.textContent = `${t}${st.cov[k] ? '已打開' : '已關閉'}`; b.setAttribute('aria-pressed', st.cov[k]); }); return b; };
    const cv = el('section', {}, H('全部艙蓋與艙門'), el('div', { className: 'grid' }, el('button', { on: () => { allCovers(true); goto('all'); dirty = true; sync(); } }, '全部打開'), el('button', { on: () => { allCovers(false); dirty = true; sync(); } }, '全部關閉')), H('個別開關'), ...COVER.map(c => { const L = leaf(c); return el('div', { className: 'cov' }, el('span', {}, c[1]), el('div', {}, ...L.map(k => cb(c, k, L.length > 1 ? k.endsWith('L') ? '左' : '右' : '')))); }), el('p', { className: 'note' }, '左右以飛行員的方向為準。打開時鏡頭會移到該處，也可以直接點選機身上的艙蓋。'));
    const sw = el('div', { className: 'sw' }, ...PAINT.map(([n, a, b], i) => { const c = el('i'); const bt = el('button', { on: () => { st.paint = i; paint(); sync(); } }, c, n); btns.push(() => { bt.setAttribute('aria-pressed', st.paint === i); c.style.background = i === 0 ? 'linear-gradient(#6b7278 55%,#43494e 55%)' : i === 9 ? st.color : b ? `linear-gradient(${a} 55%,${b} 55%)` : a; }); return bt; })), col = el('input', { type: 'color', value: st.color, 'aria-label': '自選顏色' }); col.addEventListener('input', () => { st.color = col.value; st.paint = 9; paint(); sync(); }); ranges.push(() => { col.value = st.color; });
    secs[2] = cv;
    { const go = el('button', { className: 'go', on: () => { vtol(!VT.on || VT.end); } }), one = el('button', { on: () => { if (VT.on) { VT.show = false; if (VT.phase === 'turn' || VT.phase === 'slide') VT.phase = VT.yaw ? 'turn' : 'air'; say('保持懸停'); } else { vtol(true, false); goto('all'); say('起飛後保持懸停，按「降落並停止」即可降落'); } } }), now = el('p', { className: 't-now' });
      btns.push(() => { go.textContent = !VT.on ? '自動展示垂直起降' : VT.end ? '正在降落，按一下取消' : '降落並停止'; go.setAttribute('aria-pressed', VT.on); one.textContent = VT.on ? '停在空中懸停' : '只起飛並懸停'; });
      root.tick = () => { now.textContent = VT.on ? `${NAMES[VT.phase]}，離甲板 ${VT.z.toFixed(1)} 公尺` : '停放在飛行甲板圓心，機頭朝艦艏'; };
      const vr = (t, k, lo, hi, u) => { const out = el('output'), i = el('input', { type: 'range', min: lo, max: hi, step: 1, 'aria-label': t }); i.addEventListener('input', () => { VT[k] = +i.value; out.textContent = i.value + u; }); ranges.push(() => { i.value = VT[k]; out.textContent = VT[k] + u; }); return el('label', { className: 'row' }, el('span', {}, t), i, out); };
      const ck = (t, k) => { const c = el('input', { type: 'checkbox' }); c.addEventListener('change', () => { VT[k] = c.checked; }); btns.push(() => { c.checked = VT[k]; }); return el('label', { className: 'sys' }, c, el('span', {}, t)); };
      secs[1] = el('section', {}, H('垂直起降'), now, go, el('div', { style: 'height:8px' }), el('div', { className: 'grid' }, one, B('vtol')), H('設定'), vr('懸停高度', 'alt', 13, 28, ' m'), vr('迴轉速度', 'rate', 8, 40, '°/s'), ck('降落後自動重複展示', 'loop'), ck('鏡頭跟著飛機移動', 'follow'), el('p', { className: 'note' }, '展示流程：關艙蓋、發動機加速、打開升力風扇、噴口轉向下方、起飛、收起落架、懸停迴轉、左右橫移、放起落架、降回圓心。進入座艙也能一起起飛。')); }
    secs[3] = el('section', {}, H('塗裝顏色'), sw, el('label', { className: 'row', style: 'grid-template-columns:84px 1fr;margin-top:8px' }, el('span', {}, '自選顏色'), col), H('微調'), range('亮度', 'bright', -100, 100, paint), range('對比', 'contrast', -100, 100, paint), range('飽和度', 'sat', -100, 100, paint), range('色相', 'hue', -180, 180, paint, '°'), range('光澤', 'gloss', 0, 100, paint), range('金屬感', 'metal', 0, 100, paint), el('button', { style: 'width:100%;margin-top:8px', on: () => { Object.assign(st, { paint: 0, bright: 0, contrast: 0, sat: 0, hue: 0, gloss: 56, metal: 45 }); paint(); sync(); } }, '還原原廠塗裝'));
    const list = el('div'), hits = el('div', { className: 't-hits' }), find = el('input', { type: 'search', placeholder: '搜尋零件，例如 油箱', 'aria-label': '搜尋零件' }); find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); hits.replaceChildren(); if (!q) return; const L = parts.filter(p => p.system !== 'decal' && (p.label + p.name + ZH[p.system]).toLowerCase().includes(q)); for (const p of L.slice(0, 12)) hits.append(el('button', { on: () => { st.hide = st.hide.filter(s => s !== p.system); hiddenParts.delete(p.name); systems(); if (!SKIN.has(p.system) && !['gear', 'cockpit', 'nozzle', 'ground'].includes(p.system) && st.xray < 60) { seen = seen ?? st.xray; st.xray = 90; } pose(); select({ p }); zoomTo(p.mesh); sync(); } }, p.label)); if (!L.length) hits.append(el('p', { className: 'note' }, '沒有符合的零件，換個名稱試試。')); });
    for (const s of Object.keys(ZH)) { const n = parts.filter(p => p.system === s).length; if (!n) continue; const c = el('input', { type: 'checkbox' }); c.addEventListener('change', () => { st.hide = c.checked ? st.hide.filter(x => x !== s) : [...st.hide, s]; systems(); sync(); }); btns.push(() => { c.checked = !st.hide.includes(s); }); list.append(el('label', { className: 'sys' }, c, el('span', {}, ZH[s]), el('small', {}, `${n} 件`))); }
    const SHELL = [...SKIN], set = h => { st.hide = h; hiddenParts.clear(); only = null; systems(); sync(); info(); };
    secs[4] = el('section', {}, find, hits, H('顯示的系統'), el('div', { className: 'seg', style: 'margin-bottom:6px' }, el('button', { on: () => set([]) }, '全部顯示'), el('button', { on: () => set(SHELL) }, '拿掉外殼'), el('button', { on: () => { set(Object.keys(ZH).filter(s => !['engine', 'enginecase', 'nozzle', 'intake'].includes(s))); goto('engine'); } }, '只看發動機')), list);
    secs[5] = el('section', {}, H('地點'), seg([['船塢庫房', 0], ['海上', 1]], () => api.scene(), v => api.scene(v)), H('海上時間'), seg([['白天', 0], ['黃昏', 1], ['夜間', 2]], () => api.time(), v => api.time(v)), H('艦上設備'), grid('lamps', 'door', 'beam', 'kit'), H('地勤裝備'), grid('loader', 'spin'), H('人員'), el('button', { style: 'width:100%', on: async () => { if (!st.kit) await kit(true); let n = 0; for (const c of W.crew) n += +W.greet(c); goto('all'); say(`${n} 位人員向您敬禮`); } }, '全體敬禮'), el('p', { className: 'note' }, '人員與裝備第一次顯示時才下載。垂直起降時會自動淨空甲板。點選人員，他們會轉身敬禮。'), H('關於這個模型'), el('p', { className: 'note' }, '外形依您提供的參考圖製作，全長比照 F-22 的 18.92 公尺。內部系統與數值為展示用示意，並非工程設計。'));
    $('.t-tabs').append(...tabs.map((t, i) => { const b = el('button', { role: 'tab', on: () => { st.tab = i; sync(); $('.t-body').scrollTop = 0; } }, t); btns.push(() => b.setAttribute('aria-selected', st.tab === i)); return b; })); $('.t-body').append(...secs);
    $('.t-views').append(...Object.entries(VIEW).filter(([, v]) => v[0]).map(([k, v]) => { const b = el('button', { on: () => { goto(k); if (k === 'bay' && !st.bay) act('bay'); } }, v[0]); vb.push([k, b]); return b; }));
  }
  const vb = []; const views = () => { for (const [k, b] of vb) { b.setAttribute('aria-pressed', k === viewNow); b.hidden = !st.kit && ['radar', 'crew'].includes(k); } };
  function sync() { if (!ready) return; btns.forEach(f => f()); ranges.forEach(f => f()); secs.forEach((s, i) => { s.hidden = i !== st.tab; }); views(); }
  W.onLight = api.light;
  function tick(dt) { // once per frame of the ship
    if (!ready) return; W.U.uT.value += dt; const people = W.folk.visible, live = step(dt); W.stepLight(dt, true); if (people) W.stepCrew(dt, calm.matches); if (tour >= 0 && (tourT -= dt) < 0) next();
    if (live || dirty || A.boom || shadeT > 0 || people) { pose(); shadowT += dt; if (shadowT > .045) { shadowT = 0; W.shadows(); } } shadeT = live || dirty ? .3 : shadeT - dt; dirty = false; place(dt);
  }
  let shadowT = 0, shadeT = 1;
  let kitting = null; async function kit(on) { st.kit = on; if (on) api.clear(); if (on && !W.env) { say('正在載入地勤人員與裝備'); kitting ||= api.crew().then(async J => { Object.assign(DATA.tex, J.tex); J.env.lamps ||= []; W.buildEnv(J.env); for (const q of W.props) q.home = [...q.at]; const at = W.radar, ra = P.RadarArray, cr = W.cradle = new THREE.Group(), c = ra.g.boundingBox.getCenter(V3()), a = new THREE.Mesh(ra.g, ra.mesh.material); a.position.copy(c).negate(); a.castShadow = a.receiveShadow = true; a.userData = { name: 'CradleArray', label: 'AESA 雷達天線（測試架展示）', note: '六角形陣元排列，與機鼻內為同一模型。', act: 'spin' }; cr.add(a); const h = new THREE.Group(); h.position.set(at[0], at[1], 1.35); h.rotation.z = (at[2] ?? 48) * D; h.add(cr); W.kit.add(h); W.buildCrew(J.crew, CAST.map(c => { c[5] *= D; return c; })); }).catch(e => { console.error(e); st.kit = false; kitting = null; say('地勤人員與裝備載入失敗，請再試一次'); }); await kitting; } W.kit.visible = W.folk.visible = st.kit && !VT.on; if (st.kit && !VT.on) goto('all'); dirty = true; sync(); }

  // ---- load
  const nap = () => new Promise(r => setTimeout(r));
  const skinMats = new Set(); const CAST = [['CrewA', '機工長', 9.8, -5.2, 'walk', 150, '深藍連身工作服、黃色反光背心、黑色安全帽、耳罩與護目鏡。'], ['CrewB', '檢查員', 2.4, 6.4, 'notes', -110, '橄欖綠連身工作服、黃色反光背心、耳罩，手持檢查表。'], ['CrewC', '機工（檢修鼻輪）', 4.3, -.78, 'worker', 150, '深藍連身工作服、反光腰帶與肩帶、灰色安全帽，手持扳手。'], ['CrewE', '機工（檢修主輪）', -3, 2.72, 'worker', -80, '橄欖綠連身工作服、反光腰帶與肩帶、黑色安全帽、手電筒。'], ['CrewD', '電源車操作員', -11.9, 6.5, 'stay', 150, '迷彩工作服、橘色安全帽、手電筒。'], ['CrewF', '掛彈手', 2.4, -6.9, 'stay', 80, '深藍連身工作服、黃色反光背心、橘色安全帽。'], ['CrewE', '掛彈手', 4.4, -4, 'stay', -170, '橄欖綠連身工作服、反光腰帶與肩帶、黑色安全帽。'], ['CrewB', '雷達測試員', -14, -8, 'notes', -130, '橄欖綠連身工作服，記錄雷達測試結果。'], ['CrewF', '地勤', -9, -6.4, 'walk', 0, '深藍連身工作服、黃色反光背心、橘色安全帽。'], ['CrewA', '地勤', -11, 9, 'walk', 0, '深藍連身工作服、黃色反光背心、黑色安全帽。'], ['CrewD', '警戒人員', 16.5, 7, 'walk', 0, '迷彩工作服、橘色安全帽。']];
  async function build(J) {
    const g = {}, own = {}, kindOf = (k, s, sys) => { const key = k + (s ? 'S' : ''); if (own[key]) return own[key]; let m; if (k === 'U') m = W.uber(s ? 'airS' : 'air', { clippingPlanes: W.clip }); else { m = W.own(k); if (s && !['M_Paint', 'M_PaintLow', 'M_Glass', 'M_GlassEO', 'M_Decal'].includes(k)) { m = m.clone(); } } if (s && m.opacity !== undefined && !skinMats.has(m)) { m.userData.t = m.transparent; m.userData.o = m.opacity; skinMats.add(m); } return own[key] = m; };
    let i = 0; for (const p of J.parts) {
      if (p.share) { const q = g[p.share]; p.g = q.g; p.kinds = q.kinds; } else { p.g = W.geometry(p.geo, J.pal); p.kinds = p.geo.groups.map(x => x[0]); delete p.geo; g[p.name] = p; }
      const s = p.skin = SKIN.has(p.system) || p.name.startsWith('Radome'), m = p.mesh = new THREE.Mesh(p.g, p.kinds.map(k => kindOf(k, s, p.system))); m.position.set(...p.pivot); m.castShadow = p.system !== 'decal' && !/Glass/.test(p.name); m.receiveShadow = true; m.userData = { p }; if (p.name === 'CanopyGlass') m.renderOrder = 4; if (p.system === 'decal') m.renderOrder = 1; if (p.name === 'HUDGlass') m.renderOrder = 3; W.air.add(m);
      const c = p.g.boundingSphere.center; p.lift = LIFT[p.system] ?? 0; p.spread = (c.y + p.pivot[1]) * (SKIN.has(p.system) ? .1 : .35) * (p.system === 'gear' || p.system === 'weapons' ? 0 : 1); if (p.name.startsWith('Missile_')) { p.tail = p.g.boundingBox.min.x; p.cz = c.z; } if (/^(EnginePanel|AccessDoor|RefuelDoor)/.test(p.name)) { p.lift = 3.9; } if (/^(BayDoor|MainDoor|NoseDoor)/.test(p.name)) p.lift = 0; if (p.system === 'decal' && p.motion) p.lift = /EnginePanel|Refuel/.test(p.name) ? 3.9 : 0; if (p.motion?.group === 'Gear') p.spread = 0;
      { const g = p.motion?.group, sd = p.motion?.side < 0 ? 'R' : 'L', n = p.name.replace('Decals', ''), c = g && COVER.find(c => c[2].test(n)); if (c && g !== 'Gear') p.cv = ONE.includes(c[0]) ? c[0] : c[0] + sd; }
      parts.push(p); P[p.name] = p; if (++i % 8 === 0) await nap();
    }
    W.buildLift(W.air, P.Skin_Fwd, J.pal); for (const m of W.lift.paint) { m.userData.t = false; m.userData.o = 1; skinMats.add(m); }
    W.plumes = msl.map(() => { const m = W.plume(); m.visible = false; W.air.add(m); return m; });
  }
  const self = { root, W, st, A, C, VT, act, goto, vtol, kit, tick, pick, hint, sync, startTour, select, say, get ready() { return ready; }, get parts() { return parts; }, click: h => { click(h); sync(); }, cockpit: () => st.seat };
  const fill = () => { for (const i of root.querySelectorAll('input[type=range]')) i.style.setProperty('--k', (i.value - i.min) / (i.max - i.min) * 100 + '%'); }; root.addEventListener('input', fill); ranges.push(fill);
  self.load = async J => { await build(J); ready = true; W.kit.visible = W.folk.visible = false; W.E.place = 'ramp'; panel(); paint(); systems(); W.relight(); sync(); moved = false; W.stepLight(9, true); pose(); };
  return self;
}
