// 8비트 효과음 — 음원 파일 없이 WebAudio로 직접 합성한다
'use strict';
const SFX = (() => {
  let ac = null;
  let muted = localStorage.getItem('pdak-mute') === '1';

  function ctx() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // 짧은 음 하나: 주파수, 길이, 파형, 시작 지연, 음량, 끝 주파수(미끄러짐)
  function tone(f, dur, type = 'square', delay = 0, vol = 0.12, f2 = null) {
    if (muted) return;
    const a = ctx(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, delay = 0, vol = 0.15, hp = 800) {
    if (muted) return;
    const a = ctx(), t = a.currentTime + delay;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(), g = a.createGain(), fl = a.createBiquadFilter();
    fl.type = 'highpass'; fl.frequency.value = hp;
    s.buffer = buf;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(a.destination);
    s.start(t);
  }

  return {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('pdak-mute', muted ? '1' : '0'); if (!muted) this.click(); return muted; },
    unlock() { try { ctx(); } catch (_) { /* 소리 미지원 */ } },
    click() { tone(660, 0.05, 'square', 0, 0.08); },
    tick() { tone(1320, 0.03, 'square', 0, 0.05); },
    count() { tone(440, 0.08); },
    go() { tone(880, 0.16); },
    clunk() { noise(0.08, 0, 0.25, 200); tone(110, 0.12, 'square', 0, 0.18, 60); tone(220, 0.06, 'square', 0.1, 0.1); },
    crash() { noise(0.25, 0, 0.3, 100); tone(160, 0.3, 'sawtooth', 0, 0.15, 40); },
    press() { tone(90, 0.18, 'sawtooth', 0, 0.12, 70); },
    bubble() { tone(rand(500, 900), 0.05, 'sine', 0, 0.06, rand(1000, 1500)); },
    zap() { tone(rand(180, 240), 0.06, 'sawtooth', 0, 0.04); },
    hum(level) { tone(80 + level * 6, 0.06, 'triangle', 0, 0.05); },
    mark() { tone(988, 0.05); tone(1319, 0.08, 'square', 0.05); },
    miss() { tone(220, 0.15, 'square', 0, 0.1, 110); },
    cut() { noise(0.12, 0, 0.2, 2000); tone(1500, 0.08, 'square', 0, 0.06, 600); },
    ok() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', i * 0.08, 0.1)); },
    ng() { tone(330, 0.18, 'square', 0, 0.12); tone(233, 0.32, 'square', 0.18, 0.12); },
    stamp() { noise(0.1, 0, 0.35, 60); tone(70, 0.15, 'square', 0, 0.2, 40); },
    fanfare() {
      const n = [523, 523, 523, 659, 784, 659, 784, 1047];
      const d = [0.1, 0.1, 0.1, 0.25, 0.1, 0.1, 0.1, 0.5];
      let t = 0;
      n.forEach((f, i) => { tone(f, d[i], 'square', t, 0.1); tone(f / 2, d[i], 'triangle', t, 0.08); t += d[i] + 0.02; });
    },
  };
})();
