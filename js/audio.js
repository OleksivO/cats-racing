// Увесь звук синтезується на льоту: музика, няв, муркотіння двигуна.
const Sound = (() => {
  let ac, master, music, fx, engine, noiseBuf, muted = false, song = null, step = 0, next = 0, fast = 1;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const freq = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (m[3] - 4) * 12 - 9) / 12); };
  const seq = str => { const ev = []; let t = 0; for (const x of str.trim().split(/\s+/)) { if (x === '|') continue; const [n, d] = x.split(':'); if (n !== 'R') ev.push([t, n, +d]); t += +d; } return { ev, len: t }; };
  const SONGS = {
    village: { bpm: 126, div: 2, wave: 'square', bar: 8,
      lead: seq('D5:1 D5:1 E5:1 F5:1 G5:1 F5:1 E5:1 D5:1 | A5:2 A5:2 A5:1 G5:1 F5:1 E5:1 | F5:1 F5:1 G5:1 F5:1 E5:1 D5:1 C5:1 E5:1 | D5:2 A4:2 D5:3 R:1 | F5:1 F5:1 G5:1 A5:1 Bb5:1 A5:1 G5:1 F5:1 | A5:2 C6:2 A5:3 G5:1 | F5:1 A5:1 G5:1 F5:1 E5:1 G5:1 F5:1 E5:1 | D5:1 D5:1 D5:2 D5:2 R:2'),
      chords: [['D3', 'F4', 'A4'], ['D3', 'F4', 'A4'], ['A2', 'E4', 'G4'], ['D3', 'F4', 'A4'], ['Bb2', 'D4', 'F4'], ['F3', 'A4', 'C5'], ['A2', 'E4', 'G4'], ['D3', 'F4', 'A4']] },
    // «Щедрик» Миколи Леонтовича, суспільне надбання
    winter: { bpm: 168, div: 2, wave: 'triangle', bar: 6, bells: 1,
      lead: seq('Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | Bb5:2 A5:1 Bb5:1 G5:2 | D6:2 C6:1 D6:1 Bb5:2 | D6:2 C6:1 D6:1 Bb5:2 | D6:2 C6:1 D6:1 Bb5:2 | D6:2 C6:1 D6:1 Bb5:2 | D5:1 E5:1 F#5:1 G5:1 A5:1 Bb5:1 | A5:2 G5:4 | D5:1 E5:1 F#5:1 G5:1 A5:1 Bb5:1 | A5:2 G5:4'),
      chords: [['G3', 'D4'], ['F3', 'D4'], ['Eb3', 'Bb3'], ['D3', 'Bb3'], ['G3', 'D4'], ['F3', 'D4'], ['Eb3', 'Bb3'], ['D3', 'Bb3'], ['G3', 'G4'], ['F3', 'F4'], ['Eb3', 'G4'], ['D3', 'F#4'], ['D3', 'A4'], ['G3', 'D4'], ['D3', 'A4'], ['G3', 'D4']] },
    city: { bpm: 112, div: 2, wave: 'sawtooth', bar: 8, swing: .16,
      lead: seq('C5:1 R:1 Eb5:1 F5:2 F#5:1 G5:2 | R:1 Bb5:1 G5:1 F5:2 Eb5:1 C5:2 | C5:1 R:1 Eb5:1 F5:2 F#5:1 G5:2 | C6:2 Bb5:1 G5:2 F5:1 G5:2 | Ab5:1 R:1 G5:1 F5:2 Eb5:1 F5:2 | G5:1 R:1 F5:1 Eb5:2 D5:1 Eb5:2 | D5:1 Eb5:1 F5:1 G5:2 B4:1 D5:2 | C5:3 R:1 G5:1 C5:1 R:2'),
      chords: [['C3', 'Eb4', 'G4'], ['C3', 'Eb4', 'Bb4'], ['C3', 'Eb4', 'G4'], ['C3', 'Eb4', 'Bb4'], ['F2', 'Ab4', 'C5'], ['C3', 'Eb4', 'G4'], ['G2', 'F4', 'B4'], ['C3', 'Eb4', 'G4']] },
  };
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); ac.resume?.().catch(() => {});
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = muted ? 0 : .8; master.connect(comp);
    music = ac.createGain(); music.gain.value = .3; music.connect(master);
    fx = ac.createGain(); fx.gain.value = .7; fx.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // двигун муркоче: низька пила, яку «смикає» повільний генератор
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = 52; f.type = 'lowpass'; f.frequency.value = 260; l.type = 'sine'; l.frequency.value = 22; lg.gain.value = .5; am.gain.value = .5; g.gain.value = 0;
    l.connect(lg).connect(am.gain); o.connect(f).connect(am).connect(g).connect(fx); o.start(); l.start(); engine = { o, f, g, l };
    setInterval(schedule, 60);
  }
  function tone(f, t, d, type, vol, out = music, f2, att = .008) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .03);
  }
  function hiss(t, d, vol, hz, type = 'highpass', out = music, hz2) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(hz, t); if (hz2) f.frequency.exponentialRampToValueAtTime(hz2, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .02);
  }
  function schedule() {
    if (!song || ac.state !== 'running') return;
    const S = SONGS[song], dt = 60 / (S.bpm * fast) / S.div;
    if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const st = step % S.lead.len, inBar = st % S.bar, ch = S.chords[Math.floor(st / S.bar) % S.chords.length], t = next + (S.swing && st % 2 ? dt * S.swing * 2 : 0);
      for (const [at, n, d] of S.lead.ev) if (at === st) { const f = freq(n); tone(f, t, d * dt * (S.bells ? 1.8 : .95), S.wave, S.bells ? .3 : .13); if (S.bells) tone(f * 2, t, dt * 1.6, 'sine', .12); else tone(f * 1.004, t, d * dt * .9, 'triangle', .16); }
      if (S.bar === 6) { if (inBar === 0) { tone(freq(ch[0]), t, dt * 5, 'triangle', .34); tone(freq(ch[1]), t, dt * 5, 'triangle', .14); } if (inBar % 2 === 0) hiss(t, .06, .1, 8000); if (inBar === 0) tone(130, t, .13, 'sine', .4, music, 50); }
      else { if (inBar % 4 === 0) { tone(freq(ch[0]) * (inBar === 4 && !S.swing ? .75 : 1), t, dt * 1.7, 'triangle', .42); tone(140, t, .14, 'sine', .5, music, 45); } if (inBar % 4 === 2) { for (const n of ch.slice(1)) tone(freq(n), t, dt * .9, 'square', .045); hiss(t, .11, .16, 1800); } if (st % 2) hiss(t, .035, .07, 9000); if (S.swing && inBar === 3) tone(freq(ch[0]) * 1.5, t, dt, 'triangle', .3); }
      step++; next += dt;
    }
  }
  const ok = () => ac && ac.state === 'running';
  function meow(p = 1, mood = 0, vol = .5) {
    if (!ok()) return; const t = ac.currentTime + .01, d = mood === 1 ? .42 : .6, o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain();
    o.type = 'sawtooth'; const b = 480 * p, F = mood === 1 ? [1.1, 2, 1.5] : [.85, 1.4, .8];
    o.frequency.setValueAtTime(b * F[0], t); o.frequency.linearRampToValueAtTime(b * F[1], t + d * .35); o.frequency.exponentialRampToValueAtTime(b * F[2], t + d);
    v.frequency.value = 7; vg.gain.value = b * .03; v.connect(vg).connect(o.frequency);
    for (const [a, c, e, q, k] of [[420, 1150, 520, 5, 1], [2100, 1900, 1000, 7, .6], [3300, 3100, 2700, 8, .2]]) { const f = ac.createBiquadFilter(), fg = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(c, t + d * .4); f.frequency.linearRampToValueAtTime(e, t + d); fg.gain.value = k; o.connect(f).connect(fg).connect(g); }
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * 1.7, t + d * .22); g.gain.setValueAtTime(vol * 1.5, t + d * .55); g.gain.exponentialRampToValueAtTime(.001, t + d); g.connect(fx); o.start(t); v.start(t); o.stop(t + d + .02); v.stop(t + d + .02);
  }
  const FX = {
    fish: t => { tone(988, t, .08, 'square', .1, fx); tone(1319, t + .07, .2, 'square', .1, fx); },
    gift: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .06, .14, 'triangle', .28, fx)),
    ready: t => { tone(1047, t, .1, 'square', .12, fx); tone(1568, t + .09, .22, 'square', .12, fx); },
    boost: t => { hiss(t, .7, .32, 500, 'bandpass', fx, 3500); tone(220, t, .5, 'sawtooth', .12, fx, 880); },
    pop: t => { tone(700, t, .12, 'sine', .4, fx, 1800); hiss(t, .1, .15, 3000, 'highpass', fx); },
    bonk: t => { tone(320, t, .22, 'sine', .55, fx, 70); hiss(t, .12, .22, 900, 'lowpass', fx); },
    boing: t => { tone(180, t, .4, 'sine', .5, fx, 760); tone(90, t, .25, 'triangle', .3, fx, 380); },
    throw: t => tone(900, t, .25, 'triangle', .3, fx, 260),
    laser: t => { for (let i = 0; i < 4; i++) tone(2000 - i * 160, t + i * .07, .09, 'sawtooth', .1, fx, 700); },
    tick: t => tone(440, t, .25, 'square', .18, fx), go: t => { tone(880, t, .6, 'square', .2, fx); tone(1109, t, .6, 'square', .1, fx); },
    tap: t => tone(620, t, .07, 'triangle', .3, fx, 900), no: t => { tone(240, t, .12, 'square', .12, fx); tone(180, t + .1, .16, 'square', .12, fx); },
    honk: t => { tone(330, t, .13, 'sawtooth', .2, fx, 280); tone(350, t + .16, .2, 'sawtooth', .2, fx, 270); },
    win: t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(f, t + i * .13, .3, 'square', .13, fx); tone(f / 2, t + i * .13, .3, 'triangle', .22, fx); }),
    drift: t => tone(500, t, .18, 'triangle', .22, fx, 1000),
  };
  return {
    init, meow, play: n => { if (ok()) FX[n](ac.currentTime + .005); },
    song: (n, f = 1) => { fast = f; if (n !== song) { song = n; step = 0; next = 0; } }, tempo: f => { fast = f; },
    engine: (v, on) => { if (!engine) return; const t = ac.currentTime; engine.g.gain.setTargetAtTime(on ? .16 + v * .14 : 0, t, .1); engine.o.frequency.setTargetAtTime(46 + v * 62, t, .1); engine.f.frequency.setTargetAtTime(200 + v * 420, t, .1); engine.l.frequency.setTargetAtTime(18 + v * 14, t, .1); },
    mute: m => { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .03); },
    sleep: s => { if (ac) (s ? ac.suspend() : ac.resume()).catch(() => {}); },
  };
})();
