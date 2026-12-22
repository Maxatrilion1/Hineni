// A quiet soundtrack, made in the browser (no audio files): a soft low drone and slow notes that come and go.
// Browsers only allow sound after a tap, so it starts on the first tap and pauses when Hineni is not on screen.
let ctx = null, master = null, timer = null, on = false;
const NOTES = [293.66, 329.63, 369.99, 440, 493.88, 587.33]; // D pentatonic, gentle and open

function voice(freq, start, len, gain, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + len * 0.4);
  g.gain.linearRampToValueAtTime(0, start + len);
  o.connect(g).connect(master);
  o.start(start); o.stop(start + len + 0.1);
}

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  const echo = ctx.createDelay(); echo.delayTime.value = 0.45;
  const fb = ctx.createGain(); fb.gain.value = 0.35;
  master = ctx.createGain(); master.gain.value = 0;
  master.connect(lp); lp.connect(ctx.destination);
  lp.connect(echo); echo.connect(fb); fb.connect(echo); fb.connect(ctx.destination);
  // The drone: D and A, breathing slowly
  [[73.42, 0.22], [110, 0.12], [146.83, 0.08]].forEach(([f, v], i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; g.gain.value = v;
    lfo.frequency.value = 0.05 + i * 0.02; lg.gain.value = v * 0.5;
    lfo.connect(lg).connect(g.gain);
    o.connect(g).connect(master); o.start(); lfo.start();
  });
}

function notes() {
  const t = ctx.currentTime + 0.1;
  const f = NOTES[Math.floor(Math.random() * NOTES.length)];
  voice(f, t, 7 + Math.random() * 4, 0.05, 'triangle');
  if (Math.random() < 0.4) voice(f * 1.5, t + 1.5, 8, 0.025);
}

export function soundOn() {
  if (on) return; on = true;
  try {
    if (!ctx) build();
    ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 5);
    notes(); timer = setInterval(notes, 4500);
  } catch { on = false; }
}

export function soundOff() {
  if (!on) return; on = false;
  clearInterval(timer);
  if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.5);
  setTimeout(() => { if (!on) ctx.suspend(); }, 1600);
}
