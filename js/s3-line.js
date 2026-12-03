// 3. 연속 라인 — 전처리 → 수세 → 니켈 도금 → 수세 → 후처리 → 건조 를 한 화면에서 쭉 진행
STAGES.push({
  name: '연속 라인', short: '라인',
  desc: '전처리부터 도금, 후처리, 건조까지<br><b>한 라인 안에서 멈추지 않고</b> 쭉 진행됩니다.',
  how: '미니게임 3개가 이어집니다.<br>① <b>전처리</b>: 센 전류로 기포를 내 기름 제거<br>② <b>니켈 도금</b>: 목표 두께에서 손 떼기<br>③ <b>후처리</b>: 약한 전류로 크롬 피막',
  defect: '표면 얼룩',
  cause: '연속 라인에서 한 조라도 잘못되면 소재 표면에 얼룩이 남습니다.',
  lesson: '센 전류(전처리) → 두께(도금) → 약한 전류(후처리). 어느 하나라도 틀어지면 표면 얼룩!',

  async run(area, G) {
    const TANKS = ['전처리', '수세', '니켈 도금', '수세', '후처리', '건조'];
    area.innerHTML = `<ol class="linemap" id="lm">${TANKS.map((t) => `<li>${t}</li>`).join('')}</ol><div class="sub" id="sub"></div>`;
    const lm = $('#lm', area), sub = $('#sub', area);
    const mark = (i) => [...lm.children].forEach((li, k) => { li.className = k < i ? 'done' : k === i ? 'cur' : ''; });

    const res = [];
    mark(0); res.push(await pretreat(sub));
    mark(1); await transit(sub, '수세', '💧', '물로 깨끗이 헹궈요');
    mark(2); res.push(await plating(sub));
    mark(3); await transit(sub, '수세', '💧', '물로 깨끗이 헹궈요');
    mark(4); res.push(await chromate(sub));
    mark(5); await transit(sub, '건조', '🌬️', '따뜻한 바람으로 말려요');
    mark(6);

    const fails = res.filter((r) => !r.ok);
    G.lineFails = fails.length;
    G.postFail = !res[2].ok;
    return {
      ok: fails.length === 0,
      score: res.reduce((a, r) => a + r.score, 0),
      detail: res.map((r) => `${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? ' 합격' : ' 실패 → 표면 얼룩'}`).join('<br>'),
    };
  },
});

async function transit(sub, name, icon, text) {
  sub.innerHTML = `<div class="transit"><div class="tname">${name}</div><div class="anim">${icon}</div><p class="muted">${text}</p></div>`;
  await sleep(1400);
}

// ① 전처리(탈지·산세): 기름이 전극 구간을 지날 때 전류를 걸면 기포가 기름을 떼어 낸다
async function pretreat(sub) {
  sub.innerHTML = `
    <div class="tip"><b>전처리</b> — 기름(검은 점)이 <b>전극 구간</b>을 지날 때 눌러서 전류! 계속 누르면 전력이 바닥나요.</div>
    <canvas class="cv" id="cv"></canvas>
    <div class="energy"><div id="en"></div></div>
    <button class="btn hold" id="hb">⚡ 전류 ON (누르고 있기)</button>`;
  const cv = $('#cv', sub), en = $('#en', sub), hb = $('#hb', sub);
  const { ctx, W, H } = fitCanvas(cv);
  let on = false, energy = 1;
  bindHold(hb, () => { on = true; }, () => { on = false; });
  await readyGo(sub);

  const y0 = H * 0.32, bh = H * 0.36, zx0 = W * 0.38, zx1 = W * 0.62, speed = W / 3.2;
  const TOTAL = 8;
  const oils = [], bubbles = [];
  let spawned = 0, next = 0.2, left = 0, cleaned = 0, stripe = 0;

  await loop((dt) => {
    next -= dt;
    if (spawned < TOTAL && next <= 0) {
      oils.push({ x: -20, y: y0 + rand(14, bh - 14), r: rand(9, 15), c: 1, done: false });
      spawned++; next = rand(0.9, 1.6);
    }
    const active = on && energy > 0;
    energy = clamp(energy + (active ? -0.45 : 0.3) * dt, 0, 1);
    en.style.width = energy * 100 + '%';
    stripe = (stripe + speed * dt) % 40;

    for (const o of oils) {
      o.x += speed * dt;
      if (active && o.x > zx0 && o.x < zx1) o.c -= dt / 0.4;
      if (!o.done && o.x > W + 20) { o.done = true; if (o.c > 0.15) left++; else cleaned++; }
    }
    if (active) for (let i = 0; i < 2; i++) bubbles.push({ x: rand(zx0, zx1), y: y0 + rand(0, bh), r: rand(1.5, 4), v: rand(40, 90) });
    for (const b of bubbles) b.y -= b.v * dt;
    while (bubbles.length && bubbles[0].y < 0) bubbles.shift();

    // 그리기
    ctx.fillStyle = '#0f2a33'; ctx.fillRect(0, 0, W, H);                       // 탈지조 액
    ctx.fillStyle = active ? 'rgba(245,197,24,.18)' : 'rgba(58,123,213,.12)';
    ctx.fillRect(zx0, 0, zx1 - zx0, H);                                         // 전극 구간
    ctx.fillStyle = active ? '#f5c518' : '#556070';
    ctx.fillRect(zx0, y0 - 16, zx1 - zx0, 8); ctx.fillRect(zx0, y0 + bh + 8, zx1 - zx0, 8);
    const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
    g.addColorStop(0, '#e3b08a'); g.addColorStop(0.5, '#d9895a'); g.addColorStop(1, '#a8613a');
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, bh);                              // 소재 띠
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    for (let x = -40 + stripe; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x + 10, y0 + bh); ctx.stroke(); }
    for (const o of oils) {
      if (o.c <= 0) continue;
      ctx.globalAlpha = clamp(o.c, 0, 1);
      ctx.fillStyle = '#1b1410';
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.arc(o.x + o.r * 0.6, o.y - o.r * 0.4, o.r * 0.6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(255,255,255,.7)';
    for (const b of bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e8ecf1'; ctx.font = '13px sans-serif';
    ctx.fillText(`제거 ${cleaned}  남음 ${left}`, 10, 20);
    ctx.fillStyle = '#8a94a3'; ctx.fillText('전극 구간', zx0 + 4, H - 8);

    return !(spawned === TOTAL && oils.every((o) => o.done));
  });
  return { name: '전처리', ok: left <= 1, score: cleaned * 20 };
}

// ② 니켈 도금: 누르고 있는 동안 두께가 쌓이고, 손을 떼면 판정 (한 번)
async function plating(sub) {
  const MAX = 15, TOL = 0.8, target = Math.round(rand(4, 12) * 10) / 10;
  sub.innerHTML = `
    <div class="tip"><b>니켈 도금</b> — 누르고 있으면 도금이 쌓여요. <b>목표 두께</b>에서 손을 떼세요! (기회 1번)</div>
    <div class="plate-wrap">
      <div class="spec">목표 <b>${target.toFixed(1)}</b> µm <span class="muted">±${TOL}</span></div>
      <div class="gauge" id="gg"><div class="band" id="band"></div><div class="tline" id="tl"></div><div class="layer" id="ly"></div><div class="base">소재</div></div>
      <div class="read"><span id="now">0.0</span> µm</div>
    </div>
    <button class="btn hold" id="hb">누르고 있기</button>`;
  const gg = $('#gg', sub), ly = $('#ly', sub), now = $('#now', sub), hb = $('#hb', sub);
  const usable = gg.clientHeight - 24, px = (v) => (v / MAX) * usable;
  $('#tl', sub).style.bottom = 24 + px(target) - 1 + 'px';
  Object.assign($('#band', sub).style, { bottom: 24 + px(target - TOL) + 'px', height: px(TOL * 2) + 'px' });

  let state = 'ready', t = 0, th = 0;
  await new Promise((resolve) => {
    bindHold(hb, () => {
      if (state !== 'ready') return;
      state = 'plating';
      loop((dt) => {
        if (state !== 'plating') return false;
        t += dt;
        th += 2.3 * (1 + 0.15 * Math.sin(t * 4.3)) * dt;
        if (th >= MAX) { th = MAX; state = 'done'; resolve(); }
        ly.style.height = px(th) + 'px';
        now.textContent = th.toFixed(1);
        return state === 'plating';
      });
    }, () => { if (state === 'plating') { state = 'done'; resolve(); } });
  });
  hb.disabled = true;
  const err = Math.abs(th - target), ok = err <= TOL;
  now.textContent = th.toFixed(2);
  ly.classList.add(ok ? 'ok' : 'ng');
  hb.textContent = ok ? `합격! 오차 ${(th - target).toFixed(2)}` : (th > target ? '과도금!' : '도금 부족!');
  await sleep(1200);
  return { name: '니켈 도금', ok, score: ok ? 100 + Math.round((1 - err / TOL) * 100) : 0 };
}

// ③ 후처리(크로메이트): 약한 전류를 좁은 구간에 유지해 크롬 피막을 올린다
async function chromate(sub) {
  const DUR = 10, Z0 = 10, Z1 = 24;
  sub.innerHTML = `
    <div class="tip"><b>후처리</b> — 크롬 피막은 <b>약한 전류</b>로! 살짝살짝 탭해서 바늘을 초록 구간에 붙잡아 두세요.</div>
    <div class="meter"><div class="mz" style="left:${Z0}%;width:${Z1 - Z0}%"></div><div class="needle" id="nd"></div>
      <div class="scale"><span>0</span><span>전류</span><span>MAX</span></div></div>
    <div class="timebar"><div id="tb"></div></div>
    <div class="pct" id="pct">유지율 0%</div>
    <button class="btn hold" id="hb">탭! 탭!</button>`;
  const nd = $('#nd', sub), tb = $('#tb', sub), pct = $('#pct', sub), hb = $('#hb', sub);
  let v = 0, t = 0, inG = 0, running = false;
  hb.addEventListener('pointerdown', (e) => { e.preventDefault(); if (running) v += rand(6, 10); });
  hb.addEventListener('contextmenu', (e) => e.preventDefault());
  await readyGo(sub);
  running = true;
  await loop((dt) => {
    t += dt;
    v += (-14 + rand(-10, 10)) * dt;
    v = clamp(v, 0, 100);
    if (v >= Z0 && v <= Z1) inG += dt;
    nd.style.left = v + '%';
    tb.style.width = (t / DUR) * 100 + '%';
    pct.textContent = `유지율 ${Math.round((inG / Math.max(t, 0.01)) * 100)}%`;
    return t < DUR;
  });
  running = false;
  const rate = inG / DUR, ok = rate >= 0.6;
  pct.innerHTML = `유지율 ${Math.round(rate * 100)}% — <span style="color:${ok ? 'var(--ok)' : 'var(--bad)'}">${ok ? '피막 양호' : '피막 불량'}</span>`;
  hb.disabled = true;
  await sleep(1200);
  return { name: '후처리', ok, score: Math.round(rate * 200) };
}
