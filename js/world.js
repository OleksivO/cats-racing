// Траси: крива, рельєф, дорога, декорації.
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const mod = (a, n) => ((a % n) + n) % n;
const wrapD = (d, n) => { d = mod(d, n); return d > n / 2 ? d - n : d; };
const angD = a => { a = mod(a, PI * 2); return a > PI ? a - PI * 2 : a; };
function rng(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// pts: x, z, висота
const TRACKS = [
  { id: 'village', name: 'Соняшникове село', line: 'Хатки, млин і гуси на дорозі', hw: 8.5,
    pts: [[0, 0, 0], [70, -8, 0], [128, 15, 3], [145, 75, 8], [105, 118, 9], [52, 100, 5], [28, 62, 2], [-18, 58, 2], [-42, 102, 5], [-88, 128, 10], [-138, 98, 10], [-142, 40, 5], [-100, 3, 1], [-50, -6, 0]],
    ramps: [.30, .69], boosts: [[.13, 0], [.47, -3], [.86, 3]], gifts: [.1, .33, .55, .79], hazards: [.21, .60, .92], hazard: 'goose',
    sky: [0x2f9df0, 0xbfeaff, 0xfff2c4], fog: 0xcdeeff, ground: [0x7cc93f, 0x5fae35, 0xa8d94a], road: ['#d9b27a', '#caa066', '#f3dcae'], curb: [0xffffff, 0xff5a3c], sun: [0xfff1cf, 2.7], hemi: [0xe8f6ff, 0xa5c46a, 2.1], amp: 9 },
  { id: 'winter', name: 'Карпатська зима', line: 'Слизькі ялинки та сніговики', hw: 8.5, slip: 1,
    pts: [[0, 0, 0], [60, 0, 1], [118, -22, 5], [168, 8, 11], [165, 68, 15], [115, 92, 14], [88, 135, 10], [35, 155, 7], [-22, 128, 5], [-30, 76, 4], [-78, 58, 6], [-128, 82, 10], [-165, 45, 9], [-135, -8, 4], [-68, -10, 0]],
    ramps: [.40, .73], boosts: [[.09, 0], [.52, 3], [.93, -2]], gifts: [.06, .29, .49, .68, .87], hazards: [.18, .46, .82], hazard: 'snowman',
    sky: [0x5b8fe0, 0xd8e9ff, 0xffe3ea], fog: 0xdbe8fb, ground: [0xf4f9ff, 0xd9e7fa, 0xffffff], road: ['#a9c4e4', '#9bb8dc', '#e9f3ff'], curb: [0xffffff, 0x3f74d8], sun: [0xfff0e2, 2.3], hemi: [0xeaf3ff, 0xa9bbe0, 2.1], amp: 16, snow: 1 },
  { id: 'city', name: 'Нічне місто котів', line: 'Ліхтарі, вивіски й роботи-пилососи', hw: 8, night: 1,
    pts: [[0, 0, 0], [80, 0, 0], [132, 22, 2], [138, 78, 6], [92, 100, 9], [50, 72, 7], [8, 62, 4], [-20, 98, 4], [-12, 148, 7], [-62, 170, 9], [-112, 140, 7], [-100, 88, 4], [-140, 50, 2], [-122, 4, 0], [-60, 0, 0]],
    ramps: [.26, .62], boosts: [[.05, 0], [.38, 2], [.56, -3], [.94, 2]], gifts: [.08, .31, .5, .66, .84], hazards: [.16, .44, .78], hazard: 'vacuum',
    sky: [0x1a1250, 0x5b3aa5, 0xf078a8], fog: 0x6a47ac, ground: [0x4b4299, 0x3f378a, 0x5b50ad], road: ['#4a4f7d', '#434873', '#ffd76a'], curb: [0x5cf0e0, 0xff5fae], sun: [0xc9d2ff, 2.2], hemi: [0xb9a8ff, 0x5a4aa8, 2.6], amp: 5 },
];

function makePath(def) {
  // контрольні точки згладжуємо, щоб повороти були широкі й дитячі
  let q = new T.CatmullRomCurve3(def.pts.map(p => new T.Vector3(p[0], p[2], p[1])), true, 'centripetal').getSpacedPoints(200); q.pop();
  for (let k = 0; k < 28; k++) q = q.map((p, i) => p.clone().multiplyScalar(2).add(q[(i + 199) % 200]).add(q[(i + 1) % 200]).multiplyScalar(.25));
  const curve = new T.CatmullRomCurve3(q, true, 'centripetal');
  curve.arcLengthDivisions = 2000;
  const L = curve.getLength(), n = Math.round(L / 1.6), ds = L / n, raw = curve.getSpacedPoints(n);
  const P = [];
  for (let i = 0; i < n; i++) {
    const a = raw[(i + n - 1) % n], b = raw[(i + 1) % n], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
    P.push({ x: raw[i].x, y: raw[i].y, z: raw[i].z, tx: dx / l, tz: dz / l, slope: (b.y - a.y) / l });
  }
  const at = (s, lat = 0, o = {}) => {
    s = mod(s, L) / ds; const i = Math.floor(s) % n, f = s - Math.floor(s), a = P[i], b = P[(i + 1) % n];
    const tx = lerp(a.tx, b.tx, f), tz = lerp(a.tz, b.tz, f);
    o.x = lerp(a.x, b.x, f) - tz * lat; o.z = lerp(a.z, b.z, f) + tx * lat; o.y = lerp(a.y, b.y, f);
    o.slope = lerp(a.slope, b.slope, f); o.h = Math.atan2(tx, tz); return o;
  };
  // найближча точка траси біля відомої позиції s0
  const locate = (x, z, s0) => {
    const c = Math.round(mod(s0, L) / ds); let best = 1e9, bi = 0;
    for (let k = -9; k <= 9; k++) { const i = mod(c + k, n), d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const p = P[bi], ex = x - p.x, ez = z - p.z;
    return { s: mod(bi * ds + ex * p.tx + ez * p.tz, L), lat: -ex * p.tz + ez * p.tx };
  };
  const dist = (x, z) => { let b = 1e9; for (let i = 0; i < n; i += 2) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); };
  const wave = (x, z) => Math.sin(x * .031 + 1) * Math.cos(z * .027) + .5 * Math.sin(x * .07 + z * .05) + .6;
  const height = (x, z) => {
    let w = 0, h = 0, m = 1e9;
    for (const p of P) { const d = (p.x - x) ** 2 + (p.z - z) ** 2, q = 1 / ((d + 1) * (d + 1)); w += q; h += q * p.y; if (d < m) m = d; }
    m = Math.sqrt(m);
    return h / w - .4 + wave(x, z) * def.amp * smooth(def.hw + 7, def.hw + 45, m);
  };
  return { L, n, ds, P, at, locate, dist, height, hw: def.hw };
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function paw(g, x, y, r) {
  g.beginPath(); g.ellipse(x, y + r * .35, r * .62, r * .5, 0, 0, 7); g.fill();
  for (const [a, b] of [[-.72, -.2], [-.27, -.62], [.27, -.62], [.72, -.2]]) { g.beginPath(); g.ellipse(x + a * r, y + b * r, r * .21, r * .28, a * .5, 0, 7); g.fill(); }
}

const PROPS = {
  tree: m => m.cyl(0x8a5a34, [0, 1.4, 0], [.35, .5, 2.8], undefined, 8).dot(0x4aa838, [0, 4.4, 0], [2.3, 2.1, 2.3]).dot(0x62c044, [.8, 5.5, .5], [1.6, 1.4, 1.6]).dot(0x3c9433, [-1.1, 3.9, -.4], [1.5, 1.3, 1.5]).dot(0xff5a3c, [1.4, 4.3, 1.6], .25).dot(0xff5a3c, [-.6, 4.8, 2], .25).dot(0xff5a3c, [-2, 4.1, .6], .25).dot(0xff5a3c, [.3, 4, -2.2], .25),
  poplar: m => m.cyl(0x8a5a34, [0, 1, 0], [.3, .4, 2], undefined, 7).dot(0x3f9a3a, [0, 6.5, 0], [1.3, 5.2, 1.3]).dot(0x59b545, [.35, 7.2, .35], [1, 4.2, 1]),
  sunflower: m => { m.cyl(0x3f9d2e, [0, 1.3, 0], [.07, .1, 2.6], undefined, 5); for (const s of [-1, 1]) m.cone(0x55b53a, [s * .4, 1.1 + s * .2, 0], [.2, .8], [0, 0, -s * 1.1], 4); m.cone(0xffc91f, [0, 2.75, .16], [.85, .22], [-PI / 2 + .25, 0, 0], 11).cone(0xffe04a, [0, 2.75, .2], [.66, .25], [PI / 2 + .25, 0, 0], 9).cyl(0x4f9e2f, [0, 2.75, .02], [.5, .3, .16], [PI / 2 - .25, 0, 0], 8).cyl(0x6b3d1c, [0, 2.72, .33], [.36, .36, .12], [PI / 2 - .25, 0, 0], 8); },
  hay: m => m.cyl(0xf0c64a, [0, 1.3, 0], [1.3, 1.3, 1.8], [0, 0, PI / 2], 16).ring(0xd9a52e, [.92, 1.3, 0], [.85, .08], [0, PI / 2, 0]).ring(0xd9a52e, [.92, 1.3, 0], [.45, .08], [0, PI / 2, 0]).ring(0xd9a52e, [-.92, 1.3, 0], [.85, .08], [0, PI / 2, 0]),
  hut: m => { m.box(0xfffaf0, [0, 2, 0], [8, 4, 6]).box(0x3f7fd0, [0, .3, 0], [8.1, .7, 6.1]);
    m.add(new T.CylinderGeometry(.5, 1, 1, 4, 1), 0xd9ab4e, [0, 5.4, 0], [0, PI / 4, 0]); m.parts[m.parts.length - 1][0].translate(0, -5.4, 0).scale(6.6, 3.4, 5.4).translate(0, 5.5, 0);
    m.box(0xc08f38, [0, 7.2, 0], [5, .35, 3.6]).box(0xfffaf0, [2.2, 7.4, 1], [.9, 1.8, .9]);
    m.box(0x3f7fd0, [0, 1.5, 3.02], [1.6, 3, .12]).dot(0xffcf2e, [.5, 1.5, 3.12], .12);
    for (const s of [-1, 1]) { m.box(0x3f7fd0, [s * 2.6, 2.4, 3.02], [1.9, 1.7, .1]).box(0xbfeaff, [s * 2.6, 2.4, 3.06], [1.4, 1.2, .1]).box(0xffffff, [s * 2.6, 2.4, 3.12], [.12, 1.2, .05]).box(0xffffff, [s * 2.6, 2.4, 3.12], [1.4, .12, .05]); for (const k of [-.6, 0, .6]) m.dot([0xff4d4d, 0xffd23b, 0xff8fc0][Math.round(k + 1)], [s * 2.6 + k, 1.4, 3.3], .28); } },
  fence: m => { for (let i = 0; i < 5; i++) m.box(0xfff1d6, [-2 + i, .8, 0], [.3, 1.6, .15]).add(new T.ConeGeometry(.21, .3, 4), 0xfff1d6, [-2 + i, 1.72, 0], [0, PI / 4, 0], [1, 1, .5]); m.box(0xe8cfa2, [0, .55, -.1], [5, .18, .1]).box(0xe8cfa2, [0, 1.15, -.1], [5, .18, .1]); },
  spruce: m => { m.cyl(0x74503a, [0, .8, 0], [.35, .45, 1.6], undefined, 7); for (let i = 0; i < 4; i++) { m.cone(0x2f8068, [0, 2.4 + i * 1.5, 0], [2.4 - i * .5, 2.4], undefined, 9); m.cone(0xffffff, [0, 2.85 + i * 1.5, 0], [1.75 - i * .42, 1.65], undefined, 9); } },
  cabin: m => { for (let i = 0; i < 5; i++) for (const z of [-2.8, 2.8]) m.cyl(i % 2 ? 0xa8683c : 0x935731, [0, .5 + i * .85, z], [.45, .45, 8.4], [0, 0, PI / 2], 8); for (let i = 0; i < 5; i++) for (const x of [-3.8, 3.8]) m.cyl(i % 2 ? 0x935731 : 0xa8683c, [x, .5 + i * .85, 0], [.45, .45, 6.4], [PI / 2, 0, 0], 8);
    for (const s of [-1, 1]) { m.box(0x6e3f2a, [0, 6.1, s * 2], [9.6, .3, 5.6], [s * .82, 0, 0]).box(0xffffff, [0, 6.4, s * 2.05], [9.9, .5, 5.5], [s * .82, 0, 0]); }
    m.box(0xffd76a, [-1.9, 2.4, 3.2], [1.5, 1.4, .1]).box(0x6e3f2a, [-1.9, 2.4, 3.27], [.14, 1.4, .05]).box(0x6e3f2a, [-1.9, 2.4, 3.27], [1.5, .14, .05]).box(0xd8483a, [1.6, 1.6, 3.2], [1.7, 3, .15]).ring(0x2f8a4c, [1.6, 2.4, 3.35], [.42, .13]).box(0x8c7f86, [2.6, 8, 0], [1.1, 2.6, 1.1]).box(0xffffff, [2.6, 9.4, 0], [1.4, .3, 1.4]); },
  snowman: m => m.ball(0xffffff, [0, .95, 0], 1.05).ball(0xffffff, [0, 2.3, 0], .8).ball(0xffffff, [0, 3.4, 0], .62).cone(0xff8a2c, [0, 3.4, .82], [.13, .7], [PI / 2, 0, 0]).dot(0x2a2036, [.22, 3.58, .54], .08).dot(0x2a2036, [-.22, 3.58, .54], .08).ring(0xe8433f, [0, 2.95, 0], [.55, .16], [PI / 2, 0, 0]).box(0xe8433f, [.35, 2.5, .65], [.28, .8, .12]).cone(0xffffff, [.35, 3.95, 0], [.24, .5], [0, 0, -.3]).cone(0xffffff, [-.35, 3.95, 0], [.24, .5], [0, 0, .3]).cyl(0x8a5a34, [1.15, 2.6, 0], [.06, .06, 1.3], [0, 0, -.9], 5).cyl(0x8a5a34, [-1.15, 2.6, 0], [.06, .06, 1.3], [0, 0, .9], 5),
  rock: m => m.dot(0x9fb0cc, [0, .5, 0], [1.6, 1.1, 1.3]).dot(0xffffff, [0, .95, 0], [1.3, .75, 1.05]),
  lamp: m => m.cyl(0x2c2560, [0, 2.8, 0], [.13, .2, 5.6], undefined, 7).cyl(0x2c2560, [0, 5.6, .7], [.1, .1, 1.6], [PI / 2, 0, 0], 6).cone(0x2c2560, [0, 5.5, 1.4], [.65, .5], undefined, 10),
  bush: m => m.dot(0x6b5fd0, [0, .6, 0], [1.4, 1, 1.2]).dot(0x7f73e6, [.8, .5, .4], [.9, .8, .9]).dot(0xff8fd0, [.3, 1.3, .8], .22).dot(0xff8fd0, [-.7, 1, .7], .22).dot(0xff8fd0, [1.1, 1, 1], .2),
  cloud: m => m.dot(0xffffff, [0, 0, 0], [7, 4, 4]).dot(0xffffff, [6, -.8, 0], [5, 3, 3]).dot(0xffffff, [-6, -.8, 0], [5, 3, 3]).cone(0xffffff, [-3, 4, 0], [1.8, 3], [0, 0, .3]).cone(0xffffff, [3, 4, 0], [1.8, 3], [0, 0, -.3]),
};
function building(R) {
  const m = new Model(), h = 12 + R() * 20, w = 8 + R() * 4, col = [0x7a4fc0, 0x3f58b8, 0xb0488f, 0x2f7da8, 0x8e3f7c][Math.floor(R() * 5)];
  m.box(col, [0, h / 2, 0], [w, h, w]).box(0x2a2060, [0, h + .3, 0], [w + .7, .8, w + .7]);
  if (R() < .6) for (const s of [-1, 1]) m.add(new T.ConeGeometry(1.8, 3.4, 4), col, [s * w * .3, h + 2.2, 0], [0, PI / 4, 0]);
  else m.cyl(0x54489c, [0, h + 2, 0], [1.4, 1.4, 3], undefined, 10).cone(0xff5fae, [0, h + 4.2, 0], [1.8, 1.6], undefined, 10);
  const lit = new Model();
  for (let y = 3; y < h - 1.5; y += 3.2) for (let k = -1; k <= 1; k++) for (const f of [0, 1, 2, 3]) if (R() < .55) {
    const a = f * PI / 2, u = k * w * .3, d = w / 2 + .04; lit.box([0xffe07a, 0xffc04d, 0x8ff0ff][Math.floor(R() * 3)], [Math.sin(a) * d + Math.cos(a) * u, y, Math.cos(a) * d - Math.sin(a) * u], [1.5, 1.7, .08], [0, a, 0]);
  }
  return [m, lit];
}

function hazardModel(type) {
  const m = new Model();
  if (type === 'goose') m.ball(0xffffff, [0, 1.1, 0], [.75, .7, 1.15]).cyl(0xffffff, [0, 2, .85], [.2, .3, 1.5], [.15, 0, 0]).ball(0xffffff, [0, 2.8, 1], [.36, .34, .42]).cone(0xff8a1c, [0, 2.72, 1.55], [.2, .55], [PI / 2, 0, 0]).cone(0xffffff, [0, 1.45, -1.2], [.4, .9], [-2, 0, 0]).dot(0x241530, [.3, 2.88, 1.15], .07).dot(0x241530, [-.3, 2.88, 1.15], .07).ball(0xe6ecf5, [.68, 1.2, -.1], [.18, .45, .85]).ball(0xe6ecf5, [-.68, 1.2, -.1], [.18, .45, .85]).box(0xff8a1c, [.3, .25, 0], [.15, .5, .15]).box(0xff8a1c, [-.3, .25, 0], [.15, .5, .15]).box(0xff8a1c, [.3, .05, .2], [.4, .1, .6]).box(0xff8a1c, [-.3, .05, .2], [.4, .1, .6]).ring(0xff4d7a, [0, 1.75, .8], [.3, .09], [PI / 2, 0, 0]);
  else if (type === 'snowman') PROPS.snowman(m);
  else m.cyl(0xf2f4ff, [0, .5, 0], [1.5, 1.6, .7], undefined, 26).cyl(0x5cf0e0, [0, .87, 0], [1.1, 1.1, .08], undefined, 24).cyl(0x352c70, [0, .92, 0], [.85, .85, .1], undefined, 24).dot(0xffffff, [.35, 1, .3], [.2, .1, .24]).dot(0xffffff, [-.35, 1, .3], [.2, .1, .24]).cone(0xf2f4ff, [.8, 1.15, -.5], [.35, .7]).cone(0xf2f4ff, [-.8, 1.15, -.5], [.35, .7]).cyl(0xff5fae, [0, .5, 0], [1.63, 1.63, .18], undefined, 26);
  return m.mesh(.04);
}

function buildWorld(def) {
  const scene = new T.Scene(), path = makePath(def), R = rng(def.id.length * 977 + 5), { P, n, ds, L, hw } = path;
  scene.fog = new T.Fog(def.fog, 90, def.night ? 330 : 380); scene.background = new T.Color(def.fog);
  const hemi = new T.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]); scene.add(hemi);
  const sun = new T.DirectionalLight(def.sun[0], def.sun[1]); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
  const sunDir = new T.Vector3(.55, 1, -.45).normalize();
  const updaters = [];

  // небо
  { const g = new T.SphereGeometry(560, 24, 20), c = [], p = g.attributes.position, [a, b, d] = def.sky.map(x => new T.Color(x)), k = new T.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 560; y > .1 ? k.copy(b).lerp(a, smooth(.1, .6, y)) : k.copy(d).lerp(b, smooth(-.02, .12, y)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const s = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); s.renderOrder = -2; scene.add(s); }
  // рельєф
  { const S = 760, N = 130, g = new T.PlaneGeometry(S, S, N, N).rotateX(-PI / 2), p = g.attributes.position, c = [], cs = def.ground.map(x => new T.Color(x)), k = new T.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) + 60; p.setZ(i, z); p.setY(i, path.height(x, z)); const f = Math.sin(x * .05) + Math.cos(z * .06) + R() * .7; k.copy(cs[0]).lerp(f > 0 ? cs[2] : cs[1], clamp(Math.abs(f) * .5)); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; scene.add(m); }
  // дорога
  const ribbon = (a, b, ya, yb, from = 0, to = n, vlen = 16) => {
    const pos = [], uv = [], idx = [], nor = [];
    for (let i = from; i <= to; i++) { const p = P[mod(i, n)]; for (const [l, y, u] of [[a, ya, 0], [b, yb, 1]]) { pos.push(p.x - p.tz * l, p.y + y, p.z + p.tx * l); uv.push(u, i * ds / vlen); nor.push(0, 1, 0); } if (i < to) { const k = (i - from) * 2; a > b ? idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) : idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  };
  const roadTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = def.road[0]; g.fillRect(0, 0, w, h); g.fillStyle = def.road[1]; for (let i = 0; i < 90; i++) { g.globalAlpha = .5; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 16, 2 + R() * 6, 0, 0, 7); g.fill(); }
    g.fillRect(0, 0, 20, h); g.fillRect(w - 20, 0, 20, h); g.globalAlpha = def.night ? .8 : .75; g.fillStyle = def.road[2];
    paw(g, w / 2 - 16, h * .25, 25); paw(g, w / 2 + 16, h * .75, 25);
  });
  roadTex.wrapT = T.RepeatWrapping;
  const flat = o => new T.MeshLambertMaterial({ side: T.DoubleSide, ...o });
  const road = new T.Mesh(ribbon(-hw, hw, 0, 0), flat({ map: roadTex })); road.receiveShadow = true; scene.add(road);
  const curbTex = canvasTex(8, 64, (g, w, h) => { def.curb.forEach((c, i) => { g.fillStyle = '#' + new T.Color(c).getHexString(); g.fillRect(0, i * h / 2, w, h / 2); }); }); curbTex.wrapT = T.RepeatWrapping;
  const curbMat = def.night ? new T.MeshBasicMaterial({ map: curbTex, side: T.DoubleSide }) : flat({ map: curbTex });
  for (const s of [-1, 1]) { const a = s * hw, b = s * (hw + .9); scene.add(new T.Mesh(ribbon(a, b, .02, .16, 0, n, 5), curbMat), new T.Mesh(ribbon(b, s * (hw + 1.1), .16, -1.2, 0, n, 5), curbMat)); }

  // декорації
  const inst = (model, list, { shadow = true, mat = toon } = {}) => {
    const g = model.isBufferGeometry ? model : model.geometry(), m = new T.InstancedMesh(g, mat, list.length), o = new T.Object3D();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.r || 0, 0); o.scale.setScalar(p.k || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = shadow; m.frustumCulled = false; scene.add(m); return m;
  };
  const prop = name => { const m = new Model(); PROPS[name](m); return m; };
  const used = [];
  const spot = (min, max, rad, s = R() * L, side = R() < .5 ? -1 : 1, face = false) => {
    for (let t = 0; t < 14; t++) {
      const p = path.at(s, side * (hw + lerp(min, max, R()))); const d = path.dist(p.x, p.z);
      if (d > hw + min - .5 && used.every(u => (u.x - p.x) ** 2 + (u.z - p.z) ** 2 > (u.q + rad) ** 2)) { used.push({ x: p.x, z: p.z, q: rad }); return { x: p.x, z: p.z, y: path.height(p.x, p.z) - .1, r: face ? p.h + (side > 0 ? PI / 2 : -PI / 2) + PI : R() * 7, k: .85 + R() * .4 }; }
      s = R() * L;
    }
    return null;
  };
  const many = (c, ...a) => { const o = []; for (let i = 0; i < c; i++) { const p = spot(...a); if (p) o.push(p); } return o; };
  const facing = (c, min, max, rad) => { const o = []; for (let i = 0; i < c; i++) { const p = spot(min, max, rad, (i + .5) / c * L, undefined, true); if (p) { p.k = 1; p.y -= .3; o.push(p); } } return o; };
  const clouds = (c, col) => { const l = []; for (let i = 0; i < c; i++) { const a = i / c * PI * 2 + R(); l.push({ x: Math.sin(a) * (230 + R() * 120), z: 60 + Math.cos(a) * (230 + R() * 120), y: 85 + R() * 60, r: a + PI, k: 1 + R() * 1.6 }); } const m = inst(prop('cloud'), l, { shadow: false, mat: new T.MeshBasicMaterial({ color: col, fog: false }) }); updaters.push((dt, t) => { m.position.x = Math.sin(t * .02) * 40; }); };
  const ridge = (count, col, rad, h, snowTop) => { const m = new Model(); for (let i = 0; i < count; i++) { const a = i / count * PI * 2 + R() * .2, H = h * (.7 + R() * .7), x = Math.sin(a) * rad, z = 60 + Math.cos(a) * rad; if (snowTop) { m.cone(col, [x, H / 2 - 12, z], [H * .85, H], [0, R() * 6, 0], 6); m.cone(0xffffff, [x, H * .82 - 12, z], [H * .33, H * .39], [0, R() * 6, 0], 6); } else m.dot(col, [x, -15, z], [H * 1.7, H, H * 1.7]); } const w = new T.Mesh(m.geometry(), new T.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: !!snowTop })); scene.add(w); };

  if (def.id === 'village') {
    inst(prop('hut'), facing(11, 8, 14, 7)); inst(prop('hay'), many(26, 3.5, 22, 2.2)); inst(prop('fence'), facing(24, 3.4, 3.6, 2.2));
    const fl = []; for (let i = 0; i < 26; i++) { const s = R() * L, sd = R() < .5 ? -1 : 1; for (let k = 0; k < 13; k++) { const p = spot(3, 15, .45, s + (k % 5) * 1.9, sd, true); if (p) { p.k = .9 + R() * .5; p.r += (R() - .5) * .8; fl.push(p); } } } inst(prop('sunflower'), fl, { shadow: false });
    inst(prop('tree'), many(80, 6, 60, 3)); inst(prop('poplar'), many(60, 9, 70, 2)); ridge(18, 0x8ccf6a, 330, 48); ridge(13, 0xa9dc97, 400, 90); clouds(13, 0xffffff);
    const p = path.at(L * .5, -(hw + 26)), mill = new Model(); mill.cyl(0xfffaf0, [0, 6, 0], [2.6, 4.2, 12], undefined, 12).cone(0xb5562f, [0, 13.4, 0], [3.4, 3.4], undefined, 12).box(0x3f7fd0, [0, 1.6, 4], [1.8, 3.2, .4]).box(0xbfeaff, [0, 7, 3.1], [1.4, 1.4, .8]);
    const mm = mill.mesh(); const g = new T.Group(); g.add(mm); const blades = new Model(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; blades.box(0x8a5a34, [Math.sin(a) * 4, Math.cos(a) * 4, 0], [.3, 8, .25], [0, 0, -a]).box(0xfff1d6, [Math.sin(a) * 4.6 + Math.cos(a) * .8, Math.cos(a) * 4.6 - Math.sin(a) * .8, .05], [1.5, 6, .08], [0, 0, -a]); } const bl = blades.mesh(); bl.position.set(0, 11.5, 3.9); g.add(bl);
    g.position.set(p.x, path.height(p.x, p.z) - .5, p.z); g.rotation.y = p.h - PI / 2; g.scale.setScalar(1.35); scene.add(g); updaters.push(dt => { bl.rotation.z += dt * .9; });
  } else if (def.id === 'winter') {
    inst(prop('cabin'), facing(10, 8, 14, 7)); inst(prop('spruce'), many(230, 4.5, 60, 2.2)); inst(prop('snowman'), facing(12, 3.6, 5, 1.6)); inst(prop('rock'), many(45, 3.5, 40, 1.8)); inst(prop('fence'), facing(18, 3.4, 3.6, 2.2));
    ridge(17, 0x7f9fd6, 350, 105, true); ridge(12, 0xa9c0ea, 430, 170, true); clouds(9, 0xffffff);
  } else {
    const kinds = 6; for (let i = 0; i < kinds; i++) { const [a, b] = building(R), l = []; for (let k = 0; k < 9; k++) { const p = spot(9, 40, 8, (k * kinds + i) / (9 * kinds) * L, undefined, true); if (p) { p.k = 1; p.y -= 1; l.push(p); } } inst(a, l); if (b.parts.length) inst(b, l, { shadow: false, mat: glow }); }
    const lamps = []; for (let i = 0; i < 44; i++) { const side = i % 2 ? 1 : -1, p = path.at(i / 44 * L, side * (hw + 2.6)); if (path.dist(p.x, p.z) > hw + 2) lamps.push({ x: p.x, y: p.y - .3, z: p.z, r: p.h + (side > 0 ? PI / 2 : -PI / 2), k: 1 }); } lamps.forEach(l => { const q = path.at(path.locate(l.x, l.z, 0).s); });
    inst(prop('lamp'), lamps, { shadow: false }); inst(new Model().dot(0xffe9a0, [0, 5.25, 1.4], [.42, .32, .42]), lamps, { shadow: false, mat: glow });
    const pool = inst(new T.CircleGeometry(4.2, 22).rotateX(-PI / 2).translate(0, .42, 4.2), lamps, { shadow: false, mat: new T.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending }) }); pool.renderOrder = 1;
    inst(prop('bush'), many(80, 3.4, 30, 1.5));
    for (let i = 0; i < 7; i++) { const m = new Model(), c = [0xff5fae, 0x5cf0e0, 0xffd76a][i % 3], c2 = [0x5cf0e0, 0xffd76a, 0xff5fae][i % 3]; m.ring(c, [0, 0, 0], [2, .16], undefined, [1.35, .8, 1]).add(new T.TorusGeometry(1.1, .16, 6, 3), c, [-3.4, 0, 0]).dot(c2, [1.3, .4, 0], .25).ring(c2, [.5, 0, 0], [.8, .1], [0, 0, -PI / 2], 1, PI); const s = new T.Mesh(m.geometry(), glow), p = spot(4.5, 7, 3, (i + .3) / 7 * L, undefined, true); if (!p) continue; s.position.set(p.x, p.y + 6.5, p.z); s.rotation.y = p.r; scene.add(s); const q = new Model().cyl(0x2c2560, [0, 2.4, 0], [.2, .25, 5], undefined, 7).mesh(); q.position.set(p.x, p.y, p.z); scene.add(q); updaters.push((dt, t) => { s.position.y = p.y + 6.6 + Math.sin(t * 2 + i) * .25; }); }
    const moon = new Model().add(new T.SphereGeometry(34, 30, 20), 0xfff0c0, [0, 0, 0]).cone(0xfff0c0, [-19, 33, 0], [12, 22], [0, 0, .42], 20, [1, 1, .5]).cone(0xfff0c0, [19, 33, 0], [12, 22], [0, 0, -.42], 20, [1, 1, .5]).ball(0xf0d488, [-12, 6, 29], [4, 5, 3]).ball(0xf0d488, [12, 6, 29], [4, 5, 3]).ball(0xf5a8a0, [0, -3, 32], [2.6, 1.9, 2]);
    const mo = new T.Mesh(moon.geometry(), new T.MeshBasicMaterial({ vertexColors: true, fog: false })); mo.position.set(330, 150, 160); mo.lookAt(0, 10, 40); scene.add(mo);
    const st = []; for (let i = 0; i < 420; i++) { const a = R() * PI * 2, e = .15 + R() * 1.2; st.push(Math.sin(a) * Math.cos(e) * 520, Math.sin(e) * 520, Math.cos(a) * Math.cos(e) * 520); } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(st, 3)); scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xfff3d0, size: 2.2, sizeAttenuation: false, fog: false })));
    ridge(20, 0x4b3796, 340, 40); clouds(8, 0x8f6bd0);
  }
  // стартова арка з вушками
  { const g = new T.Group(), a = path.at(0), w = hw + 2.2, m = new Model(), c1 = def.night ? 0x5cf0e0 : 0xff5a3c;
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) m.cyl(i % 2 ? 0xffffff : c1, [s * w, .7 + i * 1.4, 0], [.5, .5, 1.4], undefined, 14); m.cone(0xffcf2e, [s * w * .6, 13.1, 0], [2, 3], [0, PI / 4, 0], 4).cone(0xff8fb0, [s * w * .6, 12.7, .45], [1.2, 1.9], [0, PI / 4, 0], 4); } m.box(0xffcf2e, [0, 10, 0], [w * 2 + 2.4, 3.6, 1.2]);
    g.add(m.mesh(.06)); const tex = canvasTex(1024, 180, (c, W, H) => { c.fillStyle = '#ffcf2e'; c.fillRect(0, 0, W, H); c.fillStyle = '#3b1d4a'; c.font = '800 130px "Shantell Sans","Comic Sans MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('МУР-СТАРТ', W / 2, H / 2 + 8); paw(c, 80, 92, 52); paw(c, W - 80, 92, 52); });
    for (const s of [-1, 1]) { const f = new T.Mesh(new T.PlaneGeometry(w * 2 + 1, 3.2), new T.MeshBasicMaterial({ map: tex })); f.position.set(0, 10, s * .68); if (s < 0) f.rotation.y = PI; g.add(f); }
    g.position.set(a.x, a.y, a.z); g.rotation.y = a.h; scene.add(g);
    const chk = canvasTex(256, 64, (c, W, H) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 12; x++) { c.fillStyle = (x + y) % 2 ? '#fff' : '#3b1d4a'; c.fillRect(x * W / 12, y * H / 3, W / 12 + 1, H / 3 + 1); } }); const line = new T.Mesh(ribbon(-hw, hw, .05, .05, -1, 1, ds * 2), flat({ map: chk })); chk.wrapT = T.RepeatWrapping; line.receiveShadow = true; scene.add(line); }
  // прискорювачі, трампліни
  const arrowTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ff3d81'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff36b'; g.lineWidth = 22; g.lineJoin = 'round'; for (const y of [20, 84]) { g.beginPath(); g.moveTo(16, y); g.lineTo(64, y + 40); g.lineTo(112, y); g.stroke(); } }); arrowTex.wrapT = T.RepeatWrapping;
  updaters.push(dt => { arrowTex.offset.y -= dt * 2; });
  const boosts = def.boosts.map(([t, l]) => { const s = t * L, i = Math.round(s / ds), m = new T.Mesh(ribbon(l - 2, l + 2, .07, .07, i, i + 5, 4), new T.MeshBasicMaterial({ map: arrowTex, side: T.DoubleSide })); scene.add(m); return { s: i * ds, e: (i + 5) * ds, lat: l, w: 2.6 }; });
  const ramps = def.ramps.map(t => { const s = t * L, a = path.at(s), W = hw * 1.5, g = new T.BufferGeometry(), h = 1.5, d = 5.5, x = W / 2;
    const v = [[-x, 0, 0], [x, 0, 0], [x, h, d], [-x, h, d], [-x, -.5, d], [x, -.5, d]], f = [[0, 3, 2, 1], [3, 4, 5, 2], [0, 4, 3], [1, 2, 5]], pos = [], uv = [], q = [[0, 0], [0, 1], [1, 1], [1, 0]];
    f.forEach((c, k) => { const tri = c.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]; tri.forEach(i => { pos.push(...v[c[i]]); uv.push(k ? .02 : q[i][0] * 3, k ? .3 : q[i][1] * 2); }); });
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    const rt = canvasTex(128, 128, (c, w, hh) => { c.fillStyle = '#ffcf2e'; c.fillRect(0, 0, w, hh); c.strokeStyle = '#ff5a3c'; c.lineWidth = 20; for (const y of [30, 94]) { c.beginPath(); c.moveTo(20, y + 18); c.lineTo(64, y - 18); c.lineTo(108, y + 18); c.stroke(); } }); rt.wrapS = rt.wrapT = T.RepeatWrapping;
    const m = new T.Mesh(g, flat({ map: rt })); m.position.set(a.x, a.y + .03, a.z); m.rotation.set(-Math.atan(a.slope), a.h, 0, 'YXZ'); m.castShadow = true; scene.add(m); return { s, w: x, d, h }; });
  // рибки та подарунки
  const spin = (model, list, size) => { const mesh = new T.InstancedMesh(model.geometry(), toon, list.length); mesh.frustumCulled = false; scene.add(mesh); const o = new T.Object3D(); list.forEach(p => { Object.assign(p, path.at(p.s, p.lat), { s: mod(p.s, L), off: 0 }); });
    updaters.push((dt, t) => { list.forEach((p, i) => { if (p.off > 0) p.off -= dt; o.position.set(p.x, p.y + 1.5 + Math.sin(t * 3 + i) * .18, p.z); o.rotation.set(0, t * 2 + i * .4, 0); p.grow = p.off > 0 ? 0 : Math.min(1, (p.grow || 0) + dt * 4); o.scale.setScalar(Math.max(.001, p.grow * size)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; }); return list; };
  const fish = []; for (let i = 0; i < 9; i++) { const s = (i + .55) / 9 * L, a = (R() - .5) * hw, b = (R() - .5) * hw * 1.4; for (let k = 0; k < 6; k++) fish.push({ s: s + k * 4.2, lat: lerp(a, b, k / 5) }); }
  spin(fishModel(), fish, 1.15);
  const gifts = []; for (const t of def.gifts) for (let k = 0; k < 5; k++) gifts.push({ s: t * L, lat: (k - 2) * hw * .38 }); spin(giftModel(), gifts, .95);
  // хто ходить по дорозі
  const hazards = def.hazards.map((t, i) => { const m = hazardModel(def.hazard); scene.add(m); return { s: t * L, m, ph: i * 2, lat: 0, hop: 0 }; });
  updaters.push((dt, t) => { for (const h of hazards) { const a = t * .55 + h.ph; h.lat = Math.sin(a) * hw * .72; const p = path.at(h.s, h.lat); h.hop = Math.max(0, h.hop - dt); m4(h.m, p, a, h, t); } });
  function m4(m, p, a, h, t) { m.position.set(p.x, p.y + (def.hazard === 'vacuum' ? 0 : Math.abs(Math.sin(t * 6)) * .22) + Math.sin(h.hop * PI) * 3, p.z); m.rotation.set(0, def.hazard === 'snowman' ? p.h + PI : p.h + (Math.cos(a) > 0 ? -PI / 2 : PI / 2), def.hazard === 'vacuum' ? 0 : Math.sin(t * 6) * .1); }

  let time = 0;
  return { def, scene, path, sun, boosts, ramps, fish, gifts, hazards,
    update(dt, focus) { time += dt; for (const u of updaters) u(dt, time); sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, 80); },
    dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m && m !== toon && m !== toon2 && m !== glow && m !== inkMat) { m.map?.dispose(); m.dispose(); } }); sun.shadow.map?.dispose(); } };
}
