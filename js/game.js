if (window.THREE) {
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DIFFS = [
  { id: 0, name: 'Веронічка', note: 'Котик сам тримається дороги. Для найменших, від 4 років.', speed: 23, ai: .955, assist: .85, laps: 2, mean: .12 },
  { id: 1, name: 'Котик', note: 'Легка допомога в поворотах і чесні суперники.', speed: 28, ai: .945, assist: .3, laps: 3, mean: .5 },
  { id: 2, name: 'Тигр', note: 'Без допомоги. Суперники швидкі й підступні.', speed: 33, ai: 1.0, assist: 0, laps: 3, mean: 1 },
];
const POINTS = [10, 7, 5, 3, 2, 1];
const SAVE = 'perehony-kotykiv-1';
const save = { fish: 0, hats: ['none'], hat: 'none', cat: 0, diff: 1, best: {}, cups: {}, mute: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch { }
save.cat = clamp(save.cat | 0, 0, 5); if (!DIFFS[save.diff]) save.diff = 1;
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { } };

// ---------- рендер ----------
const renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const cam = new T.PerspectiveCamera(60, 1, .3, 900);
let W = 1, H = 1, ratio = Math.min(devicePixelRatio || 1, 2), baseFov = 60;
function resize() { const c = $('game'); W = c.clientWidth || innerWidth || 1; H = c.clientHeight || innerHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; baseFov = clamp(2 * Math.atan(Math.tan(.52) / cam.aspect) * 180 / PI, 56, 78); }
addEventListener('resize', resize); resize();
document.body.classList.toggle('keys', matchMedia('(hover:hover) and (pointer:fine)').matches);

// іконки малює сам рушій із тих самих моделей
const icons = {};
function shoot(obj, { r = 1.6, y = 0, az = .6, el = .3, size = 160 } = {}) {
  const s = new T.Scene(), c = new T.PerspectiveCamera(30, 1, .1, 50), d = r / Math.tan(.26);
  s.add(obj, new T.HemisphereLight(0xffffff, 0xd8c0e8, 2.4)); const l = new T.DirectionalLight(0xffffff, 2.4); l.position.set(3, 5, 4); s.add(l);
  c.position.set(Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); c.lookAt(0, y, 0);
  renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(s, c); const u = renderer.domElement.toDataURL('image/png');
  obj.traverse(o => o.geometry?.dispose()); return u;
}
function makeIcons() {
  for (const k in ITEMS) { const m = new Model(); ITEMS[k].make(m); icons[k] = shoot(m.mesh(.05), { r: 1.55, az: .35 }); }
  icons.fish = shoot(fishModel().mesh(.04), { r: 1.05, az: 1.2, el: .2 }); icons.gift = shoot(giftModel().mesh(.05), { r: 1.6, az: .7, el: .4 });
  for (const h of HATS) if (h.make) { const m = new Model(); h.make(m); icons['hat-' + h.id] = shoot(m.mesh(.03), { r: .95, y: .3, az: .4, el: .25 }); }
  CATS.forEach((c, i) => { const k = makeKart(c, 'none'); k.head.position.set(0, 0, 0); icons['cat' + i] = shoot(k.head, { r: 1.45, y: .12, az: .35, el: .08 }); });
  resize(); document.querySelectorAll('[data-ico]').forEach(e => { e.src = icons[e.dataset.ico]; });
}

// ---------- частинки ----------
const puffs = (() => {
  const MAX = 420, geo = new T.IcosahedronGeometry(1, 1), mat = new T.MeshBasicMaterial(), mesh = new T.InstancedMesh(geo, mat, MAX), list = [], o = new T.Object3D(), c = new T.Color();
  mesh.frustumCulled = false; mesh.setColorAt(0, c);
  return { mesh, clear: () => { list.length = 0; },
    add(x, y, z, vx, vy, vz, size, life, color, g = 0) { if (list.length >= MAX) list.shift(); list.push({ x, y, z, vx, vy, vz, size, life, max: life, color, g }); },
    burst(p, n, colors, sp = 6, size = .3) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, u = Math.random(); this.add(p.x, p.y + 1, p.z, Math.sin(a) * sp * u, sp * (.4 + Math.random()), Math.cos(a) * sp * u, size * (.5 + Math.random()), .5 + Math.random() * .6, colors[i % colors.length], 14); } },
    update(dt) { let n = 0; for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.life -= dt; if (p.life <= 0) { list.splice(i, 1); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      for (const p of list) { const k = p.life / p.max; o.position.set(p.x, p.y, p.z); o.scale.setScalar(p.size * Math.min(1, k * 1.8)); o.updateMatrix(); mesh.setMatrixAt(n, o.matrix); mesh.setColorAt(n, c.setHex(p.color)); n++; }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; } };
})();

// ---------- стан ----------
let world = null, mode = 'boot', karts = [], me = null, shots = [], drops = [], race = null, cup = null, hero = null, podium = null, clock = 0, paused = false, lastTrack = 0;
const input = { l: false, r: false, down: false, last: 0 };
function loadWorld(i) {
  if (world && world.def === TRACKS[i]) return; clearRace(); if (world) { world.scene.remove(puffs.mesh); world.dispose(); }
  world = buildWorld(TRACKS[i]); world.scene.add(puffs.mesh); puffs.clear();
}
const freeKart = k => { world?.scene.remove(k.v.g); k.v.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
function clearRace() {
  karts.forEach(freeKart); karts = []; me = null; [...shots, ...drops].forEach(s => { world.scene.remove(s.m); s.m.traverse(o => o.geometry?.dispose()); }); shots = []; drops = [];
  if (hero) { freeKart(hero); hero = null; } if (podium) { world.scene.remove(podium); podium.traverse(o => o.geometry?.dispose()); podium = null; }
}
const screens = ['title', 'cats', 'tracks', 'hud', 'pause', 'results', 'help'];
const show = (...ids) => screens.forEach(s => { $(s).hidden = !ids.includes(s); });
function swipe(fn) { $('fade').classList.add('on'); setTimeout(() => { fn(); setTimeout(() => $('fade').classList.remove('on'), 60); }, calm ? 0 : 400); }

// ---------- меню ----------
function setHero(meow = true) {
  if (hero) freeKart(hero);
  hero = { v: makeKart(CATS[save.cat], save.hat), pop: 0, id: save.cat }; const p = world.path.at(24); hero.v.g.position.set(p.x, p.y, p.z); hero.y = p.y; hero.h = p.h; world.scene.add(hero.v.g);
  if (meow) Sound.meow(CATS[save.cat].pitch, 0, .4);
}
function toMenu(screen = 'title') { mode = 'menu'; paused = false; cup = null; loadWorld(lastTrack); clearRace(); puffs.clear(); setHero(false); show(screen); Sound.song(world.def.id, .92); if (screen === 'tracks') drawTracks(); if (screen === 'cats') drawCat(); }
function drawCat() {
  const c = CATS[save.cat]; $('cName').textContent = c.name; $('cLine').textContent = c.ride + '. ' + c.line; $('wallet').textContent = save.fish;
  $('cStats').innerHTML = ['Швидкість', 'Розгін', 'Спритність'].map((n, i) => `<span>${n}</span><i>${[1, 2, 3, 4, 5].map(k => `<b class="${k <= c.stats[i] ? 'on' : ''}"></b>`).join('')}</i>`).join('');
  $('hats').innerHTML = HATS.map(h => { const own = save.hats.includes(h.id); return `<button data-hat="${h.id}" class="${save.hat === h.id ? 'on' : ''} ${own ? '' : 'lock'}" aria-label="${h.name}"><img alt="" src="${icons['hat-' + h.id] || icons['cat' + save.cat]}">${own ? h.name : `<small><img alt="" src="${icons.fish}">${h.cost}</small>`}</button>`; }).join('');
}
const COL = { village: '#4f9e2f', winter: '#3f74d8', city: '#6a3fb5' };
const cupSvg = '<svg viewBox="0 0 62 54"><path d="M14 8 8 3l0 14 8 8M48 8l6-5v14l-8 8" fill="none" stroke="#b8321a" stroke-width="5" stroke-linejoin="round"/><path d="M14 7h34c0 18-6 27-17 28C20 34 14 25 14 7z" fill="#ff5a3c"/><path d="M27 33h8v9h-8zM19 42h24v7H19z" fill="#b8321a"/><circle cx="25" cy="17" r="3" fill="#3b1d4a"/><circle cx="37" cy="17" r="3" fill="#3b1d4a"/><path d="M27 24q4 4 8 0" stroke="#3b1d4a" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>';
const fmt = t => { const m = Math.floor(t / 60), s = (t % 60).toFixed(1).padStart(4, '0'); return `${m}:${s.replace('.', ',')}`; };
function plot(g, def, w, h, pad) {
  const p = (def.path ||= makePath(def)).P; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of p) { a = Math.min(a, -q.x); b = Math.max(b, -q.x); c = Math.min(c, -q.z); d = Math.max(d, -q.z); }
  const k = Math.min((w - pad * 2) / (b - a), (h - pad * 2) / (d - c)), ox = (w - (b - a) * k) / 2, oy = (h - (d - c) * k) / 2, f = (x, z) => [ox + (-x - a) * k, oy + (-z - c) * k];
  g.beginPath(); p.forEach((q, i) => { const [x, y] = f(q.x, q.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.lineJoin = 'round'; return f;
}
function drawTracks() {
  $('diffs').innerHTML = DIFFS.map(d => `<button data-diff="${d.id}" class="${save.diff === d.id ? 'on' : ''}">${d.name}</button>`).join(''); $('dNote').textContent = DIFFS[save.diff].note;
  const won = save.cups[save.diff];
  $('maps').innerHTML = `<button class="cup" data-go="cup">${cupSvg}<span>Котячий кубок<small>${won ? `Найкраще місце: ${won}` : 'Усі три траси поспіль'}</small></span></button>` + TRACKS.map((t, i) => { const b = save.best[t.id + save.diff]; return `<button data-go="${i}" style="background:${COL[t.id]}"><canvas width="156" height="108"></canvas><span>${t.name}<small>${t.line}</small></span><em>${b ? fmt(b) : ''}</em></button>`; }).join('');
  $('maps').querySelectorAll('canvas').forEach((c, i) => { const g = c.getContext('2d'); plot(g, TRACKS[i], 156, 108, 12); g.strokeStyle = '#fff'; g.lineWidth = 10; g.stroke(); });
}

// ---------- гонка ----------
function startRace(i) {
  lastTrack = i; loadWorld(i); clearRace(); puffs.clear();
  const D = DIFFS[save.diff], order = CATS.map((_, k) => k).filter(k => k !== save.cat).sort(() => Math.random() - .5); order.splice(4, 0, save.cat);
  const hats = HATS.map(h => h.id);
  karts = order.map((id, slot) => {
    const c = CATS[id], mine = id === save.cat, v = makeKart(c, mine ? save.hat : Math.random() < .55 ? hats[1 + Math.floor(Math.random() * (hats.length - 1))] : 'none');
    const prog = -(5 + slot * 4), lat = slot % 2 ? 3 : -3, p = world.path.at(prog, lat); world.scene.add(v.g);
    return { id, c, v, mine, x: p.x, z: p.z, y: p.y, air: 0, vy: 0, h: p.h, vd: p.h, sp: 0, st: 0, prog, lat, s: mod(prog, world.path.L), boost: 0, spin: 0, safe: 0, shield: 0, dizzy: 0, drift: 0, turnT: 0, dir: 0, fish: 0, item: null, itemT: 0, roll: 0, lane: (Math.random() - .5) * 1.2, laneT: 0, squash: 0, done: 0, rank: slot + 1, bumpT: 0,
      top: D.speed * (1 + (c.stats[0] - 3) * .012), acc: 1 + (c.stats[1] - 3) * .13, turn: 1.62 * (1 + (c.stats[2] - 3) * .06), skill: mine ? 1 : D.ai * (1.012 - slot * .008) };
  });
  me = karts.find(k => k.mine);
  race = { D, laps: D.laps, t: -3.9, over: 0, last: 4, lapSeen: 0, place: 0, shown: false };
  world.fish.concat(world.gifts).forEach(p => { p.off = 0; });
  mode = 'race'; paused = false; $('hud').classList.remove('party'); show('hud'); $('toast').textContent = ''; setItem(); $('hLap').textContent = `Коло 1 з ${race.laps}`; $('hFish').textContent = 0;
  Sound.song(world.def.id, 1); camSnap = true;
}
let toastT = 0;
function toast(s, t = 1.1) { const e = $('toast'); e.textContent = s; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); toastT = t; }
function setItem() { const i = me?.item, e = $('hItem'); e.hidden = !i; if (i) e.src = icons[i]; $('item').classList.toggle('full', !!i && !(me.roll > 0)); }
function give(k) {
  const first = k.rank === 1, last = k.rank >= 4, bag = first ? ['cuke', 'cuke', 'bubble', 'bubble', 'milk', 'yarn'] : last ? ['milk', 'milk', 'laser', 'laser', 'yarn', 'bubble'] : ['milk', 'yarn', 'yarn', 'cuke', 'bubble', 'laser'];
  k.item = bag[Math.floor(Math.random() * bag.length)]; k.roll = k.mine ? .8 : 0; k.itemT = 1.5 + Math.random() * 5; if (k.mine) { Sound.play('gift'); setItem(); }
}
function useItem(k) {
  if (!k.item || k.roll > 0 || k.spin > 0 || race.t < 0) return; const i = k.item; k.item = null; if (k.mine) { setItem(); }
  const near = k.mine || Math.abs(k.prog - me.prog) < 40;
  if (i === 'milk') { k.boost = Math.max(k.boost, 1.9); if (near) Sound.play('boost'); if (k.mine) toast('Молочний ривок!'); }
  if (i === 'bubble') { k.shield = 9; if (near) Sound.play('pop'); if (k.mine) toast('Бульбашка-захист!'); }
  if (i === 'cuke') { const m = new Model(); ITEMS.cuke.make(m); const mesh = m.mesh(.05); const p = world.path.at(k.s - 3.5, k.lat); mesh.position.set(p.x, p.y + .75, p.z); mesh.rotation.y = Math.random() * 6; world.scene.add(mesh); drops.push({ m: mesh, x: p.x, z: p.z, by: k, t: 0, y: p.y }); if (near) Sound.play('throw'); if (k.mine) toast('Огірок на дорозі!'); }
  if (i === 'yarn') { const m = new Model(); ITEMS.yarn.make(m); const mesh = m.mesh(.05); world.scene.add(mesh); let aim = null; for (const o of karts) if (o !== k && !o.done && o.prog > k.prog && o.prog - k.prog < 130 && (!aim || o.prog < aim.prog)) aim = o; shots.push({ m: mesh, prog: k.prog + 3, lat: k.lat, by: k, aim, t: 0 }); if (near) Sound.play('throw'); if (k.mine) toast('Лови клубок!'); }
  if (i === 'laser') { let n = 0; for (const o of karts) if (o !== k && o.prog > k.prog && !o.done) { if (o.shield > 0) { o.shield = 0; continue; } o.dizzy = o.mine ? 1.8 : 3.2; n++; } Sound.play('laser'); if (k.mine) toast(n ? 'Усі ловлять лазер!' : 'Лазер!'); else if (me.dizzy > 0) { toast('Ой, лазер!'); Sound.meow(me.c.pitch, 1); } }
}
function hit(k, how) {
  if (k.safe > 0 || k.done) return false; if (k.shield > 0) { k.shield = 0; k.safe = 1; puffs.burst(k, 14, [0x9be8ff, 0xffffff], 7, .28); if (k.mine) Sound.play('pop'); return false; }
  k.safe = 2.8; k.drift = 0; k.boost = 0;
  if (how === 'cuke') { k.vy = 13; k.air = Math.max(k.air, .05); k.sp *= .55; } else { k.spin = how === 'yarn' ? 1.1 : .75; k.sp *= .5; }
  const close = Math.abs(k.prog - me.prog) < 45; puffs.burst(k, 16, how === 'yarn' ? [0xf0456e, 0xff7d9c] : [0xffcf2e, 0xffffff], 7, .28);
  if (close) { Sound.play(how === 'cuke' ? 'boing' : 'bonk'); Sound.meow(k.c.pitch, 1, k.mine ? .55 : .25); } if (k.mine) toast(how === 'cuke' ? 'Огірок!!!' : how === 'yarn' ? 'Заплутався!' : 'Ой!'); return true;
}
function aim(k, look, lat) { const p = world.path.at(k.s + look, lat); return angD(Math.atan2(p.x - k.x, p.z - k.z) - k.h); }

function stepKart(k, dt) {
  const path = world.path, D = race.D, go = race.t >= 0;
  for (const f of ['boost', 'spin', 'safe', 'shield', 'dizzy', 'bumpT']) if (k[f] > 0) k[f] -= dt;
  if (k.roll > 0) { k.roll -= dt; if (k.mine) { const ks = Object.keys(ITEMS); $('hItem').src = icons[k.roll > 0 ? ks[Math.floor(k.roll * 14) % ks.length] : k.item]; if (k.roll <= 0) { setItem(); Sound.play('ready'); } } }
  const auto = !k.mine || k.done; let want, top = k.top * (1 + Math.min(k.fish, 10) * .005), brake = false;
  const here = path.at(k.s, 0, T1), off = angD(k.h - here.h);
  if (auto) {
    k.laneT -= dt; if (k.laneT <= 0) { k.lane = (Math.random() - .5) * 1.25; k.laneT = 1.5 + Math.random() * 3; }
    let lane = k.lane * path.hw * .8; if (k.safe <= 0) for (const h of world.hazards) { const d = wrapD(h.s - k.s, path.L); if (d > 0 && d < 16 && Math.abs(h.lat - k.lat) < 2.8) lane = h.lat > 0 ? h.lat - 5 : h.lat + 5; }
    want = clamp(-aim(k, 9 + k.sp * .3, lane) * 2.6, -1, 1);
    const gap = me.prog - k.prog; top *= k.done ? .75 : k.skill * (1 + clamp(gap / 130, -1, 1) * (gap > 0 ? .1 : .13));
    if (k.item && go && !k.done) { k.itemT -= dt; if (k.itemT <= 0) { const vsMe = (k.item === 'laser' || k.item === 'yarn') && me.prog > k.prog; if (!vsMe || Math.random() < D.mean) useItem(k); else k.itemT = 2; } }
  } else {
    want = input.l && input.r ? input.last : input.l ? -1 : input.r ? 1 : 0; brake = input.down;
    const help = clamp(-aim(k, 8 + k.sp * .32, k.lat * .55) * 2.4, -1, 1);
    if (!want) want = help * Math.max(D.assist, .0); else if (D.assist > .5 && Math.abs(k.lat) > path.hw * .62 && want * k.lat > 0) want *= .15;
    if (Math.abs(k.lat) > path.hw + 1 && D.assist > .2) want = lerp(want, help, .55);
  }
  if (k.dizzy > 0) { want = want * .5 + Math.sin(race.t * 7 + k.id) * .6; top *= .68; }
  if (k.boost > 0) top *= 1.42; else if (Math.abs(k.lat) > path.hw + .6 && k.air <= 0) top *= .62;
  if (k.spin > 0) { top *= .2; want = 0; } if (brake) top *= .3;
  if (!go) top = 0;
  k.sp += (top - k.sp) * Math.min(1, dt * (k.boost > 0 ? 4 : k.sp < top ? .95 * k.acc : brake ? 3 : 1.7));
  if (go && k.sp < 6 && k.spin <= 0 && !brake) k.sp += 12 * dt;
  k.st += (want - k.st) * Math.min(1, dt * 9);
  // занос: тримай поворот, збирай іскри, відпусти й отримай ривок
  if (!auto) {
    if (Math.abs(want) > .8 && k.sp > 14 && k.spin <= 0 && (input.l || input.r)) { if (k.dir !== Math.sign(want)) { k.dir = Math.sign(want); k.turnT = 0; } k.turnT += dt; k.drift = Math.max(0, k.turnT - .3); }
    else { if (k.drift > .65) { k.boost = Math.max(k.boost, k.drift > 1.35 ? 1.1 : .6); Sound.play('drift'); } k.drift = 0; k.turnT = 0; k.dir = 0; }
  }
  const grip = world.def.slip ? .8 : 1;
  k.h -= k.st * k.turn * (k.drift > 0 ? 1.12 : 1) * clamp(k.sp / 13) * dt;
  if (Math.abs(off) > 1.05) k.h -= off * Math.min(1, dt * 3.2); // котик ніколи не їде назад
  k.vd += angD(k.h - k.vd) * Math.min(1, dt * (k.drift > 0 ? 5 : 10) * grip);
  k.x += Math.sin(k.vd) * k.sp * dt; k.z += Math.cos(k.vd) * k.sp * dt;
  const l = path.locate(k.x, k.z, k.s), ds = wrapD(l.s - k.s, path.L), old = k.s; k.prog += ds; k.s = l.s; k.lat = l.lat;
  const lim = path.hw + 3.6; if (Math.abs(k.lat) > lim) { const q = path.at(k.s, Math.sign(k.lat) * lim, T1); k.x = q.x; k.z = q.z; k.lat = Math.sign(k.lat) * lim; const dd = angD(q.h - k.h); k.h += dd * Math.min(1, dt * 5); k.vd += angD(q.h - k.vd) * Math.min(1, dt * 8); k.sp *= 1 - .7 * dt; }
  const g = path.at(k.s, 0, T1); k.slope = g.slope; k.ground = g.y - .35 * clamp((Math.abs(k.lat) - path.hw - .8) / 1.5);
  // трамплін
  let lift = 0;
  for (const r of world.ramps) { const d = wrapD(k.s - r.s, path.L); if (Math.abs(k.lat) < r.w + .5 && k.air <= .01 + r.h) { if (d >= 0 && d < r.d) lift = d / r.d * r.h; const d0 = wrapD(old - r.s, path.L); if (d0 < r.d && d >= r.d && d < r.d + 6 && k.sp > 8) { k.air = r.h; k.vy = 8.5; k.boost = Math.max(k.boost, .5); if (k.mine) { toast('Мяу-у-у!'); Sound.play('boing'); Sound.meow(k.c.pitch, 0, .4); } } } }
  if (k.vy || k.air > lift) { k.vy -= 25 * dt; k.air += k.vy * dt; if (k.air <= lift) { k.air = lift; k.vy = 0; k.squash = 1; if (k.mine) Sound.play('tap'); for (let i = 0; i < 6; i++) puffs.add(k.x, k.ground + .2, k.z, (Math.random() - .5) * 7, 1.5, (Math.random() - .5) * 7, .35, .5, 0xffffff); } } else k.air = lift;
  k.y = k.ground + k.air;
  if (!go) return;
  const low = k.air < 1.6;
  for (const b of world.boosts) { const d = mod(k.s - b.s, path.L); if (low && d < b.e - b.s && Math.abs(k.lat - b.lat) < b.w) { if (k.boost < .8 && k.mine) Sound.play('boost'); k.boost = Math.max(k.boost, 1.1); } }
  for (const f of world.fish) if (f.off <= 0 && (f.x - k.x) ** 2 + (f.z - k.z) ** 2 < (k.mine ? 4.4 : 2.5) && k.air < 2.5) { f.off = 7; k.fish++; if (k.mine && !k.done) { Sound.play('fish'); $('hFish').textContent = k.fish; puffs.burst(f, 5, [0xffcf2e, 0xffffff], 4, .18); } }
  for (const f of world.gifts) if (f.off <= 0 && (f.x - k.x) ** 2 + (f.z - k.z) ** 2 < 4.6 && k.air < 2.5) { f.off = 4; puffs.burst(f, 9, [0xffcf2e, 0xff4d7a, 0xffffff], 6, .25); if (!k.item && !k.done) give(k); }
  for (const h of world.hazards) if (low && Math.abs(wrapD(h.s - k.s, path.L)) < 1.9 && Math.abs(h.lat - k.lat) < 2 && k.safe <= 0) { h.hop = 1; if (hit(k, 'bump') && k.mine && world.def.hazard === 'goose') Sound.play('honk'); }
  if (!k.done && k.prog >= race.laps * path.L) { k.done = race.t; if (k.mine) finish(); }
}
const T1 = {};
function bumpAll() {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) { const a = karts[i], b = karts[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d < 2.5 && d > .001 && Math.abs(a.y - b.y) < 1.8) { const p = (2.5 - d) / 2, nx = dx / d, nz = dz / d; a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p; if ((a.mine || b.mine) && me.bumpT <= 0 && race.t > 0) { Sound.play('tap'); me.bumpT = .5; } } }
}
function stepThings(dt) {
  const path = world.path;
  shots = shots.filter(s => { s.t += dt; s.prog += (race.D.speed * 1.75) * dt; if (s.aim) { s.lat += clamp(s.aim.lat - s.lat, -14 * dt, 14 * dt); } const p = path.at(s.prog, s.lat); s.m.position.set(p.x, p.y + .85, p.z); s.m.rotation.set(s.t * 14, p.h, 0, 'YXZ'); puffs.add(p.x, p.y + .4, p.z, 0, .5, 0, .16, .4, 0xff7d9c);
    let end = s.t > 4; for (const k of karts) if (k !== s.by && Math.abs(k.prog - s.prog) < 2.4 && Math.abs(k.lat - s.lat) < 2 && k.air < 3) { hit(k, 'yarn'); end = true; break; } if (end) { world.scene.remove(s.m); s.m.traverse(o => o.geometry?.dispose()); } return !end; });
  drops = drops.filter(d => { d.t += dt; let end = d.t > 45; d.m.position.y = d.y + .75 + Math.abs(Math.sin(d.t * 5)) * .15; for (const k of karts) if ((k !== d.by || d.t > 1.5) && (k.x - d.x) ** 2 + (k.z - d.z) ** 2 < 4 && k.air < 1.4) { hit(k, 'cuke'); end = true; break; } if (end) { world.scene.remove(d.m); d.m.traverse(o => o.geometry?.dispose()); } return !end; });
}
const ranking = () => [...karts].sort((a, b) => (a.done && b.done) ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog);
function finish() {
  race.over = .01; ranking().forEach((k, i) => { k.rank = i + 1; }); toast(me.rank === 1 ? 'Перемога!' : 'Фініш!', 3); Sound.play('win'); Sound.meow(me.c.pitch, 0, .5); $('item').classList.remove('full'); me.item = null; $('hItem').hidden = true;
  save.fish += me.fish; const key = world.def.id + save.diff; race.record = !save.best[key] || me.done < save.best[key]; if (race.record) save.best[key] = me.done; store();
}
function results() {
  race.shown = true; const r = ranking(), n = me.rank; if (cup) r.forEach((k, i) => { cup.pts[k.id] += POINTS[i]; });
  $('rTitle').textContent = ['Перше місце!', 'Друге місце!', 'Третє місце!', 'Четверте місце', 'П’яте місце', 'Шосте місце'][n - 1];
  $('rLine').textContent = `Час ${fmt(me.done)}${race.record ? ', новий рекорд' : ''}. Спіймано рибок: ${me.fish}.`;
  const rows = cup ? [...karts].sort((a, b) => cup.pts[b.id] - cup.pts[a.id]) : r;
  $('rList').innerHTML = rows.map((k, i) => `<div class="${k.mine ? 'me' : ''}"><span>${i + 1}</span><img alt="" src="${icons['cat' + k.id]}"><span>${k.c.name}</span><span>${cup ? `${cup.pts[k.id]} (+${POINTS[r.indexOf(k)]})` : k.done ? fmt(k.done) : 'ще їде'}</span></div>`).join('');
  const lastRace = cup && cup.i === 2; $('rNext').textContent = cup ? (lastRace ? 'На п’єдестал!' : 'Наступна траса') : 'Наступна траса'; $('rAgain').hidden = !!cup; show('results');
}
function showPodium() {
  const order = Object.keys(cup.pts).map(Number).sort((a, b) => cup.pts[b] - cup.pts[a]), place = order.indexOf(save.cat) + 1;
  clearRace(); puffs.clear(); mode = 'podium'; podium = new T.Group(); const p = world.path.at(24); podium.position.set(p.x, p.y, p.z); podium.rotation.y = p.h; podium.cats = [];
  const m = new Model(); [[0, 3, 0xffcf2e], [-4.6, 2, 0xcfd8e6], [4.6, 1.2, 0xe2965a]].forEach(([x, h, c], i) => { m.box(c, [x, h / 2, 0], [4.4, h, 4.4]).box(0xffffff, [x, h - .15, 0], [4.6, .3, 4.6]); const k = makeKart(CATS[order[i]], order[i] === save.cat ? save.hat : ['crown', 'party', 'wreath'][i]); k.g.position.set(x, h, 0); podium.add(k.g); podium.cats.push(k); });
  podium.add(m.mesh(.05)); world.scene.add(podium);
  const bonus = [40, 25, 15, 10, 5, 5][place - 1]; save.fish += bonus; save.cups[save.diff] = Math.min(save.cups[save.diff] || 9, place); store();
  toast(place === 1 ? 'Кубок твій!' : place <= 3 ? 'Ти на п’єдесталі!' : 'Гарна гонка!', 1e9); Sound.play('win'); cup = null; show('hud'); podium.hud = true; $('hud').classList.add('party');
  podiumEnd = clock + 7; podiumText = place === 1 ? `Ти чемпіон! Подарунок: ${bonus} рибок.` : `Твоє місце в кубку: ${place}. Подарунок: ${bonus} рибок.`;
}
let podiumEnd = 0, podiumText = '';

// ---------- вигляд ----------
function animateKart(v, dt, t, o) {
  v.wheels.forEach((w, i) => { w.rotation.order = 'YXZ'; w.rotation.x += o.sp * dt / .42; w.rotation.y = i < 2 ? -o.st * .4 : 0; });
  v.head.rotation.y += ((-o.st * .45 + (o.look || 0)) - v.head.rotation.y) * Math.min(1, dt * 8); v.head.rotation.z = o.st * .12 + Math.sin(t * 5 + o.ph) * .03; v.head.position.y = 1.12 + Math.sin(t * 11 + o.ph) * .02 * Math.min(1, o.sp / 10 + .4);
  v.tail.rotation.z = Math.sin(t * (o.sp > 5 ? 9 : 3.4) + o.ph) * .38; v.tail.rotation.x = -.15 - Math.min(.5, o.sp * .014);
  v.tilt.rotation.z = o.st * .09; v.tilt.position.y = Math.sin(t * 23 + o.ph) * .02;
}
function drawKart(k, dt) {
  const v = k.v; v.g.position.set(k.x, k.y, k.z); k.dv = lerp(k.dv || 0, k.drift > 0 ? -k.dir * .32 : 0, Math.min(1, dt * 7)); k.pit = lerp(k.pit || 0, k.air > .2 && k.vy ? -k.vy * .025 : -Math.atan(k.slope || 0) - (k.boost > 0 ? .07 : 0), Math.min(1, dt * 8));
  v.g.rotation.set(k.pit, k.h + k.dv + (k.spin > 0 ? k.spin * 9 : 0), 0); k.squash = Math.max(0, k.squash - dt * 4); const q = Math.sin(k.squash * PI) * .16; v.g.scale.set(1 + q, 1 - q, 1 + q);
  animateKart(v, dt, clock, { sp: k.sp, st: k.st, ph: k.id * 2, look: k.done && k.mine ? 0 : 0 });
  v.bubble.visible = k.shield > 0 && (k.shield > 2 || Math.sin(clock * 14) > 0); if (v.bubble.visible) v.bubble.scale.setScalar(1 + Math.sin(clock * 5) * .03);
  v.laser.visible = k.dizzy > 0; if (v.laser.visible) { v.laser.position.x = Math.sin(clock * 9) * 2.4; v.laser.position.z = 5.5 + Math.cos(clock * 6); }
  const bx = k.x - Math.sin(k.h) * 1.6, bz = k.z - Math.cos(k.h) * 1.6;
  if (k.boost > 0) for (let i = 0; i < 2; i++) puffs.add(bx + (Math.random() - .5), k.y + .6, bz + (Math.random() - .5), 0, 1 + Math.random() * 2, 0, .14 + Math.random() * .17, .38, [0xffffff, 0xffcf2e, 0xff8a1c][Math.floor(Math.random() * 3)]);
  else if (k.air < .05 && k.sp > 8 && Math.random() < (Math.abs(k.lat) > world.path.hw ? .8 : .22)) puffs.add(bx, k.y + .2, bz, (Math.random() - .5) * 2, 1.2, (Math.random() - .5) * 2, .28, .5, world.def.ground[Math.abs(k.lat) > world.path.hw ? 0 : 2]);
  if (k.drift > .25) { const c = k.drift > 1.35 ? 0xff7a1c : k.drift > .65 ? 0x4fd0ff : 0xffffff; for (const s of [-1, 1]) puffs.add(bx + Math.cos(k.h) * s, k.y + .25, bz - Math.sin(k.h) * s, (Math.random() - .5) * 5, 2 + Math.random() * 3, (Math.random() - .5) * 5, .16, .3, c, 9); }
}
const look = new T.Vector3(), eye = new T.Vector3(), camAt = new T.Vector3(); let camSnap = true, fovNow = 60, camH = 0;
function placeCam(dt) {
  let fov = baseFov; const portrait = W < H;
  if (mode === 'race' && me) {
    const g = me.ground ?? me.y; if (camSnap) camH = me.vd; camH += angD(me.vd - camH) * Math.min(1, dt * 5.5);
    const intro = clamp((-race.t - .9) / 3), end = race.over > 0 ? smooth(0, 1.6, race.over) : 0, sw = intro * intro * 2.6 + end * 2.7 + (end ? race.over * .12 : 0), back = lerp(portrait ? 9.4 : 8.6, 7.5, Math.max(end, intro)), up = lerp(portrait ? 5.5 : 4.5, 3, Math.max(end, intro)) + me.air * .55;
    const h = camH + sw; eye.set(me.x - Math.sin(h) * back, g + up, me.z - Math.cos(h) * back); const f = lerp(5, 0, Math.max(end, intro)); look.set(me.x + Math.sin(camH) * f, g + 1.9 + me.air * .7, me.z + Math.cos(camH) * f);
    if (!calm) fov += me.boost > 0 ? 11 : 0; cam.clearViewOffset();
  } else if (mode === 'podium' && podium) { const a = podium.rotation.y + Math.sin(clock * .5) * .4, d = portrait ? 19 : 14; eye.set(podium.position.x + Math.sin(a) * d, podium.position.y + 5, podium.position.z + Math.cos(a) * d); look.copy(podium.position).y += 3.4; cam.clearViewOffset(); }
  else if (hero) {
    const t = !$('title').hidden, a = hero.h + (t ? .55 + (calm ? 0 : Math.sin(clock * .25) * .35) : .45), d = t ? (portrait ? 9 : 9.5) : (portrait ? 8 : 9.5); fov = portrait ? 56 : 45;
    eye.set(hero.v.g.position.x + Math.sin(a) * d, hero.y + (t ? 2.2 : 2.8), hero.v.g.position.z + Math.cos(a) * d); look.set(hero.v.g.position.x, hero.y + 1.7, hero.v.g.position.z);
    const land = W >= 640 && W > H, dx = t ? (land ? -W * .2 : 0) : land ? W * .23 : 0, dy = t ? 0 : land ? 0 : H * .23; dx || dy ? cam.setViewOffset(W, H, dx, dy, W, H) : cam.clearViewOffset();
  }
  if (camSnap) { cam.position.copy(eye); camAt.copy(look); fovNow = fov; camSnap = false; } else { const k = Math.min(1, dt * (mode === 'race' ? 14 : 5)); cam.position.lerp(eye, k); camAt.lerp(look, k); fovNow += (fov - fovNow) * Math.min(1, dt * 5); }
  cam.lookAt(camAt); cam.fov = fovNow; cam.updateProjectionMatrix();
}
let mini = null;
function drawMini() {
  const g = $('mini').getContext('2d'); g.clearRect(0, 0, 224, 184);
  if (mini?.def !== world.def) { const c = document.createElement('canvas'); c.width = 224; c.height = 184; const q = c.getContext('2d'), f = plot(q, world.def, 224, 184, 20); q.strokeStyle = 'rgba(59,29,74,.75)'; q.lineWidth = 20; q.stroke(); q.strokeStyle = '#fff'; q.lineWidth = 10; q.stroke(); mini = { def: world.def, c, f }; }
  g.drawImage(mini.c, 0, 0); for (const k of [...karts.filter(k => !k.mine), me]) { const [x, y] = mini.f(k.x, k.z); g.beginPath(); g.arc(x, y, k.mine ? 14 : 9, 0, 7); g.fillStyle = k.mine ? '#ff5a3c' : '#' + new T.Color(k.c.fur).getHexString(); g.fill(); g.lineWidth = 4; g.strokeStyle = k.mine ? '#fff' : '#3b1d4a'; g.stroke(); }
}

// ---------- головний цикл ----------
let prev = 0, slow = 0, frames = 0, spent = 0; const focus = new T.Vector3();
function tick(dt, draw = true) {
  clock += dt;
  if (mode === 'race') {
    const was = race.t; race.t += dt;
    const c = Math.ceil(-race.t); if (race.t < 0 && c < race.last && c <= 3) { race.last = c; toast(String(c), .8); Sound.play('tick'); }
    if (was < 0 && race.t >= 0) { toast('Мур-р-р!', 1); Sound.play('go'); }
    const n = Math.max(1, Math.ceil(dt / .0168)), h = dt / n; for (let i = 0; i < n; i++) { for (const k of karts) stepKart(k, h); bumpAll(); }
    stepThings(dt); ranking().forEach((k, i) => { k.rank = i + 1; });
    if (!me.done) { const lap = clamp(Math.floor(me.prog / world.path.L), 0, race.laps - 1); if (lap > race.lapSeen) { race.lapSeen = lap; $('hLap').textContent = `Коло ${lap + 1} з ${race.laps}`; const fin = lap === race.laps - 1; toast(fin ? 'Останнє коло!' : `Коло ${lap + 1}`, 1.4); Sound.play('ready'); if (fin) Sound.tempo(1.14); } if (me.rank !== race.place) { race.place = me.rank; $('hPlace').textContent = me.rank; } }
    if (race.over > 0) { race.over += dt; if (race.over < 3.5 && Math.random() < .5) puffs.add(me.x + (Math.random() - .5) * 9, me.y + 7, me.z + (Math.random() - .5) * 9, 0, -2, 0, .2, 1.6, [0xffcf2e, 0xff5a3c, 0x3fb6e8, 0xff8fc0][Math.floor(Math.random() * 4)], 4); if (race.over > 3.4 && !race.shown) results(); }
    for (const k of karts) drawKart(k, dt); drawMini(); focus.set(me.x, me.y, me.z); Sound.engine(me.sp / race.D.speed, !race.shown);
  } else {
    Sound.engine(0, false);
    if (hero) { hero.pop = Math.min(1, hero.pop + dt * 2.6); const b = hero.pop, e = 1 + 2.7 * (b - 1) ** 3 + 1.7 * (b - 1) ** 2; hero.v.g.scale.setScalar(Math.max(.01, e)); hero.v.g.rotation.y = hero.h; animateKart(hero.v, dt, clock, { sp: 0, st: Math.sin(clock * .7) * .35, ph: 0, look: .35 }); focus.copy(hero.v.g.position); }
    if (mode === 'podium') { podium.cats.forEach((v, i) => { v.g.position.y = [3, 2, 1.2][i] + Math.abs(Math.sin(clock * (4 - i * .6) + i)) * (.9 - i * .25); v.g.rotation.y = Math.sin(clock * 2 + i) * .3; animateKart(v, dt, clock, { sp: 0, st: Math.sin(clock * 3 + i) * .5, ph: i }); }); focus.copy(podium.position); if (Math.random() < .7) puffs.add(focus.x + (Math.random() - .5) * 16, focus.y + 11, focus.z + (Math.random() - .5) * 12, 0, -1, 0, .24, 2.4, [0xffcf2e, 0xff5a3c, 0x3fb6e8, 0xff8fc0, 0xffffff][Math.floor(Math.random() * 5)], 3);
      if (clock > podiumEnd && $('results').hidden) { $('rTitle').textContent = 'Кубок завершено'; $('rLine').textContent = podiumText; $('rList').innerHTML = ''; $('rNext').textContent = 'До шапок'; $('rAgain').hidden = true; show('results'); toastT = 0; } }
  }
  if (world.def.snow) for (let i = 0; i < 2; i++) puffs.add(focus.x + (Math.random() - .5) * 50, focus.y + 14 + Math.random() * 5, focus.z + (Math.random() - .5) * 50, 1.5, -5, 0, .13, 3, 0xffffff);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').textContent = ''; }
  world.update(dt, focus); puffs.update(dt); placeCam(dt); if (draw) renderer.render(world.scene, cam);
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; if (paused || !world) return;
  const dt = clamp(raw, .001, .1);
  // якщо пристрій не встигає, зменшуємо роздільність, а потім вимикаємо тіні
  if (raw < .25) { spent += raw; if (++frames >= 70) { const f = spent / frames; frames = 0; spent = 0; slow = f > .0225 ? slow + 1 : 0; if (slow >= 2) { slow = 0; if (ratio > 1) { ratio = Math.max(1, ratio - .35); resize(); } else if (world.sun.castShadow) world.sun.castShadow = false; } } }
  tick(dt);
}

// ---------- керування ----------
function pads() {
  const held = new Map(), upd = () => { input.l = [...held.values()].includes('l') || keys.has('l'); input.r = [...held.values()].includes('r') || keys.has('r'); input.down = keys.has('d'); $('left').classList.toggle('on', input.l); $('right').classList.toggle('on', input.r); }, keys = new Set();
  // повертає вся ліва або права половина екрана, а не лише кружечок
  const hud = $('hud'), side = e => e.clientX < W / 2 ? 'l' : 'r'; hud.style.pointerEvents = 'auto';
  hud.addEventListener('pointerdown', e => { Sound.init(); if (e.target.closest('button')) return; if (e.pointerType === 'mouse' && document.body.classList.contains('keys')) return; if (e.pointerType !== 'mouse') document.body.classList.remove('keys'); held.set(e.pointerId, side(e)); input.last = side(e) === 'l' ? -1 : 1; upd(); });
  hud.addEventListener('pointermove', e => { if (held.has(e.pointerId) && held.get(e.pointerId) !== side(e)) { held.set(e.pointerId, side(e)); upd(); } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (held.delete(e.pointerId)) upd(); });
  hud.addEventListener('touchstart', e => { if (!e.target.closest('button')) e.preventDefault(); }, { passive: false });
  const map = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'd', KeyS: 'd' };
  addEventListener('keydown', e => {
    if (mode !== 'race') { if (!$('cats').hidden && e.code === 'ArrowLeft') pick(-1); if (!$('cats').hidden && e.code === 'ArrowRight') pick(1); return; }
    if (map[e.code]) { document.body.classList.add('keys'); keys.add(map[e.code]); if (map[e.code] !== 'd') input.last = map[e.code] === 'l' ? -1 : 1; upd(); e.preventDefault(); }
    if ((e.code === 'Space' || e.code === 'ArrowUp') && !paused && !race.shown) { e.preventDefault(); if (!e.repeat && !me.done) useItem(me); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) pause(!paused);
  });
  addEventListener('keyup', e => { if (map[e.code]) { keys.delete(map[e.code]); upd(); } });
  addEventListener('blur', () => { keys.clear(); held.clear(); upd(); });
}
function pause(on) { if (mode !== 'race' || race.over) return; paused = on; on ? show('hud', 'pause') : show('hud'); Sound.sleep(on); }
function pick(d) { save.cat = mod(save.cat + d, 6); store(); setHero(); drawCat(); }
const tap = (id, fn) => $(id).addEventListener('click', () => { Sound.init(); Sound.play('tap'); fn(); });
function soundLabels() { $('bSound').textContent = $('pSound').textContent = save.mute ? 'Звук: немає' : 'Звук: є'; Sound.mute(save.mute); }
function wire() {
  pads(); soundLabels(); const snd = () => { save.mute = !save.mute; store(); soundLabels(); };
  tap('bPlay', () => { show('cats'); drawCat(); Sound.meow(CATS[save.cat].pitch); }); tap('bSound', snd); tap('pSound', snd);
  tap('bHelp', () => show('title', 'help')); tap('hOk', () => show('title'));
  tap('cBack', () => show('title')); tap('cPrev', () => pick(-1)); tap('cNext', () => pick(1)); tap('bCat', () => { show('tracks'); drawTracks(); }); tap('tBack', () => { show('cats'); drawCat(); });
  $('hats').addEventListener('click', e => { const b = e.target.closest('[data-hat]'); if (!b) return; Sound.init(); const h = HATS.find(x => x.id === b.dataset.hat);
    if (!save.hats.includes(h.id)) { if (save.fish < h.cost) { Sound.play('no'); $('cLine').textContent = `Ще треба рибок: ${h.cost - save.fish}. Збирай їх на трасі!`; return; } save.fish -= h.cost; save.hats.push(h.id); Sound.play('win'); } else Sound.play('tap');
    save.hat = h.id; store(); const x = $('hats').scrollLeft; setHero(); drawCat(); $('hats').scrollLeft = x; });
  $('diffs').addEventListener('click', e => { const b = e.target.closest('[data-diff]'); if (b) { Sound.play('tap'); save.diff = +b.dataset.diff; store(); drawTracks(); } });
  $('maps').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; Sound.init(); Sound.play('gift'); if (b.dataset.go === 'cup') { cup = { i: 0, pts: [0, 0, 0, 0, 0, 0] }; swipe(() => startRace(0)); } else { cup = null; swipe(() => startRace(+b.dataset.go)); } });
  $('item').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'race' && !me.done) useItem(me); });
  tap('bPause', () => pause(true)); tap('pGo', () => pause(false)); tap('pExit', () => { Sound.sleep(false); swipe(() => { camSnap = true; toMenu(); }); }); tap('pAgain', () => { Sound.sleep(false); swipe(() => startRace(lastTrack)); });
  tap('rAgain', () => swipe(() => startRace(lastTrack))); tap('rMenu', () => swipe(() => { camSnap = true; toastOff(); toMenu(); }));
  tap('rNext', () => swipe(() => { toastOff(); if (mode === 'podium') { camSnap = true; toMenu('cats'); } else if (cup) { if (cup.i === 2) { camSnap = true; showPodium(); } else startRace(++cup.i); } else startRace((lastTrack + 1) % 3); }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'race' && !race.over) pause(true); else Sound.sleep(true); } else if (!paused) Sound.sleep(false); });
  for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, e => e.preventDefault());
  $('helpList').innerHTML = [['fish', 'Рибка', 'трохи пришвидшує, а потім її можна обміняти на шапку.'], ['gift', 'Подарунок', 'ховає випадковий бонус.'], ['milk', 'Молоко', 'довгий ривок уперед.'], ['yarn', 'Клубок', 'сам котиться до суперника попереду.'], ['cuke', 'Огірок', 'лишається на дорозі й лякає котів до стрибка.'], ['laser', 'Лазер', 'усі попереду ганяються за червоною цяткою.'], ['bubble', 'Бульбашка', 'захищає від однієї пастки.']].map(([i, a, b]) => `<div><img alt="" src="${icons[i]}"><span><b>${a}</b>: ${b}</span></div>`).join('');
}
const toastOff = () => { toastT = 0; $('toast').textContent = ''; };
window.catRace = { get state() { return { mode, race, me, karts, world, cup, info: renderer.info.render, ratio }; }, tick, tickFast: dt => tick(dt, false), startRace, showPodium, save, setCup: c => { cup = c; } };

// нова версія сторінки не губить розпочатий кубок
window?.hot?.snapshot?.(() => ({ cup: mode === 'race' && !race.shown ? cup : null }));
const start = data => setTimeout(() => { makeIcons(); wire(); camSnap = true; if (data?.cup) { toMenu(); cup = data.cup; startRace(cup.i); } else toMenu(); $('boot').remove(); requestAnimationFrame(t => { prev = t; frame(t); }); }, 60);
const go = () => { const f = document.fonts?.load ? Promise.race([document.fonts.load('800 60px "Shantell Sans"', 'Мур'), new Promise(r => setTimeout(r, 1800))]) : Promise.resolve(); f.catch(() => { }).then(() => window?.hot?.ready ? window.hot.ready(start) : start(window?.hot?.data)); };
go();
}
