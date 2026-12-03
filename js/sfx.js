// 8비트 효과음 — 음원 파일 없이 WebAudio로 직접 합성한다
'use strict';
const SFX = (() => {
  let ac = null;
  // 소리 모드: 0 = 배경음+효과음, 1 = 효과음만, 2 = 무음
  let mode = Number(localStorage.getItem('pdak-sound') ?? (localStorage.getItem('pdak-mute') === '1' ? 2 : 0)) || 0;
  let muted = mode === 2;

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

  // ---------- 배경음(BGM): 직접 만든 8비트 반복곡, 132bpm, 코드 C-Am-F-G ----------
  // 미리 0.1초 앞까지 음을 예약해 두는 방식(lookahead 스케줄러)이라 박자가 흔들리지 않는다.
  const STEP = 60 / 132 / 2;            // 8분음표 길이(초)
  const ROOT = [48, 45, 41, 43];        // 마디별 베이스 근음 (C Am F G)
  const MEL = [
    72, 0, 76, 79, 76, 0, 72, 0,   69, 0, 72, 76, 74, 72, 69, 0,
    65, 0, 69, 72, 77, 76, 72, 0,  74, 0, 71, 67, 71, 74, 79, 0,
    79, 0, 76, 0, 72, 76, 79, 84,  81, 0, 79, 76, 72, 0, 69, 0,
    77, 76, 72, 69, 72, 0, 77, 0,  79, 77, 74, 71, 67, 0, 0, 0,
  ];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  let bus = null, hatBuf = null, timer = null, step = 0, nextT = 0;
  function voice(f, t, dur, type, vol, f2) {
    const a = ac, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  function hat(t, vol) {
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = hatBuf; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    s.connect(g).connect(bus); s.start(t); s.stop(t + 0.05);
  }
  function schedule() {
    while (nextT < ac.currentTime + 0.12) {
      const i = step % 64, bar = Math.floor(i / 8) % 4, k = i % 8;
      voice(hz(ROOT[bar] + (k % 2 ? 12 : 0)), nextT, STEP * 0.9, 'triangle', 0.16);
      if (MEL[i]) voice(hz(MEL[i]), nextT, STEP * (MEL[i + 1] ? 0.8 : 1.6), 'square', 0.05);
      if (k % 4 === 0) voice(150, nextT, 0.12, 'sine', 0.35, 45);
      hat(nextT, k % 2 ? 0.06 : 0.025);
      nextT += STEP; step++;
    }
  }
  function bgmStart() {
    if (mode !== 0 || timer || document.hidden) return;
    try { ctx(); } catch (_) { return; }
    if (!bus) {
      bus = ac.createGain(); bus.gain.value = 0.35; bus.connect(ac.destination);
      hatBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.05), ac.sampleRate);
      const d = hatBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (i % 2 ? 1 : -0.5);
    }
    nextT = ac.currentTime + 0.05;
    timer = setInterval(schedule, 25);
  }
  function bgmStop() { clearInterval(timer); timer = null; }
  // 다른 앱으로 넘어가면 배경음을 멈추고, 돌아오면 다시 튼다
  document.addEventListener('visibilitychange', () => { if (document.hidden) bgmStop(); else if (ac) bgmStart(); });

  return {
    get muted() { return muted; },
    get mode() { return mode; },
    toggle() {
      mode = (mode + 1) % 3; muted = mode === 2;
      localStorage.setItem('pdak-sound', String(mode));
      if (mode === 0) bgmStart(); else bgmStop();
      if (!muted) this.click();
      return mode;
    },
    bgm: bgmStart,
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
