// Усі 3D-моделі гри зібрані кодом із простих форм. Кожна модель = одна сітка з кольорами у вершинах.
const T = THREE, PI = Math.PI;
const gradient = (() => {
  const t = new T.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, T.RedFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();
const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradient });
const toon2 = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradient, side: T.DoubleSide });
const glow = new T.MeshBasicMaterial({ vertexColors: true });
const inkMat = new T.MeshBasicMaterial({ color: 0x2a1636, side: T.BackSide });

class Model {
  constructor() { this.parts = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    if (typeof s === 'number') s = [s, s, s];
    const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s));
    geo.applyMatrix4(m); this.parts.push([geo, new T.Color(color)]); return this;
  }
  ball(c, p, s, r) { return this.add(new T.SphereGeometry(1, 14, 10), c, p, r, s); }
  dot(c, p, s, r) { return this.add(new T.SphereGeometry(1, 8, 6), c, p, r, s); }
  box(c, p, s, r) { return this.add(new T.BoxGeometry(1, 1, 1), c, p, r, s); }
  cyl(c, p, [r1, r2, h], r, n = 18, open = false) { return this.add(new T.CylinderGeometry(r1, r2, h, n, 1, open), c, p, r); }
  cone(c, p, [r1, h], r, n = 14, s) { return this.add(new T.ConeGeometry(r1, h, n), c, p, r, s); }
  ring(c, p, [r1, t], r, s, arc = PI * 2) { return this.add(new T.TorusGeometry(r1, t, 6, 20, arc), c, p, r, s); }
  geometry() {
    let nv = 0, ni = 0;
    for (const [g] of this.parts) { nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new Uint32Array(ni);
    let v = 0, i = 0;
    for (const [g, c] of this.parts) {
      const n = g.attributes.position.count;
      P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 3);
      for (let k = 0; k < n; k++) c.toArray(C, (v + k) * 3);
      for (let k = 0; k < g.index.count; k++) I[i++] = g.index.array[k] + v;
      v += n; g.dispose();
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(P, 3));
    out.setAttribute('normal', new T.BufferAttribute(N, 3));
    out.setAttribute('color', new T.BufferAttribute(C, 3));
    out.setIndex(new T.BufferAttribute(I, 1));
    return out;
  }
  mesh(outline = 0, mat = toon) {
    const g = this.geometry(), m = new T.Mesh(g, mat); m.castShadow = true;
    if (outline) {
      const o = g.clone(), p = o.attributes.position.array, n = o.attributes.normal.array;
      for (let i = 0; i < p.length; i++) p[i] += n[i] * outline;
      const hull = new T.Mesh(o, inkMat); hull.userData.ink = true; m.add(hull);
    }
    return m;
  }
}

const CATS = [
  { id: 'rudyk', name: 'Рудик', ride: 'Картонна коробка', line: 'Якщо влазить лапа, то влізе й увесь кіт.', fur: 0xff9a3c, belly: 0xffe9c9, dark: 0xd9641a, eye: 0x6fd14b, tabby: 1, car: 'box', stats: [3, 4, 3], pitch: 1 },
  { id: 'snizhka', name: 'Веронічка', ride: 'Рожевий капець', line: 'Найм’якший болід на світі.', fur: 0xfffaf2, belly: 0xffffff, dark: 0xffd9e2, eye: 0x4bb8ff, car: 'slipper', stats: [2, 5, 3], pitch: 1.3 },
  { id: 'vuhlyk', name: 'Вуглик', ride: 'Бабусина каструля', line: 'Їде тихо, гримить голосно.', fur: 0x3d3650, belly: 0x5a5072, dark: 0x2a2438, eye: 0xffd83d, car: 'pot', stats: [5, 2, 3], pitch: .8 },
  { id: 'pliamka', name: 'Плямка', ride: 'Чайна чашка', line: 'Не розхлюпає ні краплі.', fur: 0xfff6e8, belly: 0xffffff, dark: 0x4a3440, patch: 0xf08a35, eye: 0x58c98d, calico: 1, car: 'cup', stats: [2, 3, 5], pitch: 1.15 },
  { id: 'borys', name: 'Борис', ride: 'Половинка кавуна', line: 'Снідає на ходу, буквально.', fur: 0x9aa6bd, belly: 0xe9eef7, dark: 0x66728c, eye: 0xffa62b, tabby: 1, car: 'melon', stats: [4, 2, 4], pitch: .7 },
  { id: 'bublyk', name: 'Бублик', ride: 'Ванночка з піною', line: 'Єдиний кіт, який любить купатися.', fur: 0xf6e2c2, belly: 0xfff4df, dark: 0x6b4a3d, eye: 0x4a9dff, siam: 1, car: 'tub', stats: [3, 3, 4], pitch: 1.05 },
];

function catHead(c) {
  const m = new Model(), eyes = new Model(); // очі окремо, без обведення
  m.ball(c.fur, [0, 0, 0], [.8, .7, .72]);
  const ear = c.siam || c.calico ? c.dark : c.fur, ear2 = c.calico ? c.patch : ear;
  for (const s of [-1, 1]) {
    m.cone(s < 0 ? ear : ear2, [s * .47, .68, -.02], [.31, .62], [0, 0, -s * .28], 14, [1, 1, .6]);
    m.cone(0xff9fb0, [s * .46, .64, .09], [.19, .42], [0, 0, -s * .28], 10, [1, 1, .5]);
    eyes.ball(0x2a1636, [s * .302, .06, .55], [.245, .28, .11], [0, s * .35, 0]);
    eyes.ball(0xffffff, [s * .3, .06, .58], [.215, .25, .12], [0, s * .35, 0]);
    eyes.ball(c.eye, [s * .293, .05, .665], [.17, .205, .1], [0, s * .35, 0]);
    eyes.ball(0x1c1026, [s * .283, .05, .735], [.1, .16, .06], [0, s * .3, 0]);
    eyes.dot(0xffffff, [s * .283 + .045, .125, .78], [.05, .055, .03]);
    m.ball(c.siam ? 0x8a6353 : c.belly, [s * .115, -.24, .66], [.17, .14, .13]);
    m.dot(0xff9fae, [s * .52, -.2, .5], [.12, .075, .06], [0, s * .8, 0]);
    for (const k of [0, 1]) m.box(c.fur === 0x3d3650 ? 0xd8d2ea : 0x5b4757, [s * .5, -.2 - k * .1, .66], [.5, .018, .018], [0, s * -.35, s * (.12 - k * .3)]);
  }
  m.dot(0xff6d86, [0, -.13, .77], [.075, .055, .06]);
  m.ball(0xc23b56, [0, -.36, .66], [.08, .07, .07]);
  if (c.tabby) {
    for (const x of [-.2, 0, .2]) m.ball(c.dark, [x, .58 - Math.abs(x) * .35, .3], [.055, .07, .25], [-.65, 0, 0]);
    for (const y of [.35, .05, -.22]) m.ball(c.dark, [0, y, -.62 + Math.abs(y) * .22], [.42, .055, .13]);
    for (const s of [-1, 1]) m.ball(c.dark, [s * .72, .02, .15], [.1, .05, .22]);
  }
  if (c.calico) {
    m.ball(c.patch, [.33, .28, -.05], [.5, .45, .6]);
    m.ball(c.dark, [-.38, .26, -.22], [.45, .42, .5]);
  }
  if (c.siam) m.ball(c.dark, [0, -.1, .3], [.44, .36, .42]);
  const head = m.mesh(.035); head.add(eyes.mesh()); return head;
}

function catBody(c) {
  const m = new Model();
  m.ball(c.fur, [0, .1, -.1], [.58, .72, .52]);
  m.ball(c.belly, [0, .08, .16], [.4, .55, .34]);
  if (c.tabby) for (const y of [.4, .12, -.15]) m.ball(c.dark, [0, y, -.45], [.42, .06, .2]);
  if (c.calico) m.ball(c.patch, [.25, .2, -.3], [.38, .4, .36]);
  const paw = c.siam ? c.dark : c.belly;
  for (const s of [-1, 1]) {
    m.ball(c.fur, [s * .42, .2, .38], [.16, .16, .42], [.25, -s * .25, 0]);
    m.ball(paw, [s * .33, .1, .76], [.18, .16, .17]);
  }
  m.ring(0x4b3557, [0, .1, .8], [.3, .055], [-.9, 0, 0]);
  m.ring(0xff4d4d, [0, .62, -.02], [.36, .06], [PI / 2, 0, 0]);
  m.dot(0xffcf2e, [0, .52, .38], .11);
  return m.mesh(.035);
}

function catTail(c) {
  const m = new Model(), tip = c.siam || c.tabby || c.calico ? c.dark : c.belly;
  for (let i = 0; i < 9; i++) {
    const a = i / 8;
    m.dot(i > 6 ? tip : c.tabby && i % 2 ? c.dark : c.siam ? c.dark : c.fur, [0, a * 1.35, -Math.sin(a * 3.6) * .42], [.15 - a * .02, .17, .15 - a * .02]);
  }
  return m.mesh(.03);
}

const CARS = {
  box(m) {
    const a = 0xd9a066, b = 0xb97f48, d = 0xe8b984;
    m.box(b, [0, .55, 0], [1.9, .16, 2.7]);
    m.box(a, [0, 1, 1.33], [1.9, .95, .1]).box(a, [0, 1, -1.33], [1.9, .95, .1]);
    m.box(a, [.93, 1, 0], [.1, .95, 2.7]).box(a, [-.93, 1, 0], [.1, .95, 2.7]);
    m.box(d, [1.2, 1.4, 0], [.62, .07, 2.6], [0, 0, -.5]).box(d, [-1.2, 1.4, 0], [.62, .07, 2.6], [0, 0, .5]);
    m.box(d, [0, 1.36, 1.6], [1.8, .07, .6], [.55, 0, 0]).box(d, [0, 1.36, -1.6], [1.8, .07, .6], [-.55, 0, 0]);
    m.box(0xf6e6c4, [0, 1, 1.395], [.42, .95, .02]).box(0xf6e6c4, [0, 1, -1.395], [.42, .95, .02]);
    for (const z of [1.41]) { m.dot(0x7a4a24, [.6, .92, z], [.14, .11, .02]); for (const k of [-1, 0, 1]) m.dot(0x7a4a24, [.6 + k * .14, 1.12 - Math.abs(k) * .04, z], [.055, .07, .02]); }
  },
  slipper(m) {
    m.ball(0xff5f96, [0, .55, 0], [1.02, .22, 1.7]);
    m.ball(0xffd3e2, [0, .72, -.15], [.88, .2, 1.45]);
    m.ball(0xff86b0, [0, .85, 1], [1, .62, .85]);
    m.ball(0xffd3e2, [0, 1, .3], [.7, .4, .4]);
    for (const s of [-1, 1]) {
      m.ball(0xffb6d0, [s * .38, 1.62, 1], [.16, .5, .1], [-.3, 0, -s * .25]);
      m.dot(0x35203f, [s * .3, 1.1, 1.72], [.08, .11, .06]);
    }
    m.ball(0xffffff, [0, .95, 1.84], [.16, .13, .12]);
    m.ball(0xffffff, [0, .85, -1.65], [.34, .34, .34]);
  },
  pot(m) {
    m.cyl(0xe2483d, [0, .95, 0], [1.2, 1.08, .95], undefined, 28);
    m.cyl(0xffffff, [0, 1, 0], [1.205, 1.16, .3], undefined, 28);
    m.cyl(0x5e2030, [0, 1.41, 0], [1.08, 1.08, .06], undefined, 28);
    m.ring(0x3a2a48, [0, 1.42, 0], [1.2, .08], [PI / 2, 0, 0]);
    for (const s of [-1, 1]) m.ring(0x3a2a48, [s * 1.28, 1.15, 0], [.26, .09], [PI / 2, 0, 0]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; m.dot(0x3b8ee0, [Math.sin(a) * 1.19, 1, Math.cos(a) * 1.19], .1); }
  },
  cup(m) {
    m.cyl(0xffffff, [0, .5, 0], [1.45, 1, .16], undefined, 28);
    m.cyl(0x5cc8c0, [0, 1.05, 0], [1.15, .75, .95], undefined, 28);
    m.cyl(0xffffff, [0, 1.38, 0], [1.17, 1.1, .2], undefined, 28);
    m.cyl(0xa5562a, [0, 1.47, 0], [1.04, 1.04, .05], undefined, 28);
    m.ring(0xffffff, [0, 1.48, 0], [1.13, .07], [PI / 2, 0, 0]);
    m.ring(0xffffff, [1.2, 1.05, 0], [.32, .1]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .5; for (let k = 0; k < 5; k++) { const b = k / 5 * PI * 2; m.dot(0xffffff, [Math.sin(a) * .98 + Math.cos(a) * Math.cos(b) * .11, 1.02 + Math.sin(b) * .11, Math.cos(a) * .98 - Math.sin(a) * Math.cos(b) * .11], .075); } m.dot(0xffcf2e, [Math.sin(a) * 1.01, 1.02, Math.cos(a) * 1.01], .075); }
  },
  melon(m) {
    m.add(new T.SphereGeometry(1, 26, 12, 0, PI * 2, PI / 2, PI / 2), 0x3fae49, [0, 1.42, 0], [0, 0, 0], [1.15, 1, 1.55]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; m.ball(0x1f7a37, [Math.sin(a) * .98, 1.02, Math.cos(a) * 1.32], [.09, .42, .09], [Math.cos(a) * .5, 0, -Math.sin(a) * .5]); }
    m.cyl(0xe9f7c9, [0, 1.42, 0], [1, 1, .05], undefined, 30); m.parts[m.parts.length - 1][0].scale(1.15, 1, 1.55);
    m.cyl(0xff4f5e, [0, 1.45, 0], [.9, .9, .05], undefined, 30); m.parts[m.parts.length - 1][0].scale(1.15, 1, 1.55);
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; m.dot(0x33202a, [Math.sin(a) * .85, 1.49, Math.cos(a) * 1.18], [.05, .03, .09], [0, a, 0]); }
  },
  tub(m) {
    m.add(new T.SphereGeometry(1, 26, 12, 0, PI * 2, PI / 2, PI / 2), 0xf4fbff, [0, 1.4, 0], [0, 0, 0], [1.1, .95, 1.6]);
    m.ring(0xffffff, [0, 1.4, 0], [1.05, .1], [PI / 2, 0, 0], [1, 1.5, 1]);
    m.cyl(0x7fd6f5, [0, 1.38, 0], [1, 1, .04], undefined, 28); m.parts[m.parts.length - 1][0].scale(1, 1, 1.5);
    const f = [[.7, 1, .3], [-.75, .8, .28], [.8, .1, .26], [-.8, -.2, .32], [.65, -.9, .32], [-.5, -1.15, .34], [.1, -1.3, .3], [.3, 1.25, .28], [-.25, 1.3, .32]];
    for (const [x, z, r] of f) m.ball(0xffffff, [x, 1.48, z], r);
    m.cyl(0xffc12e, [0, 1.75, 1.6], [.07, .07, .6]).cyl(0xffc12e, [0, 2, 1.42], [.07, .07, .4], [PI / 2, 0, 0]);
    m.ball(0xffd93d, [-.55, 1.85, 1.05], [.24, .2, .28]).ball(0xffd93d, [-.55, 2.1, 1.15], .17).cone(0xff7d2e, [-.55, 2.08, 1.36], [.07, .16], [PI / 2, 0, 0]);
  },
};

function wheel(color) {
  const m = new Model(), r = [0, 0, PI / 2];
  m.cyl(0x352741, [0, 0, 0], [.42, .42, .32], r, 18).cyl(color, [0, 0, 0], [.25, .25, .36], r, 14);
  m.box(0xffffff, [0, 0, 0], [.38, .4, .09]).box(0xffffff, [0, 0, 0], [.38, .09, .4]);
  return m.mesh();
}

const HATS = [
  { id: 'none', name: 'Без неї', cost: 0 },
  { id: 'party', name: 'Ковпачок', cost: 30, make(m) { m.cone(0x3fb6e8, [0, .5, 0], [.36, .9], [0, 0, 0], 20).dot(0xffffff, [0, .97, 0], .13); for (const [x, y, z] of [[.2, .3, .15], [-.18, .35, .16], [0, .55, .14], [.1, .5, -.14], [-.15, .25, -.2]]) m.dot(0xffd23b, [x, y, z], .07); } },
  { id: 'wreath', name: 'Віночок', cost: 60, make(m) {
    m.ring(0x3f9d46, [0, .1, 0], [.56, .08], [PI / 2, 0, 0]);
    const cs = [0xff4d4d, 0xffd23b, 0xffffff, 0x4b8ff0, 0xff8fc0];
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, x = Math.sin(a) * .58, z = Math.cos(a) * .58; m.ball(cs[i % 5], [x, .16, z], .15); m.dot(i % 5 === 1 ? 0xb5651d : 0xffe27a, [x * 1.2, .2, z * 1.2], .06); }
    for (let i = 0; i < 4; i++) m.box([0xff4d4d, 0xffd23b, 0x4b8ff0, 0x3f9d46][i], [-.24 + i * .16, -.35, -.74], [.1, .95, .03], [.12, 0, (i - 1.5) * .1]);
  } },
  { id: 'cook', name: 'Кухар', cost: 100, make(m) { m.cyl(0xffffff, [0, .25, 0], [.42, .4, .5]); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; m.ball(0xffffff, [Math.sin(a) * .3, .65, Math.cos(a) * .3], .3); } m.ball(0xffffff, [0, .8, 0], .34); } },
  { id: 'cossack', name: 'Козак', cost: 150, make(m) { m.cyl(0x35283f, [0, .2, 0], [.58, .54, .42]).ball(0xe5343d, [0, .42, 0], [.52, .35, .52]).ball(0xe5343d, [.42, .32, -.18], [.2, .42, .2], [0, 0, .5]).dot(0xffcf2e, [.62, -.02, -.24], .12); } },
  { id: 'prop', name: 'Пропелер', cost: 220, make(m) { m.add(new T.SphereGeometry(.54, 20, 10, 0, PI * 2, 0, PI / 2), 0xff5a3c, [0, .05, 0]); m.ball(0x2f7fe0, [0, .1, .5], [.36, .06, .3]).cyl(0xffcf2e, [0, .66, 0], [.05, .05, .25]).box(0x37c871, [.3, .8, 0], [.55, .05, .18], [.3, 0, 0]).box(0xffcf2e, [-.3, .8, 0], [.55, .05, .18], [-.3, 0, 0]); } },
  { id: 'crown', name: 'Корона', cost: 300, make(m) { m.cyl(0xffc825, [0, .16, 0], [.5, .45, .3], undefined, 20); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, x = Math.sin(a) * .44, z = Math.cos(a) * .44; m.cone(0xffc825, [x, .45, z], [.15, .4]).dot([0xff3f6e, 0x3fb6e8][i % 2], [x * 1.12, .18, z * 1.12], .085).dot(0xffffff, [x, .67, z], .06); } } },
];

function makeKart(c, hat) {
  const g = new T.Group(), tilt = new T.Group(); g.add(tilt); g.rotation.order = 'YXZ';
  const car = new Model(); CARS[c.car](car); const carMesh = car.mesh(.035); tilt.add(carMesh);
  const cat = new T.Group(); cat.position.set(0, 1.45, -.25); tilt.add(cat);
  const body = catBody(c); cat.add(body);
  const head = new T.Group(); head.position.set(0, 1.12, .08); head.scale.setScalar(1.12); head.add(catHead(c)); cat.add(head);
  const tail = new T.Group(); tail.position.set(0, -.1, -.6); tail.add(catTail(c)); cat.add(tail);
  const h = HATS.find(x => x.id === hat);
  if (h && h.make) { const m = new Model(); h.make(m); const hm = m.mesh(.03); hm.position.set(0, .56, -.05); head.add(hm); }
  const wheels = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const w = wheel([0xffcf2e, 0xff5a3c, 0x3fb6e8][CATS.indexOf(c) % 3]); w.position.set(x * 1.05, .42, z * .95); g.add(w); wheels.push(w); }
  const bubble = new T.Mesh(new T.SphereGeometry(2.2, 24, 16), new T.MeshPhongMaterial({ color: 0x9be8ff, transparent: true, opacity: .28, shininess: 120, specular: 0xffffff, depthWrite: false }));
  bubble.position.y = 1.6; bubble.visible = false; g.add(bubble);
  const laser = new T.Mesh(new T.CircleGeometry(.45, 20), new T.MeshBasicMaterial({ color: 0xff1f3d })); laser.rotation.x = -PI / 2; laser.position.set(0, .15, 5); laser.visible = false; g.add(laser);
  return { g, tilt, cat, head, tail, wheels, bubble, laser };
}

// ---------- бонуси ----------
const ITEMS = {
  milk: { name: 'Молоко', make(m) { m.box(0xffffff, [0, 0, 0], [1, 1.3, 1]).box(0x3fa2ee, [0, -.25, 0], [1.02, .5, 1.02]).add(new T.CylinderGeometry(.1, .72, .5, 4), 0xffffff, [0, .88, 0], [0, PI / 4, 0]).box(0x3fa2ee, [0, 1.15, 0], [1, .22, .12]).dot(0xffffff, [0, -.28, .5], [.2, .15, .05]); for (const k of [-1, 0, 1]) m.dot(0xffffff, [k * .19, -.05 - Math.abs(k) * .05, .5], [.075, .09, .04]); } },
  yarn: { name: 'Клубок', make(m) { m.ball(0xf0456e, [0, 0, 0], .8); for (let i = 0; i < 7; i++) m.ring(i % 2 ? 0xff7d9c : 0xc92853, [0, 0, 0], [.8, .055], [i * .9, i * 1.7, i * .5]); m.ring(0xf0456e, [.75, -.7, .1], [.4, .06], [PI / 2, 0, 0], 1, 4); } },
  cuke: { name: 'Огірок', make(m) { m.ball(0x3f9d3c, [0, 0, 0], [.38, 1.05, .38], [0, 0, .7]); for (let i = 0; i < 14; i++) { const a = i * 2.4, y = -.75 + i * .11; m.dot(0x8fd35f, [Math.cos(a) * .37 * Math.sqrt(1 - y * y / 1.2) - y * .64, y * .76, Math.sin(a) * .37], .065); } m.cyl(0xc9a63e, [-.72, .86, 0], [.05, .08, .25], [0, 0, .7]); } },
  laser: { name: 'Лазер', make(m) { m.cyl(0x54607a, [-.1, -.1, 0], [.24, .24, 1.4], [0, 0, -.8]).cyl(0xd5dbe8, [.45, .43, 0], [.18, .26, .3], [0, 0, -.8]).dot(0xff1f3d, [-.05, .15, .2], .13).ball(0xff1f3d, [.8, .78, 0], .24).ring(0xff8d9b, [.8, .78, 0], [.38, .04]); } },
  bubble: { name: 'Бульбашка', make(m) { m.ball(0x8fe3ff, [0, 0, 0], .9).ball(0xffffff, [-.32, .4, .62], [.24, .16, .1], [0, 0, .7]).dot(0xffffff, [.35, -.35, .74], .09).ball(0x9ff0d8, [.85, .75, 0], .25); } },
};
const fishModel = () => { const m = new Model(); m.ball(0xffb21c, [0, 0, .1], [.2, .36, .62]).cone(0xff8a1c, [0, 0, -.68], [.38, .5], [PI / 2, 0, 0], 12, [.35, 1, 1]).cone(0xff8a1c, [0, .36, .05], [.2, .35], [-.5, 0, 0], 8, [.4, 1, 1]); for (const s of [-1, 1]) m.dot(0xffffff, [s * .15, .08, .42], .1).dot(0x2a1636, [s * .21, .08, .45], .055); return m; };
const giftModel = () => new Model().box(0xffcf2e, [0, 0, 0], 1.5).box(0xff4d7a, [0, 0, 0], [1.54, 1.54, .34]).box(0xff4d7a, [0, 0, 0], [.34, 1.54, 1.54]).ring(0xff4d7a, [.28, .95, 0], [.24, .09], [0, 0, .4]).ring(0xff4d7a, [-.28, .95, 0], [.24, .09], [0, 0, -.4]);
