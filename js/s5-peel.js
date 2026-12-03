// 5. 신뢰성 실험 — 간이 리드탭(소재 + PP 필름)을 전해액에 24시간 → 필름 박리 강도 확인
STAGES.push({
  name: '신뢰성 실험', short: '신뢰성',
  desc: '소재 조각에 PP 필름을 융착해 <b>간이 리드탭</b>을 만들고, <b>전해액</b>에 24시간 담근 뒤 필름을 강제로 떼어 <b>박리 강도</b>를 확인합니다.',
  how: '꾹 눌러 필름을 융착하고, 전해액에 24시간 담근 뒤, 박리 그래프를 보고 합격인지 판정하세요. 평탄한 구간이 빨간 기준선보다 위면 합격입니다.',
  defect: 'DBT NG',
  cause: '후처리(크롬 피막)가 잘못되어 전해액 속에서 PP 필름이 쉽게 떨어졌습니다.',
  lesson: '신뢰성 실험은 고객 배터리 안 환경(전해액)에서도 필름이 잘 붙어 있는지 확인합니다.',

  async run(area, G) {
    // ① 융착
    area.innerHTML = `
      <p class="tip">소재 조각에 PP 필름을 올렸습니다. 버튼을 꾹 눌러 열로 융착하세요.</p>
      <canvas class="cv" id="cv"></canvas>
      <div class="bar"><div id="pg"></div></div>
      <button class="btn" id="hb">꾹 누르기</button>`;
    let cv = $('#cv', area);
    const pg = $('#pg', area), hb = $('#hb', area);
    let { ctx, w, h } = pixCanvas(cv);
    let on = false, p = 0, pressY = 0, sizzleT = 0;
    const sparks = [];
    bindHold(hb, () => { on = true; SFX.press(); }, () => { on = false; });

    const mx = Math.round(w / 2 - 22), my = Math.round(h * 0.45), mw = 44, mh = Math.round(h * 0.42);
    const fx = Math.round(w / 2 - 7), fw = 14;
    function drawWeld() {
      rect(ctx, 0, 0, w, h, C.wall);
      rect(ctx, 0, my + mh, w, h - my - mh, C.niDD);
      rect(ctx, mx, my, mw, mh, C.ni); rect(ctx, mx, my, mw, 1, C.niL); rect(ctx, mx + mw - 1, my, 1, mh, C.niD);
      const fc = p >= 1 ? '#b9b39a' : '#e9e6da';
      rect(ctx, fx, my - 20, fw, mh + 26, fc);
      rect(ctx, fx, my - 20, 1, mh + 26, C.niL);
      // 히터 프레스
      const py = Math.round(6 + pressY * (my - 22 - 6));
      rect(ctx, w / 2 - 2, 0, 4, py, C.niDD);
      rect(ctx, mx - 4, py, mw + 8, 10, on ? C.ng : C.niD); rect(ctx, mx - 4, py + 9, mw + 8, 1, C.ink);
      for (const s of sparks) rect(ctx, s.x, s.y, 1, 1, s.c);
      ptext(ctx, '소재', mx + 2, my + mh - 10, C.niDD);
      ptext(ctx, 'PP 필름', fx + fw + 3, my - 18, C.niL);
    }
    await loop((dt) => {
      p = clamp(p + (on ? dt / 1.2 : -dt * 0.4), 0, 1);
      pressY = clamp(pressY + (on ? 6 : -4) * dt, 0, 1);
      if (on && pressY >= 1) {
        for (let i = 0; i < 2; i++) sparks.push({ x: rand(fx - 4, fx + fw + 4), y: my - 22, vx: rand(-20, 20), vy: rand(-30, -10), life: 0.5, c: Math.random() < 0.5 ? C.yel : C.ng });
        sizzleT -= dt; if (sizzleT <= 0) { SFX.zap(); sizzleT = 0.07; }
      }
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
      for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
      pg.style.width = p * 100 + '%';
      drawWeld();
      return p < 1;
    });
    on = false; hb.disabled = true; hb.textContent = '융착 완료';
    SFX.ok(); feedbackAt('medium', cv, [C.yel, C.ng, C.niL]);
    await loop((dt) => { pressY = Math.max(0, pressY - 4 * dt); drawWeld(); return pressY > 0; });
    await sleep(500);

    // ② 전해액 24시간
    area.innerHTML = `
      <p class="tip">간이 리드탭을 배터리 속과 같은 <b>전해액</b>에 담가 24시간 둡니다.</p>
      <canvas class="cv" id="cv"></canvas>
      <p class="readout" id="ck">0<small>시간</small></p>`;
    cv = $('#cv', area);
    ({ ctx, w, h } = pixCanvas(cv));
    const ck = $('#ck', area), bub = [];
    let t = 0;
    const bx = Math.round(w / 2 - 26), by = Math.round(h * 0.22), bw = 52, bh = Math.round(h * 0.7);
    await loop((dt) => {
      t += dt;
      const hours = Math.min(24, Math.floor((t / 2.4) * 24));
      ck.innerHTML = `${hours}<small>시간</small>`;
      if (Math.random() < 0.3) bub.push({ x: rand(bx + 3, bx + bw - 3), y: by + bh - 3, v: rand(8, 16) });
      for (const b of bub) b.y -= b.v * dt;
      for (let i = bub.length - 1; i >= 0; i--) if (bub[i].y < by + bh * 0.3) bub.splice(i, 1);
      rect(ctx, 0, 0, w, h, C.wall);
      // 벽시계: 바늘이 빠르게 돈다
      const cx = w - 22, cy = 20;
      disc(ctx, cx, cy, 12, C.ink); disc(ctx, cx, cy, 11, C.niL);
      const a = (hours / 12) * Math.PI * 2 - Math.PI / 2;
      pline(ctx, cx, cy, cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, C.ink);
      pline(ctx, cx, cy, cx + Math.cos(t * 30) * 10, cy + Math.sin(t * 30) * 10, C.ng);
      // 비커
      rect(ctx, bx - 1, by, 1, bh + 1, C.niL); rect(ctx, bx + bw, by, 1, bh + 1, C.niL); rect(ctx, bx - 1, by + bh, bw + 2, 1, C.niL);
      rect(ctx, bx, by + Math.round(bh * 0.3), bw, Math.round(bh * 0.7), '#3f6fa8');
      rect(ctx, bx, by + Math.round(bh * 0.3), bw, 1, '#7fa8d8');
      rect(ctx, bx + bw / 2 - 5, by - 10, 10, bh - 6, C.ni); rect(ctx, bx + bw / 2 - 2, by - 14, 4, bh - 2, '#b9b39a');
      for (const b of bub) rect(ctx, b.x, b.y, 1, 1, '#a9c8ee');
      ptext(ctx, '전해액', bx + bw + 4, by + bh - 10, '#a9c8ee');
      return t < 2.6;
    });
    ck.innerHTML = '24<small>시간 경과</small>';
    SFX.ok();
    await sleep(600);

    // ③ 박리 시험 그래프
    const actualOk = !G.postFail;
    area.innerHTML = `
      <p class="tip">시험기가 필름을 당겨 떼어 냅니다. 그래프가 다 그려지면 판정하세요. 평탄한 구간이 <b>빨간 기준선 위</b>면 합격입니다.</p>
      <canvas class="cv" id="cv"></canvas>
      <div class="judge" style="display:flex;gap:12px"><button class="btn ok" id="pass" disabled style="flex:1">합격</button><button class="btn ng" id="fail" disabled style="flex:1">불합격<small>DBT NG</small></button></div>`;
    cv = $('#cv', area);
    ({ ctx, w, h } = pixCanvas(cv));
    const N = 120, plateau = actualOk ? rand(1.3, 1.5) : rand(0.55, 0.75);
    const dipX = rand(0.5, 0.8), ph = rand(0, 6);
    const ys = Array.from({ length: N }, (_, i) => {
      const x = i / (N - 1);
      if (x < 0.1) return (x / 0.1) * plateau * 1.12;
      const settle = x < 0.14 ? plateau * 1.12 - ((x - 0.1) / 0.04) * plateau * 0.1 : plateau;
      return settle + 0.04 * Math.sin(x * 15 + ph) - 0.22 * plateau * Math.exp(-(((x - dipX) / 0.025) ** 2)) + rand(-0.015, 0.015);
    });
    const L = 14, R = w - 4, T = 6, B = h - 12, maxY = 2;
    const X = (i) => L + (i / (N - 1)) * (R - L), Y = (v) => B - (v / maxY) * (B - T);

    function frame(n) {
      rect(ctx, 0, 0, w, h, '#0f1f28');
      for (let gy = 0; gy <= 4; gy++) for (let x = L; x < R; x += 3) rect(ctx, x, Math.round(T + ((B - T) * gy) / 4), 1, 1, '#25404c');
      rect(ctx, L, T, 1, B - T + 1, C.niD); rect(ctx, L, B, R - L, 1, C.niD);
      ptext(ctx, '하중', 2, T, C.niD);
      ptext(ctx, '당긴 거리', R, B + 2, C.niD, 'right');
      for (let x = L; x < R; x += 4) rect(ctx, x, Math.round(Y(1)), 2, 1, C.ng);
      ptext(ctx, '기준', R - 2, Math.round(Y(1)) - 10, C.ng, 'right');
      for (let i = 1; i < n; i++) pline(ctx, X(i - 1), Y(ys[i - 1]), X(i), Y(ys[i]), C.yel);
      if (n < N) disc(ctx, X(n - 1), Y(ys[n - 1]), 1, C.niL);
    }
    t = 0;
    let tickT = 0;
    await loop((dt) => {
      t += dt; tickT -= dt; if (tickT <= 0) { SFX.tick(); tickT = 0.15; }
      frame(Math.min(N, Math.floor((t / 4) * N) + 1));
      return t < 4;
    });
    frame(N);

    const pass = $('#pass', area), fail = $('#fail', area);
    pass.disabled = fail.disabled = false;
    const choice = await Promise.race([once(pass).then(() => true), once(fail).then(() => false)]);
    const correct = choice === actualOk;
    return {
      ok: actualOk,
      score: correct ? 150 : 0,
      detail: `${correct ? '판정이 맞았습니다.' : '판정이 틀렸습니다.'} 평탄한 구간이 기준선 ${actualOk ? '위에 있어 합격입니다.' : '아래에 있어 DBT NG입니다.'}`
        + (G.postFail ? '<br>원인은 연속 라인의 후처리(크롬 피막) 실패입니다.' : ''),
    };
  },
});
