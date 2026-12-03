// 공통 뼈대: 화면 흐름과 자주 쓰는 도구 함수
// 각 공정 파일(s1~s5)은 STAGES.push({...})로 자기 미니게임을 등록한다.
'use strict';

const STAGES = [];
const BEST_KEY = 'pdak-tour-best';
// 게임 전체 상태. lineFails / postFail 은 앞 공정 결과를 뒤 공정에 전달하는 데 쓴다.
const G = { score: 0, results: [], lineFails: 0, postFail: false };

// ---------- 도구 함수 ----------
const $ = (sel, root = document) => root.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const vib = (p) => { if (navigator.vibrate) navigator.vibrate(p); };
const once = (el, ev = 'click') => new Promise((r) => el.addEventListener(ev, r, { once: true }));
const getBest = () => Number(localStorage.getItem(BEST_KEY) || 0);

// 매 프레임 step(dt)를 호출. step이 false를 돌려주면 끝난다.
function loop(step) {
  return new Promise((res) => {
    let last = performance.now();
    const f = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (step(dt) === false) { res(); return; }
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

// 캔버스를 화면 크기·해상도에 맞춘다
function fitCanvas(c) {
  const d = window.devicePixelRatio || 1;
  const W = c.clientWidth, H = c.clientHeight;
  c.width = Math.round(W * d); c.height = Math.round(H * d);
  const ctx = c.getContext('2d');
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, W, H };
}

// 누르고 있기 버튼
function bindHold(btn, down, up) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch (_) { /* 일부 기기에서 실패해도 무시 */ }
    btn.classList.add('pressed');
    down();
  });
  const u = () => { btn.classList.remove('pressed'); up(); };
  btn.addEventListener('pointerup', u);
  btn.addEventListener('pointercancel', u);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// "준비… 시작!" 카운트다운
async function readyGo(container, text = '준비…') {
  const ov = document.createElement('div');
  ov.className = 'ready';
  ov.textContent = text;
  container.appendChild(ov);
  await sleep(1100);
  ov.textContent = '시작!';
  await sleep(450);
  ov.remove();
}

// ---------- 화면 ----------
const screenEl = $('#screen');
function show(html) { screenEl.innerHTML = html; screenEl.scrollTop = 0; return screenEl; }

function renderTop(cur) {
  $('#score').textContent = G.score;
  const items = STAGES.map((s, i) => {
    const r = G.results[i];
    const cls = r ? (r.ok ? 'ok' : 'ng') : (i === cur ? 'cur' : '');
    return `<li class="${cls}"><b>${i + 1}</b><span>${s.short}</span></li>`;
  });
  items.push(`<li class="${cur === STAGES.length ? 'cur' : ''}"><b>★</b><span>출하</span></li>`);
  $('#steps').innerHTML = items.join('');
}

async function titleScreen() {
  Object.assign(G, { score: 0, results: [], lineFails: 0, postFail: false });
  renderTop(-1);
  show(`
    <div class="card title">
      <div class="company">POONGSAN DAK</div>
      <h1>풍산디에이케이<br>공정 여행</h1>
      <p class="sub">리드탭용 메탈 소재가<br>만들어지기까지</p>
      <div class="mini-map">${STAGES.map((s) => `<span>${s.short}</span>`).join('<i>→</i>')}<i>→</i><span>출하</span></div>
      <p class="muted">최고 기록 ${getBest()}점</p>
      <button class="btn primary" id="go">여행 시작</button>
    </div>`);
  await once($('#go'));
}

async function introScreen(s, i) {
  show(`
    <div class="card intro">
      <div class="step">공정 ${i + 1} / ${STAGES.length}</div>
      <h2>${s.name}</h2>
      <p class="desc">${s.desc}</p>
      ${s.warn ? `<p class="warn">${s.warn}</p>` : ''}
      <div class="how"><b>게임 방법</b><p>${s.how}</p></div>
      <p class="muted">대표 불량: <b>${s.defect}</b></p>
      <button class="btn primary" id="go">시작</button>
    </div>`);
  await once($('#go'));
}

async function resultScreen(s, r, i) {
  const last = i + 1 >= STAGES.length;
  show(`
    <div class="card result ${r.ok ? 'ok' : 'ng'}">
      <div class="step">공정 ${i + 1} · ${s.name}</div>
      ${r.ok
        ? '<div class="big ok">합격!</div>'
        : `<div class="defect-card"><div class="label">대표 불량</div>
             <div class="big">${r.defect || s.defect}</div>
             <p>${r.cause || s.cause}</p></div>`}
      ${r.detail ? `<p class="detail">${r.detail}</p>` : ''}
      <div class="gain">+${r.score}점</div>
      <div class="lesson">💡 ${s.lesson}</div>
      <button class="btn primary" id="go">${last ? '출하하기 →' : '다음 공정 →'}</button>
    </div>`);
  await once($('#go'));
}

async function finalScreen() {
  const prevBest = getBest();
  const newBest = G.score > prevBest;
  if (newBest) localStorage.setItem(BEST_KEY, String(G.score));
  renderTop(STAGES.length);
  show(`
    <div class="card final">
      <div class="roll"></div>
      <h2>풍산디에이케이<br>리드탭용 메탈 소재 완성!</h2>
      <ol class="map">${STAGES.map((s, i) => {
        const r = G.results[i];
        return `<li class="${r.ok ? 'ok' : 'ng'}"><span>${i + 1}. ${s.name}</span><b>${r.ok ? '✓ 합격' : '✗ ' + (r.defect || s.defect)}</b></li>`;
      }).join('')}</ol>
      <div class="total">총점 <b>${G.score}</b>점</div>
      <p class="muted">${newBest ? '🎉 신기록!' : `최고 기록 ${prevBest}점`}</p>
      <p class="lesson">💡 앞 공정이 뒤 공정 품질을 결정합니다.</p>
      <button class="btn primary" id="go">다시 하기</button>
    </div>`);
  await once($('#go'));
}

async function main() {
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

window.addEventListener('load', main);

// PWA: 오프라인 캐시
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
