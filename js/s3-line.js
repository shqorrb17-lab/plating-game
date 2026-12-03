// 3. 연속 라인 — 전처리 → 수세 → 니켈 도금 → 수세 → 후처리 → 건조 를 한 화면에서 쭉 진행
STAGES.push({
  name: '연속 라인', short: '라인',
  desc: '전처리부터 도금, 후처리, 건조까지 <b>한 라인 안에서 멈추지 않고</b> 이어집니다.',
  how: '미니게임 세 개가 이어집니다. 전처리는 센 전류로 기포를 내 기름을 떼고, 니켈 도금은 목표 두께에서 손을 떼고, 후처리는 약한 전류로 크롬 피막을 올립니다.',
  defect: '표면 얼룩',
  cause: '연속 라인의 한 조가 잘못되어 소재 표면에 얼룩이 남았습니다.',
  lesson: '센 전류(전처리), 두께(도금), 약한 전류(후처리). 하나라도 틀어지면 표면 얼룩이 생깁니다.',

  async run(area, G) {
    const TANKS = ['전처리', '수세', '도금', '수세', '후처리', '건조'];
    area.innerHTML = `<ol class="linemap" id="lm">${TANKS.map((t) => `<li>${t}</li>`).join('')}</ol><div class="sub" id="sub"></div>`;
    const lm = $('#lm', area), sub = $('#sub', area);
    const mark = (i) => [...lm.children].forEach((li, k) => { li.className = k < i ? 'done' : k === i ? 'cur' : ''; });

    const res = [];
    mark(0); res.push(await pretreat(sub));
    mark(1); await transit(sub, 'wash');
    mark(2); res.push(await plating(sub));
    mark(3); await transit(sub, 'wash');
    mark(4); res.push(await chromate(sub));
    mark(5); await transit(sub, 'dry');
    mark(6);

    const fails = res.filter((r) => !r.ok);
    G.lineFails = fails.length;
    G.postFail = !res[2].ok;
    return {
      ok: fails.length === 0,
      score: res.reduce((a, r) => a + r.score, 0),
      detail: res.map((r) => `${r.name} ${r.ok ? '합격' : '실패, 표면 얼룩 발생'}`).join('<br>'),
    };
  },
});

// 수세·건조: 소재가 지나가는 짧은 장면
async function transit(sub, kind) {
  const wash = kind === 'wash';
  sub.innerHTML = `<canvas class="cv" id="cv"></canvas><p class="transit-cap">${wash ? '수세. 물로 약품을 헹궈 냅니다.' : '건조. 따뜻한 바람으로 말립니다.'}</p>`;
  const { ctx, w, h } = pixCanvas($('#cv', sub));
  const drops = [];
  let t = 0;
  await loop((dt) => {
    t += dt;
    rect(ctx, 0, 0, w, h, C.wall);
    const sy = Math.round(h * 0.55);
    rect(ctx, 0, sy, w, 6, C.ni); rect(ctx, 0, sy, w, 1, C.niL); rect(ctx, 0, sy + 5, w, 1, C.niD);
    for (let x = (t * 60) % 12 - 12; x < w; x += 12) rect(ctx, x, sy + 2, 4, 1, C.niD);
    for (let i = 0; i < 4; i++) {
      const nx = Math.round(w * (0.2 + i * 0.2));
      rect(ctx, nx - 4, sy - 22, 9, 4, C.niDD);
      if (Math.random() < 0.8) drops.push({ x: nx + rand(-3, 3), y: sy - 18, v: rand(40, 70), wash });
    }
    for (const d of drops) d.y += d.v * dt * (d.wash ? 1 : 0.6);
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].y > sy) drops.splice(i, 1);
    for (const d of drops) rect(ctx, d.x + (d.wash ? 0 : Math.sin(d.y * 0.5) * 2), d.y, 1, d.wash ? 2 : 1, d.wash ? C.liqL : C.cuL);
    ptext(ctx, wash ? '수세' : '건조', w / 2, 6, C.yel, 'center');
    if (wash && Math.random() < 0.08) SFX.bubble();
    return t < 1.4;
  });
}

// ① 전처리(탈지·산세): 기름이 전극 구간을 지날 때 전류를 걸면 기포가 기름을 떼어 낸다
async function pretreat(sub) {
  sub.innerHTML = `
    <p class="tip">기름(검은 점)이 <b>전극 사이</b>를 지날 때 눌러서 전류를 거세요. 계속 누르면 전력이 바닥납니다.</p>
    <canvas class="cv" id="cv"></canvas>
    <div class="bar energy"><div id="en"></div></div>
    <button class="btn" id="hb">전류 걸기</button>`;
  const cv = $('#cv', sub), en = $('#en', sub), hb = $('#hb', sub);
  const { ctx, w, h } = pixCanvas(cv);
  let on = false, energy = 1;
  bindHold(hb, () => { on = true; }, () => { on = false; });
  en.style.width = '100%';
  await readyGo(sub);

  const y0 = Math.round(h * 0.34), bh = Math.round(h * 0.3), zx0 = Math.round(w * 0.38), zx1 = Math.round(w * 0.62), speed = w / 3.2;
  const TOTAL = 8;
  const oils = [], bubbles = [];
  let spawned = 0, next = 0.2, left = 0, cleaned = 0, t = 0, zapT = 0;

  await loop((dt) => {
    t += dt;
    next -= dt;
    if (spawned < TOTAL && next <= 0) {
      oils.push({ x: -8, y: y0 + rand(5, bh - 5), r: Math.round(rand(2, 4)), c: 1, done: false });
      spawned++; next = rand(0.9, 1.6);
    }
    const active = on && energy > 0;
    energy = clamp(energy + (active ? -0.45 : 0.3) * dt, 0, 1);
    en.style.width = energy * 100 + '%';
    if (active) { zapT -= dt; if (zapT <= 0) { SFX.zap(); zapT = 0.09; } if (Math.random() < 0.25) SFX.bubble(); }

    for (const o of oils) {
      o.x += speed * dt;
      if (active && o.x > zx0 && o.x < zx1 && o.c > 0) { o.c -= dt / 0.4; if (o.c <= 0) { SFX.tick(); for (let i = 0; i < 6; i++) bubbles.push({ x: o.x + rand(-3, 3), y: o.y, v: rand(20, 40), oil: true }); } }
      if (!o.done && o.x > w + 8) { o.done = true; if (o.c > 0.15) { left++; SFX.miss(); addTrauma(0.25); } else { cleaned++; SFX.mark(); addTrauma(0.12); } }
    }
    if (active) for (let i = 0; i < 2; i++) bubbles.push({ x: rand(zx0, zx1), y: y0 + rand(0, bh), v: rand(15, 35) });
    for (const b of bubbles) b.y -= b.v * dt;
    for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].y < 2) bubbles.splice(i, 1);

    // 그리기
    rect(ctx, 0, 0, w, h, C.tankD);
    rect(ctx, 0, 6, w, h - 6, C.liq);
    for (let x = (t * 10) % 8; x < w; x += 8) rect(ctx, x, 6, 4, 1, C.liqL);
    rect(ctx, zx0, 6, zx1 - zx0, h - 6, active ? '#3f9fb0' : C.liq);
    rect(ctx, zx0, y0 - 7, zx1 - zx0, 3, active ? C.yel : C.niDD);
    rect(ctx, zx0, y0 + bh + 4, zx1 - zx0, 3, active ? C.yel : C.niDD);
    if (active && Math.random() < 0.5) pline(ctx, rand(zx0, zx1), y0 - 4, rand(zx0, zx1), y0, C.yel);
    rect(ctx, 0, y0, w, bh, C.cu); rect(ctx, 0, y0, w, 1, C.cuL); rect(ctx, 0, y0 + bh - 1, w, 1, C.cuD);
    for (let x = (t * speed) % 12 - 12; x < w; x += 12) rect(ctx, x, y0 + 2, 1, bh - 4, C.cuD);
    for (const o of oils) {
      if (o.c <= 0) continue;
      const r = Math.max(1, Math.round(o.r * clamp(o.c, 0.3, 1)));
      disc(ctx, o.x, o.y, r, C.ink); disc(ctx, o.x + r * 0.6, o.y - r * 0.4, Math.max(1, r - 1), C.ink);
      rect(ctx, o.x - 1, o.y - 1, 1, 1, '#3b4a52');
    }
    for (const b of bubbles) rect(ctx, b.x, b.y, 1, 1, b.oil ? C.ink : C.niL);
    ptext(ctx, `제거 ${cleaned}`, 3, h - 10, C.niL);
    ptext(ctx, `남음 ${left}`, w - 3, h - 10, left ? '#ff8a80' : C.niL, 'right');
    ptext(ctx, '전극', (zx0 + zx1) / 2, y0 - 16, C.yel, 'center');

    return !(spawned === TOTAL && oils.every((o) => o.done));
  });
  return { name: '전처리', ok: left <= 1, score: cleaned * 20 };
}

// ② 니켈 도금: 누르고 있는 동안 두께가 쌓이고, 손을 떼면 판정 (한 번)
async function plating(sub) {
  const MAX = 15, TOL = 0.8, target = Math.round(rand(4, 12) * 10) / 10;
  sub.innerHTML = `
    <p class="tip">누르고 있으면 니켈이 쌓입니다. 목표 <b>${target.toFixed(1)}µm</b> (±${TOL})에서 손을 떼세요. 기회는 한 번입니다.</p>
    <canvas class="cv" id="cv"></canvas>
    <p class="readout"><span id="now">0.0</span><small> µm</small></p>
    <button class="btn" id="hb">누르고 있기</button>`;
  const cv = $('#cv', sub), now = $('#now', sub), hb = $('#hb', sub);
  const { ctx, w, h } = pixCanvas(cv);
  const gx = Math.round(w / 2 - 16), gw = 32, baseH = 8, top = 6, bottom = h - 4;
  const usable = bottom - baseH - top;
  const yOf = (v) => Math.round(bottom - baseH - (v / MAX) * usable);
  let th = 0, state = 'ready', result = '';
  const bubbles = [];

  function draw() {
    rect(ctx, 0, 0, w, h, C.tankD);
    rect(ctx, gx - 14, top, gw + 28, bottom - top, '#4a6470');               // 도금조
    for (const b of bubbles) rect(ctx, b.x, b.y, 1, 1, C.niL);
    rect(ctx, gx - 1, top, gw + 2, bottom - top, C.ink);
    rect(ctx, gx, top + 1, gw, bottom - top - 1, '#22303a');
    // 공차 구간과 목표선
    const yA = yOf(target + TOL), yB = yOf(target - TOL);
    for (let y = yA; y <= yB; y++) if (y % 2 === 0) rect(ctx, gx, y, gw, 1, '#4f4a24');
    for (let x = gx - 6; x < gx + gw + 6; x += 2) rect(ctx, x, yOf(target), 1, 1, C.yel);
    // 소재(구리)와 니켈층
    rect(ctx, gx, bottom - baseH, gw, baseH, C.cu); rect(ctx, gx, bottom - baseH, gw, 1, C.cuL);
    const yt = yOf(th);
    const col = result === 'ok' ? C.okL : result === 'ng' ? C.ng : C.ni;
    rect(ctx, gx, yt, gw, bottom - baseH - yt, col);
    if (!result) { rect(ctx, gx, yt, gw, 1, C.niL); for (let x = gx + 2; x < gx + gw; x += 5) rect(ctx, x, yt + 2, 2, 1, C.niD); }
    ptext(ctx, '목표', gx + gw + 8, yOf(target) - 4, C.yel);
    ptext(ctx, '소재', gx - 12, bottom - baseH, C.cuL, 'right');
  }
  draw();

  let t = 0, humT = 0;
  await new Promise((resolve) => {
    bindHold(hb, () => {
      if (state !== 'ready') return;
      state = 'plating';
      loop((dt) => {
        if (state !== 'plating') return false;
        t += dt;
        th += 2.3 * (1 + 0.15 * Math.sin(t * 4.3)) * dt;
        if (Math.random() < 0.6) bubbles.push({ x: rand(gx - 12, gx + gw + 12), y: bottom - 2, v: rand(10, 25) });
        humT -= dt; if (humT <= 0) { SFX.hum(th); humT = 0.12; }
        if (th >= MAX) { th = MAX; state = 'done'; resolve(); }
        for (const b of bubbles) b.y -= b.v * dt;
        for (let i = bubbles.length - 1; i >= 0; i--) if (bubbles[i].y < top) bubbles.splice(i, 1);
        now.textContent = th.toFixed(1);
        draw();
        return state === 'plating';
      });
    }, () => { if (state === 'plating') { state = 'done'; resolve(); } });
  });
  hb.disabled = true;
  const err = Math.abs(th - target), ok = err <= TOL;
  result = ok ? 'ok' : 'ng'; draw();
  now.textContent = th.toFixed(2);
  hb.textContent = ok ? `합격, 오차 ${(th - target).toFixed(2)}` : (th > target ? '과도금' : '도금 부족');
  if (ok) { SFX.ok(); feedbackAt('medium', cv, [C.niL, C.okL]); } else { SFX.ng(); feedback('large'); }
  await sleep(1300);
  return { name: '니켈 도금', ok, score: ok ? 100 + Math.round((1 - err / TOL) * 100) : 0 };
}

// ③ 후처리(크로메이트): 약한 전류를 좁은 구간에 유지해 크롬 피막을 올린다
async function chromate(sub) {
  const DUR = 10, Z0 = 10, Z1 = 24;
  sub.innerHTML = `
    <p class="tip">크롬 피막은 <b>약한 전류</b>로 올립니다. 살짝살짝 눌러서 바늘을 초록 구간에 붙잡아 두세요.</p>
    <canvas class="cv" id="cv"></canvas>
    <div class="bar"><div id="tb"></div></div>
    <button class="btn" id="hb">전류 조금 올리기</button>`;
  const cv = $('#cv', sub), tb = $('#tb', sub), hb = $('#hb', sub);
  const { ctx, w, h } = pixCanvas(cv);
  let v = 0, t = 0, inG = 0, running = false, film = 0;
  hb.addEventListener('pointerdown', (e) => { e.preventDefault(); SFX.unlock(); if (running) { v += rand(6, 10); SFX.tick(); } });
  hb.addEventListener('contextmenu', (e) => e.preventDefault());

  function draw(done) {
    rect(ctx, 0, 0, w, h, C.tankD);
    // 전류계
    const mx = 8, mw = w - 16, my = 10, mh = Math.round(h * 0.38);
    rect(ctx, mx - 2, my - 2, mw + 4, mh + 4, C.ink); rect(ctx, mx, my, mw, mh, '#1b2b33');
    const zx = mx + Math.round((Z0 / 100) * mw), zw = Math.round(((Z1 - Z0) / 100) * mw);
    rect(ctx, zx, my, zw, mh, '#2a5c40'); rect(ctx, zx, my, 1, mh, C.okL); rect(ctx, zx + zw, my, 1, mh, C.okL);
    for (let i = 0; i <= 10; i++) rect(ctx, mx + Math.round((i / 10) * mw), my + mh - (i % 5 ? 3 : 6), 1, i % 5 ? 3 : 6, C.niD);
    const nx = mx + Math.round((v / 100) * mw), inZone = v >= Z0 && v <= Z1;
    rect(ctx, nx - 1, my + 2, 3, mh - 4, inZone ? C.okL : C.ng);
    ptext(ctx, '0', mx, my + mh + 4, C.niD); ptext(ctx, '전류', mx + mw / 2, my + mh + 4, C.niD, 'center'); ptext(ctx, '최대', mx + mw, my + mh + 4, C.niD, 'right');
    // 아래: 니켈층 위에 크롬 피막이 쌓이는 모습
    const sy = Math.round(h * 0.68), sw = w - 40;
    rect(ctx, 20, sy, sw, 8, C.ni); rect(ctx, 20, sy + 8, sw, 4, C.cu);
    const fh = Math.round(clamp(film, 0, 1) * 4);
    if (fh) rect(ctx, 20, sy - fh, sw, fh, done && film < 0.6 ? '#8a7a3a' : C.cr);
    ptext(ctx, '크롬 피막', 20, sy - 14, C.cr);
    ptext(ctx, `유지율 ${Math.round((inG / Math.max(t, 0.01)) * 100)}%`, w - 20, sy - 14, C.niL, 'right');
  }
  draw();
  await readyGo(sub);
  running = true;
  await loop((dt) => {
    t += dt;
    v += (-14 + rand(-10, 10)) * dt;
    v = clamp(v, 0, 100);
    if (v >= Z0 && v <= Z1) { inG += dt; film = inG / DUR; }
    tb.style.width = (t / DUR) * 100 + '%';
    draw();
    return t < DUR;
  });
  running = false;
  const rate = inG / DUR, ok = rate >= 0.6;
  draw(true);
  hb.disabled = true;
  hb.textContent = ok ? `피막 양호, 유지율 ${Math.round(rate * 100)}%` : `피막 부족, 유지율 ${Math.round(rate * 100)}%`;
  if (ok) { SFX.ok(); feedbackAt('medium', cv, [C.cr, C.okL]); } else { SFX.ng(); feedback('large'); }
  await sleep(1300);
  return { name: '후처리', ok, score: Math.round(rate * 200) };
}
