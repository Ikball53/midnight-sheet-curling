// audio.js — every sound in Midnight Sheet is synthesized with WebAudio:
// granite clacks, the low rumble of a sliding stone, brush swishes on frost,
// lantern chimes for a scored end. No audio files, no network.

let ctx = null;
let master = null;
let muted = false;
let slideNodes = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

// Browsers only allow audio after a user gesture, so the context is
// created lazily on the first throw / click.
export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  return ctx;
}

function noiseBuffer(seconds) {
  const rate = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.max(1, rate * seconds), rate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, filterFreq, gain, type) {
  if (!ensureAudio()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type || 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.9;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
}

// A stone leaving the hack: soft whoosh of granite on pebbled ice.
export function soundThrow() {
  noiseBurst(0.45, 520, 0.16, 'lowpass');
  tone(140, 0.3, 'sine', 0.05, 90);
}

// Granite on granite. Impact 0..1 sets brightness and weight.
export function soundClack(impact) {
  const k = Math.min(1, Math.max(0.08, impact));
  noiseBurst(0.09, 2400 + 1600 * k, 0.10 + 0.30 * k, 'bandpass');
  tone(620 + 420 * k, 0.16, 'triangle', 0.05 + 0.13 * k, 380);
  tone(190, 0.12, 'sine', 0.04 + 0.10 * k, 120);
}

// One brush stroke across the frost in front of the stone.
export function soundSweep(strength) {
  noiseBurst(0.16, 1500 + 700 * strength, 0.05 + 0.07 * strength, 'bandpass');
}

// A stone crossing the hog line clean, or being pulled for a hog-line fault.
export function soundHog(ok) {
  if (ok) tone(880, 0.14, 'sine', 0.06, 1180);
  else tone(320, 0.28, 'sawtooth', 0.05, 170);
}

// End scored: two lantern chimes, higher for the team that took the end.
export function soundScore(points, forPlayer) {
  const base = forPlayer ? 660 : 440;
  for (let i = 0; i < Math.min(4, Math.max(1, points)); i++) {
    setTimeout(() => tone(base * (1 + i * 0.25), 0.5, 'sine', 0.09), i * 130);
  }
}

export function soundWin() {
  [523, 659, 784, 1046].forEach((f, i) =>
    setTimeout(() => tone(f, 0.7, 'triangle', 0.10), i * 160));
}

export function soundLose() {
  [392, 349, 311, 261].forEach((f, i) =>
    setTimeout(() => tone(f, 0.7, 'triangle', 0.09), i * 180));
}

// Continuous slide rumble while any stone moves; level follows speed.
export function setSlideLevel(speed) {
  if (!ctx || !master) return;
  if (speed > 24 && !slideNodes) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(filter).connect(g).connect(master);
    src.start();
    slideNodes = { src, g, filter };
  }
  if (slideNodes) {
    const target = Math.min(0.14, speed / 2600);
    slideNodes.g.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    slideNodes.filter.frequency.setTargetAtTime(240 + speed * 0.7, ctx.currentTime, 0.1);
    if (speed <= 6) {
      const nodes = slideNodes;
      slideNodes = null;
      setTimeout(() => { try { nodes.src.stop(); } catch (e) { /* already stopped */ } }, 250);
    }
  }
}
