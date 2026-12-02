// audio.js — tiny WebAudio blips, synthesised in code: fire, hit, graze,
// pickup, explosion and UI clicks. M mutes; no audio files are loaded.

export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, vol) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buffer;
    const gain = c.createGain(); gain.gain.value = vol || 0.12;
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter); filter.connect(gain); gain.connect(c.destination);
    src.start();
  }
  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    fire() { tone(880, 0.07, 'square', 0.03, 420); },
    hit() { tone(220, 0.08, 'sawtooth', 0.05, 120); },
    graze() { tone(1320, 0.06, 'sine', 0.05, 1760); },
    pickup() { tone(990, 0.09, 'sine', 0.06, 1480); },
    coin() { tone(1560, 0.07, 'triangle', 0.05, 2090); },
    explosion() { noiseBurst(0.28, 0.14); tone(140, 0.25, 'sawtooth', 0.06, 40); },
    hurt() { noiseBurst(0.18, 0.12); tone(300, 0.2, 'sawtooth', 0.08, 70); },
    dash() { tone(520, 0.12, 'sine', 0.04, 1040); },
    click() { tone(660, 0.05, 'triangle', 0.05); },
    buy() { tone(784, 0.08, 'triangle', 0.06); setTimeout(() => tone(1175, 0.1, 'triangle', 0.06), 70); },
    clear() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.06), i * 90)); },
    gameOver() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.06), i * 140)); },
  };
}
