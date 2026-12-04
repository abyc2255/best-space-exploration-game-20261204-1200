// audio.js — synthesized WebAudio sounds for Starlight Salvage.
// No audio files: every cue is an oscillator built at run time. The context
// is created lazily on the first user gesture, so the page never needs a
// permission prompt before the player launches.

let ctx = null;
let muted = false;
let humNodes = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (humNodes) setHum(false);
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** A short thrust hum while the engine burns; call every frame. */
export function setHum(on) {
  if (!on) {
    if (humNodes) {
      try { humNodes.osc.stop(); } catch { /* already stopped */ }
      humNodes = null;
    }
    return;
  }
  if (muted || humNodes) return;
  const ac = ensureCtx();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(62, ac.currentTime);
  g.gain.setValueAtTime(0.035, ac.currentTime);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(320, ac.currentTime);
  osc.connect(filter);
  filter.connect(g);
  g.connect(ac.destination);
  osc.start();
  humNodes = { osc, g };
}

export function playSurvey() {
  blip(660, 0.14, 'sine', 0.16);
  blip(990, 0.2, 'sine', 0.16, 0.09);
}

export function playImpact() {
  blip(110, 0.22, 'square', 0.2);
  blip(70, 0.3, 'sawtooth', 0.14, 0.02);
}

export function playRefuel() {
  blip(520, 0.1, 'triangle', 0.12);
  blip(780, 0.12, 'triangle', 0.12, 0.08);
}

export function playWin() {
  [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.32, 'sine', 0.16, i * 0.13));
}

export function playLose() {
  [392, 311, 233].forEach((f, i) => blip(f, 0.4, 'sawtooth', 0.12, i * 0.18));
}
