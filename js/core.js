// 공통 뼈대: 화면 흐름, 픽셀 그림 도구, 효과
// 각 공정 파일(s1~s5)은 STAGES.push({...})로 자기 미니게임을 등록한다.
'use strict';

const STAGES = [];
const BEST_KEY = 'pdak-tour-best';
// 게임 전체 상태. lineFails / postFail 은 앞 공정 결과를 뒤 공정에 전달하는 데 쓴다.
const G = { score: 0, results: [], lineFails: 0, postFail: false };

// 팔레트 — 공정 현장에서 가져온 색
const C = {
  tank: '#232938', tankD: '#191d28', liq: '#2c7f94', liqL: '#4fa7b8', wall: '#2c3346', wallD: '#252b3c', // 작업복 남색 계열
  ink: '#11141c',
  cu: '#e08a4c', cuL: '#f4b07a', cuD: '#9a4f2a',
  ni: '#d4dbe1', niL: '#f4f7f9', niD: '#8996a2', niDD: '#5c6873',
  yel: '#f5c400', yelD: '#a88600',
  ok: '#3e9a63', okL: '#6fd08f', ng: '#e8463a', ngD: '#8f241c',
  floor: '#2f7a52', floorD: '#256343', cr: '#c9c36a',
};
const PX = 3; // 화면 3px = 그림 1픽셀
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 도구 함수 ----------
const $ = (sel, root = document) => root.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const vib = (p) => { if (navigator.vibrate) navigator.vibrate(p); };
const once = (el, ev = 'click') => new Promise((r) => el.addEventListener(ev, r, { once: true }));
const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);

// 시간 배율. 히트스톱 동안 잠깐 0.05로 떨어져 게임 속 움직임이 '멈칫'한다.
const TIME = { scale: 1 };

// 매 프레임 step(dt)를 호출. step이 false를 돌려주면 끝난다.
// real=true 이면 히트스톱의 영향을 받지 않는다(흔들림·파티클·화면 연출용).
function loop(step, real = false) {
  return new Promise((res) => {
    let last = performance.now();
    const f = (t) => {
      const raw = Math.min(0.05, (t - last) / 1000);
      const dt = real ? raw : raw * TIME.scale;
      last = t;
      if (step(dt) === false) { res(); return; }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

// ---------- 픽셀 그림 도구 ----------
// 캔버스를 낮은 해상도로 만들고 화면에서는 크게(픽셀이 보이게) 늘린다
function pixCanvas(c, scale = PX) {
  const w = Math.max(1, Math.floor(c.clientWidth / scale));
  const h = Math.max(1, Math.floor(c.clientHeight / scale));
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { ctx, w, h, k: w / c.clientWidth };
}
function rect(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function disc(ctx, cx, cy, r, col) {
  ctx.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let y = -r; y <= r; y++) { const dx = Math.round(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - dx, cy + y, dx * 2 + 1, 1); }
}
function ring(ctx, cx, cy, r, col, frac = 1, dash = 0) {
  ctx.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy);
  const n = Math.max(12, Math.round(r * 7));
  for (let i = 0; i < n * frac; i++) {
    if (dash && Math.floor(i / dash) % 2) continue;
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}
function pline(ctx, x0, y0, x1, y1, col) {
  ctx.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}
function ptext(ctx, s, x, y, col, align = 'left') {
  ctx.font = '8px Galmuri7'; ctx.textBaseline = 'top'; ctx.textAlign = align;
  ctx.fillStyle = C.ink; ctx.fillText(s, Math.round(x) + 1, Math.round(y) + 1);
  ctx.fillStyle = col; ctx.fillText(s, Math.round(x), Math.round(y));
  ctx.textAlign = 'left';
}
// 노랑·검정 사선 경고 띠
function hazard(ctx, x, y, w, h) {
  rect(ctx, x, y, w, h, C.yel);
  ctx.fillStyle = C.ink;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 6 < 3) ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
}

// ---------- 손맛(juice) — game-feel 스킬 방식 ----------
// 트라우마 흔들림: 사건이 trauma를 더하고, 시간이 지나면 저절로 줄어든다.
// 실제 흔들림 = trauma² 라서 작은 사건은 살짝, 큰 사건은 크게 흔들린다.
// 매 프레임 무작위가 아니라 사인파를 섞어 부드럽게 흔든다. 화면(보이는 것)만 움직이고 게임 판정은 건드리지 않는다.
let trauma = 0, shakeT = 0, shaking = false;
function addTrauma(amount) {
  if (REDUCED) return;
  trauma = clamp(trauma + amount, 0, 1);
  if (shaking) return;
  shaking = true;
  const el = $('#screen');
  loop((dt) => {
    trauma = Math.max(0, trauma - 1.4 * dt);
    shakeT += dt * 30;
    const s = trauma * trauma;
    const x = Math.round(12 * s * Math.sin(shakeT * 1.7) / PX) * PX;
    const y = Math.round(8 * s * Math.sin(shakeT * 2.3) / PX) * PX;
    const r = 1.5 * s * Math.sin(shakeT * 1.1);
    el.style.transform = trauma > 0 ? `translate(${x}px, ${y}px) rotate(${r}deg)` : '';
    if (trauma <= 0) { shaking = false; return false; }
    return true;
  }, true);
}
const shake = () => addTrauma(0.6);

// 히트스톱: 잠깐 시간을 거의 멈춘다. 겹쳐 불려도 가장 마지막 호출만 시간을 되돌린다.
let stopId = 0;
function hitStop(sec) {
  if (!sec) return;
  const my = ++stopId;
  TIME.scale = 0.05;
  setTimeout(() => { if (my === stopId) TIME.scale = 1; }, sec * 1000);
}

// 번쩍임: 1초에 최대 3번(광과민성 기준 WCAG 2.3.1), 움직임 줄이기 설정이면 생략
let flashTimes = [];
function flash() {
  if (REDUCED) return;
  const now = performance.now();
  flashTimes = flashTimes.filter((t) => now - t < 1000);
  if (flashTimes.length >= 3) return;
  flashTimes.push(now);
  const f = document.createElement('div');
  f.className = 'flash';
  document.body.appendChild(f);
  f.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 140, easing: 'steps(3)' }).onfinish = () => f.remove();
}

// 오버슛 팝: 찌그러졌다가 목표 크기를 살짝 지나쳐 제자리로 (easeOutBack)
function pop(el, base = '', from = 'scale(1.3, 0.7)', dur = 200) {
  if (!el || REDUCED) return;
  el.animate([{ transform: `${base} ${from}` }, { transform: `${base} scale(1)` }],
    { duration: dur, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
}

// 피드백 단계: 사건 하나에 여러 반응을 비율 맞춰 한꺼번에 발사한다
const TIERS = {
  small: { trauma: 0.15, stop: 0, n: 4 },
  medium: { trauma: 0.4, stop: 0.05, n: 10 },
  large: { trauma: 0.8, stop: 0.12, n: 30, flash: true },
};
function feedback(tier, x, y, colors) {
  const t = TIERS[tier];
  addTrauma(t.trauma);
  hitStop(t.stop);
  if (x !== undefined) burst(x, y, colors, t.n);
  if (t.flash) flash();
  if (tier !== 'small') vib(tier === 'large' ? 80 : 30);
}
function feedbackAt(tier, el, colors) {
  const r = el.getBoundingClientRect();
  feedback(tier, r.left + r.width / 2, r.top + r.height / 2, colors);
}

const fxCanvas = document.createElement('canvas');
fxCanvas.id = 'fx';
document.addEventListener('DOMContentLoaded', () => document.body.appendChild(fxCanvas));
const parts = [];
let fxRunning = false;
function burst(clientX, clientY, colors = [C.yel, C.okL, C.niL], n = 28) {
  if (REDUCED) return;
  const k = 1 / PX;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(30, 90);
    parts.push({ x: clientX * k, y: clientY * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: rand(0.5, 1), c: colors[i % colors.length] });
  }
  if (fxRunning) return;
  fxRunning = true;
  const { ctx, w, h } = pixCanvas(fxCanvas);
  loop((dt) => {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life > 0) rect(ctx, p.x, p.y, 2, 2, p.c);
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
    if (!parts.length) { ctx.clearRect(0, 0, w, h); fxRunning = false; return false; }
    return true;
  }, true);
}
function burstAt(el, colors) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, colors); }

// 누르고 있기 버튼
function bindHold(btn, down, up) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch (_) { /* 일부 기기에서 실패해도 무시 */ }
    btn.classList.add('pressed');
    SFX.unlock();
    down();
  });
  const u = () => { btn.classList.remove('pressed'); up(); };
  btn.addEventListener('pointerup', u);
  btn.addEventListener('pointercancel', u);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// 3, 2, 1 카운트다운
async function readyGo(container) {
  const ov = document.createElement('div');
  ov.className = 'ready';
  container.appendChild(ov);
  for (const n of ['3', '2', '1']) { ov.textContent = n; SFX.count(); await sleep(420); }
  ov.textContent = '시작'; SFX.go();
  await sleep(320);
  ov.remove();
}

// ---------- 화면 ----------
const screenEl = $('#screen');
function show(html) { screenEl.innerHTML = html; screenEl.scrollTop = 0; return screenEl; }

let shownScore = 0;
function renderTop(cur) {
  const sc = $('#score');
  sc.textContent = G.score;
  if (G.score !== shownScore && G.score > 0) pop(sc, '', 'scale(1.8)', 320);
  shownScore = G.score;
  const items = STAGES.map((s, i) => {
    const r = G.results[i];
    const cls = r ? (r.ok ? 'ok' : 'ng') : (i === cur ? 'cur' : '');
    return `<li class="${cls}" title="${s.name}">${s.short}</li>`;
  });
  items.push(`<li class="${cur === STAGES.length ? 'cur' : ''}">출하</li>`);
  $('#steps').innerHTML = items.join('');
}

// 시작 화면의 공장 라인 애니메이션: 구리 코일이 풀려 탱크를 지나 은색 롤로 감긴다
function heroLoop(canvas, alive) {
  const { ctx, w, h } = pixCanvas(canvas);
  let t = 0;
  const bubbles = [];
  const tanks = [
    { x: w * 0.28, name: '전처리', liq: C.liq },
    { x: w * 0.48, name: '도금', liq: '#5f7c8c' },
    { x: w * 0.68, name: '후처리', liq: '#7d8a4a' },
  ];
  const tw = Math.round(w * 0.15), ty = Math.round(h * 0.5), th = Math.round(h * 0.3);
  const sy = Math.round(h * 0.42);           // 띠 높이
  return loop((dt) => {
    if (!alive()) return false;
    t += dt;
    rect(ctx, 0, 0, w, h, C.wall);
    for (let x = 0; x < w; x += 16) rect(ctx, x, 0, 1, h * 0.82, C.wallD);
    rect(ctx, 0, h * 0.82, w, h * 0.18, C.floor);
    for (let x = (-t * 20) % 12; x < w; x += 12) rect(ctx, x, h * 0.86, 6, 1, C.yel);
    // 언와인더(구리 코일)
    const ux = Math.round(w * 0.1), uy = sy + 2, ur = Math.round(h * 0.2);
    rect(ctx, ux - 3, uy, 6, h * 0.82 - uy, C.niD);
    disc(ctx, ux, uy, ur, C.cuD); disc(ctx, ux, uy, ur - 1, C.cu);
    for (let r = 4; r < ur - 1; r += 3) ring(ctx, ux, uy, r, C.cuL, 1, 0);
    const a = t * 3; rect(ctx, ux + Math.cos(a) * (ur - 3), uy + Math.sin(a) * (ur - 3), 2, 2, C.cuD);
    disc(ctx, ux, uy, 3, C.niL);
    // 탱크
    for (const k of tanks) {
      const x0 = Math.round(k.x - tw / 2);
      rect(ctx, x0 - 1, ty - 1, tw + 2, th + 2, C.ink);
      rect(ctx, x0, ty, tw, th, k.liq);
      rect(ctx, x0, ty, tw, 1, C.liqL);
      if (Math.random() < 0.4) bubbles.push({ x: rand(x0 + 2, x0 + tw - 2), y: ty + th - 2, v: rand(8, 18) });
      ptext(ctx, k.name, k.x, ty + th + 4, C.niL, 'center');
    }
    for (const b of bubbles) b.y -= b.v * dt;
    for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].y < ty + 1) bubbles.splice(i, 1);
    for (const b of bubbles) rect(ctx, b.x, b.y, 1, 1, C.niL);
    // 소재 띠: 도금조를 지나면 구리색 → 니켈색
    const ni0 = Math.round(tanks[1].x);
    rect(ctx, ux, sy - 1, ni0 - ux, 2, C.cu);
    rect(ctx, ni0, sy - 1, w * 0.9 - ni0, 2, C.ni);
    for (const k of tanks) { // 띠가 탱크 속으로 내려갔다 올라오는 롤러
      disc(ctx, k.x - tw / 2 + 2, sy, 2, C.niDD); disc(ctx, k.x + tw / 2 - 2, sy, 2, C.niDD);
    }
    for (let x = ux + ((t * 24) % 8); x < w * 0.9; x += 8) rect(ctx, x, sy - 1, 1, 2, x < ni0 ? C.cuD : C.niD);
    // 리와인더(은색 롤, 천천히 커진다)
    const rx = Math.round(w * 0.9), rr = Math.round(h * 0.08 + ((t * 0.6) % 1) * h * 0.08);
    rect(ctx, rx - 3, sy, 6, h * 0.82 - sy, C.niD);
    disc(ctx, rx, sy + rr, rr, C.niD); disc(ctx, rx, sy + rr, rr - 1, C.ni);
    for (let r = 3; r < rr - 1; r += 3) ring(ctx, rx, sy + rr, r, C.niL);
    disc(ctx, rx, sy + rr, 2, C.ink);
    return true;
  });
}

async function titleScreen() {
  Object.assign(G, { score: 0, results: [], lineFails: 0, postFail: false });
  renderTop(-1);
  show(`
    <div class="title">
      <canvas class="hero pix" id="hero"></canvas>
      <h1>풍산디에이케이<br>공정 여행</h1>
      ${GUIDE.html('base', '어서 와요! 구리 코일 한 롤이 리드탭용 메탈 소재가 되기까지, 다섯 개 공정을 같이 돌려 봐요.')}
      <button class="btn primary" id="go">여행 시작</button>
      <p class="best">최고 기록 <b>${getBest()}</b>점</p>
    </div>`);
  let alive = true;
  heroLoop($('#hero'), () => alive);
  await once($('#go'));
  alive = false;
}

async function introScreen(s, i) {
  show(`
    <article class="sheet">
      <header><span>작업 지시서</span><span>공정 ${i + 1} / ${STAGES.length}</span></header>
      <h2>${s.name}</h2>
      ${GUIDE.html('base', GUIDE.SAY[i], 'small')}
      <dl>
        <dt>하는 일</dt><dd>${s.desc}</dd>
        <dt>조작</dt><dd>${s.how}</dd>
        <dt>대표 불량</dt><dd class="defect">${s.defect}</dd>
      </dl>
      ${s.warn ? `<p class="warn">${s.warn}</p>` : ''}
      <button class="btn primary" id="go">작업 시작</button>
    </article>`);
  await once($('#go'));
}

async function resultScreen(s, r, i) {
  const last = i + 1 >= STAGES.length;
  show(`
    <article class="sheet report ${r.ok ? 'ok' : 'ng'}">
      <header><span>검사 성적서</span><span>공정 ${i + 1} ${s.name}</span></header>
      <div class="stamp-wrap"><div class="stamp" id="stamp">${r.ok ? '합격' : (r.defect || s.defect)}</div></div>
      ${r.ok ? '' : `<p class="cause">${r.cause || s.cause}</p>`}
      ${r.detail ? `<p class="detail">${r.detail}</p>` : ''}
      <p class="gain">+${r.score}점</p>
      ${GUIDE.html(r.ok ? 'ok' : 'ng', r.ok ? '좋아요! ' + s.lesson : '괜찮아요. ' + s.lesson, 'small')}
      <button class="btn primary" id="go">${last ? '출하하기' : '다음 공정으로'}</button>
    </article>`);
  const st = $('#stamp');
  setTimeout(() => {
    st.classList.add('in');
    SFX.stamp();
    setTimeout(() => {
      pop(st, 'rotate(-6deg)', 'scale(1.4, 0.6)', 280);
      pop($('.guide-face'), '', 'scale(0.8, 1.2)', 300);
      if (r.ok) { SFX.ok(); feedbackAt('medium', st, [C.okL, C.yel, C.niL]); } else { SFX.ng(); feedback('large'); }
    }, 120);
  }, 250);
  await once($('#go'));
}

async function finalScreen() {
  const prevBest = getBest();
  const newBest = G.score > prevBest;
  if (newBest) localStorage.setItem(BEST_KEY, String(G.score));
  renderTop(STAGES.length);
  const okCount = G.results.filter((r) => r.ok).length;
  show(`
    <article class="sheet final">
      <header><span>출하 완료</span><span>합격 ${okCount} / ${STAGES.length}</span></header>
      <canvas class="roll pix" id="roll"></canvas>
      <h2>풍산디에이케이<br>리드탭용 메탈 소재 출하</h2>
      <ol class="map">${STAGES.map((s, i) => {
        const r = G.results[i];
        return `<li class="${r.ok ? 'ok' : 'ng'}"><span>${s.name}</span><b>${r.ok ? '합격' : (r.defect || s.defect)}</b></li>`;
      }).join('')}</ol>
      <p class="total"><b>${G.score}</b>점</p>
      <p class="best">${newBest ? '신기록입니다!' : `최고 기록 ${prevBest}점`}</p>
      ${okCount === STAGES.length
        ? GUIDE.html('ok', '완벽해요! 앞 공정이 뒤 공정 품질을 결정한다는 것, 이제 아시겠죠?', 'small')
        : GUIDE.html('ng', '앞 공정이 뒤 공정 품질을 결정해요. 불량이 난 공정을 다시 도전해 봐요.', 'small')}
      <button class="btn primary" id="go">처음부터 다시</button>
    </article>`);
  // 완성된 은색 롤 그림
  const { ctx, w, h } = pixCanvas($('#roll'));
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 2;
  disc(ctx, cx, cy, r, C.niDD); disc(ctx, cx, cy, r - 1, C.ni);
  for (let k = 4; k < r - 1; k += 3) ring(ctx, cx, cy, k, C.niL);
  disc(ctx, cx, cy, Math.round(r * 0.3), C.niD); disc(ctx, cx, cy, Math.round(r * 0.22), C.tank);
  SFX.fanfare();
  setTimeout(() => {
    pop($('#roll'), '', 'scale(0.6)', 400);
    if (okCount === STAGES.length) feedbackAt('large', $('#roll'), [C.yel, C.niL, C.okL, C.cu]);
  }, 300);
  await once($('#go'));
}

async function main() {
  await document.fonts.load('8px Galmuri7').catch(() => {});
  for (;;) {
    await titleScreen();
    for (let i = 0; i < STAGES.length; i++) {
      const s = STAGES[i];
      renderTop(i);
      await introScreen(s, i);
      show('<div class="stage" id="stage"></div>');
      const r = await s.run($('#stage'), G);
      G.score += r.score;
      G.results[i] = r;
      renderTop(i);
      vib(r.ok ? 40 : [80, 60, 80]);
      await resultScreen(s, r, i);
    }
    await finalScreen();
  }
}

// 버튼 공통 효과음, 음소거 버튼
document.addEventListener('click', (e) => {
  const b = e.target.closest('.btn');
  if (!b) return;
  SFX.unlock(); SFX.click(); SFX.bgm(); // 첫 버튼 클릭(사용자 동작) 때 배경음이 시작된다
  pop(b, '', 'scale(1.12, 0.86)', 180);
});
document.addEventListener('DOMContentLoaded', () => {
  const m = $('#mute');
  const paint = () => { m.textContent = ['소리', '효과음', '무음'][SFX.mode]; m.classList.toggle('off', SFX.mode === 2); };
  paint();
  m.addEventListener('click', () => { SFX.toggle(); paint(); pop(m, '', 'scale(1.2, 0.8)', 180); });
});
window.addEventListener('load', main);

// PWA: 오프라인 캐시
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
