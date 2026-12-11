// Procedural sound: nothing is downloaded or bundled, it is all synthesised with Web Audio.
// Off by default. Each place has its own ambience, plus small UI sounds.
let ac = null, master = null, amb = null, on = false, place = 'bedroom', day = false, timers = [];

const rnd = (a, b) => a + Math.random() * (b - a);
function audio() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function noise(a) {
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = b; s.loop = true; return s;
}
function filter(a, type, f) { const x = a.createBiquadFilter(); x.type = type; x.frequency.value = f; return x; }
function tone(a, type, freq, gain, dest) {
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = gain;
  o.connect(g); g.connect(dest); o.start(); return { o, g };
}
// one short enveloped note
function note(a, dest, type, f0, f1, t0, dur, peak) {
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
}
function stopAmbient() {
  timers.forEach(clearInterval); timers = [];
  if (!amb) return;
  const { g, nodes } = amb; g.gain.setTargetAtTime(0, ac.currentTime, 0.2); amb = null;
  setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch {} }), 900);
}
function startAmbient() {
  stopAmbient(); if (!on) return;
  const a = audio(), g = a.createGain(), nodes = [];
  g.gain.value = 0; g.connect(master); g.gain.setTargetAtTime(1, a.currentTime, 0.6);
  const hum = (f, gain, type = 'sine') => { const t = tone(a, type, f, gain, g); nodes.push(t.o); return t; };
  const hiss = (f, gain, type = 'lowpass') => { const n = noise(a), x = filter(a, type, f), v = a.createGain(); v.gain.value = gain; n.connect(x); x.connect(v); v.connect(g); n.start(); nodes.push(n); };
  if (place === 'bedroom') {
    hiss(380, 0.05);                                    // quiet room tone
    timers.push(setInterval(() => {                     // crickets at night, the odd bird by day
      const t = a.currentTime;
      if (day) { if (Math.random() < 0.5) note(a, g, 'sine', 2400, 3600, t, 0.14, 0.03); }
      else for (let i = 0; i < 3; i++) note(a, g, 'sine', 4300, 4300, t + i * 0.07, 0.05, 0.025);
    }, day ? 2600 : 520));
  } else if (place === 'video') {
    hum(120, 0.008, 'sawtooth'); hum(240, 0.01); hiss(7000, 0.004, 'highpass');   // fluorescent buzz
  } else if (place === 'backrooms') {
    const h = hum(60, 0.05); hum(120, 0.025); hum(7800, 0.002);
    const lfo = a.createOscillator(), depth = a.createGain(); lfo.frequency.value = 0.13; depth.gain.value = 0.012;
    lfo.connect(depth); depth.connect(h.g.gain); lfo.start(); nodes.push(lfo);
  } else if (place === 'arcade') {
    const lp = filter(a, 'lowpass', 220); lp.connect(g); nodes.push(tone(a, 'sawtooth', 55, 0.02, lp).o);   // low synth pad
    const scale = [220, 262, 330, 392, 440, 524, 660]; let i = 0;
    timers.push(setInterval(() => { i = Math.max(0, Math.min(scale.length - 1, i + Math.floor(Math.random() * 3) - 1)); note(a, g, 'square', scale[i], scale[i], a.currentTime, 0.12, 0.012); }, 250));
    timers.push(setInterval(() => { if (Math.random() < 0.5) note(a, g, 'square', 988, 1319, a.currentTime, 0.14, 0.02); }, 5200));
  } else if (place === 'cabin') {
    hiss(500, 0.015);                                   // wind outside
    timers.push(setInterval(() => { const t = a.currentTime; if (Math.random() < 0.7) note(a, g, 'square', rnd(900, 2600), rnd(300, 900), t, 0.03, 0.02); }, 170));   // crackling fire
    timers.push(setInterval(() => note(a, g, 'sine', 70, 55, a.currentTime, 0.4, 0.03), 4200));   // a log settles
  } else if (place === 'station') {
    hum(55, 0.04); hum(110, 0.015); hiss(2500, 0.004, 'bandpass');   // life support hum
    timers.push(setInterval(() => { if (Math.random() < 0.6) { const t = a.currentTime; note(a, g, 'sine', 1320, 1320, t, 0.08, 0.02); note(a, g, 'sine', 990, 990, t + 0.12, 0.08, 0.02); } }, 6500));
  } else if (place === 'deepsea') {
    hiss(180, 0.07); hum(48, 0.03);                      // pressure and rumble
    timers.push(setInterval(() => { const t = a.currentTime; if (Math.random() < 0.6) for (let i = 0; i < 3; i++) { const f = rnd(300, 700); note(a, g, 'sine', f, f * 1.8, t + i * 0.09, 0.08, 0.02); } }, 1800));   // bubbles
    timers.push(setInterval(() => note(a, g, 'sine', 1800, 1795, a.currentTime, 0.5, 0.012), 9000));   // sonar ping
  } else if (place === 'tatami') {
    hiss(300, 0.02);
    const pent = [523, 587, 659, 784, 880, 1046];
    timers.push(setInterval(() => { if (Math.random() < 0.5) { const f = pent[Math.floor(Math.random() * pent.length)]; note(a, g, 'sine', f, f, a.currentTime, 1.4, 0.018); } }, 2300));   // a wind chime
    timers.push(setInterval(() => { if (Math.random() < 0.3) note(a, g, 'sine', 2600, 2400, a.currentTime, 0.25, 0.01); }, 3100));   // a distant bird
  } else if (place === 'haunted') {
    hum(50, 0.04, 'triangle'); hum(75, 0.015, 'triangle'); hiss(900, 0.03);   // a low drone and wind in the halls
    timers.push(setInterval(() => { if (Math.random() < 0.4) note(a, g, 'sine', 196, 190, a.currentTime, 2.6, 0.02); }, 7000));   // a far-off bell
    timers.push(setInterval(() => { if (Math.random() < 0.3) note(a, g, 'sawtooth', 120, 70, a.currentTime, 0.9, 0.008); }, 5200));   // a creak
  }
  amb = { g, nodes };
}
export const Sound = {
  get on() { return on; },
  set(v) { on = v; if (on) { audio(); startAmbient(); } else stopAmbient(); },
  setPlace(p, isDay) { if (p === place && isDay === day) return; place = p; day = isDay; if (on) startAmbient(); },
  blip(kind) {
    if (!on) return;
    const a = audio(), t = a.currentTime;
    if (kind === 'move') note(a, master, 'sine', 700, 420, t, 0.07, 0.05);
    else if (kind === 'fav') { note(a, master, 'triangle', 880, 880, t, 0.16, 0.08); note(a, master, 'triangle', 1320, 1320, t + 0.09, 0.2, 0.08); }
    else if (kind === 'flip') note(a, master, 'sine', 300, 700, t, 0.18, 0.06);
    else if (kind === 'hide') note(a, master, 'sine', 500, 200, t, 0.2, 0.06);
    else if (kind === 'surprise') [523, 659, 784, 1046].forEach((f, i) => note(a, master, 'triangle', f, f, t + i * 0.07, 0.14, 0.07));
    else if (kind === 'launch') { note(a, master, 'sine', 440, 440, t, 0.15, 0.08); note(a, master, 'sine', 660, 880, t + 0.1, 0.3, 0.08); }
  }
};
