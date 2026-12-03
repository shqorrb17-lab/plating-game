// 1. 소재 투입 — 에어밸런서로 코일을 잡아 언와인더 축에 건다
STAGES.push({
  name: '소재 투입', short: '투입',
  desc: '사람 몸만 한 구리 코일을 <b>에어밸런서</b>로 들어 올려 <b>언와인더</b> 축에 겁니다.',
  warn: '끼임 주의. 코일과 축 사이에 손을 넣지 마세요.',
  how: '코일을 끌어서 가운데 구멍을 축의 노란 화살표에 맞추고 1초 동안 그대로 두세요. 축 근처에서 빠르게 움직이면 코일이 찍힙니다.',
  defect: '측면 찍힘',
  cause: '코일 중심이 어긋난 채 축에 부딪혀 코일 측면이 찍혔습니다.',
  lesson: '무거운 코일은 에어밸런서로 천천히, 중심을 맞춰 겁니다.',

  run(area) {
    return new Promise((resolve) => {
      area.innerHTML = `
        <div class="hud"><span>남은 시간 <b id="tm">15.0</b></span><span id="st">코일을 끌어 보세요</span></div>
        <canvas class="cv" id="cv"></canvas>`;
      const cv = $('#cv', area), tm = $('#tm', area), st = $('#st', area);
      const { ctx, w, h, k } = pixCanvas(cv);
      const W = cv.clientWidth, H = cv.clientHeight;

      // 크기·위치(화면 px 기준). 그릴 때 k를 곱해 픽셀 좌표로 바꾼다.
      const R = Math.min(W * 0.3, H * 0.24, 110);
      const SR = R * 0.26;
      const sx = W * 0.68, sy = H * 0.58;
      const floorY = Math.round(h * 0.84);

      // 코일 스프라이트(가운데 구멍이 뚫린 구리 도넛)를 미리 그려 둔다
      const cr = Math.round(R * k), hr = Math.round(cr * 0.3);
      const spr = document.createElement('canvas'); spr.width = spr.height = cr * 2 + 3;
      const sc = spr.getContext('2d');
      disc(sc, cr + 1, cr + 1, cr, C.ink); disc(sc, cr + 1, cr + 1, cr - 1, C.cuD); disc(sc, cr + 1, cr + 1, cr - 2, C.cu);
      for (let r = hr + 2; r < cr - 2; r += 3) ring(sc, cr + 1, cr + 1, r, C.cuL);
      for (let r = hr + 3; r < cr - 2; r += 6) ring(sc, cr + 1, cr + 1, r, C.cuD, 0.35);
      disc(sc, cr + 1, cr + 1, hr + 1, C.cuD);
      sc.globalCompositeOperation = 'destination-out'; disc(sc, cr + 1, cr + 1, hr, '#000');

      let x = W * 0.28, y = H * 0.3, vx = 0, vy = 0, tx = x, ty = y;
      let drag = false, ox = 0, oy = 0, hold = 0, time = 15, done = false, flashT = 0;
      const K = 30, DAMP = 6, CRASH_SPEED = 280;

      const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); SFX.unlock();
        const [px, py] = pos(e);
        drag = true; ox = x - px; oy = y - py; tx = x; ty = y;
        try { cv.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
      });
      cv.addEventListener('pointermove', (e) => { if (!drag) return; const [px, py] = pos(e); tx = px + ox; ty = py + oy; });
      const up = () => { drag = false; };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);

      function draw(state) {
        // 벽, 바닥
        rect(ctx, 0, 0, w, h, C.wall);
        for (let xx = 0; xx < w; xx += 20) rect(ctx, xx, 0, 1, floorY, C.wallD);
        rect(ctx, 0, floorY, w, h - floorY, C.floor);
        rect(ctx, 0, floorY + 3, w, 2, C.yel);
        for (let xx = 4; xx < w; xx += 14) rect(ctx, xx, floorY + 8, 6, 1, C.floorD);
        // 끼임 주의 표지
        hazard(ctx, 4, 14, 26, 4);
        rect(ctx, 4, 18, 26, 12, C.niL);
        ptext(ctx, '끼임', 8, 20, C.ng);
        // 에어밸런서 레일과 호이스트
        rect(ctx, 0, 3, w, 4, C.niDD); rect(ctx, 0, 3, w, 1, C.niD);
        const cx = x * k, cy = y * k;
        rect(ctx, cx - 6, 6, 12, 6, C.yel); rect(ctx, cx - 6, 11, 12, 1, C.yelD);
        pline(ctx, cx, 12, cx, cy - cr + 2, C.niD);
        rect(ctx, cx - 2, cy - cr - 1, 5, 3, C.niDD);
        // 언와인더 본체와 축
        const ax = sx * k, ay = sy * k, ar = Math.max(3, Math.round(SR * k));
        rect(ctx, ax - ar - 3, ay, ar * 2 + 7, floorY - ay, C.niD);
        rect(ctx, ax - ar - 3, ay, 2, floorY - ay, C.niL);
        rect(ctx, ax - ar - 6, floorY - 3, ar * 2 + 13, 3, C.niDD);
        disc(ctx, ax, ay, ar + 1, C.ink); disc(ctx, ax, ay, ar, C.niD); disc(ctx, ax - 1, ay - 1, ar - 1, C.ni);
        // 코일
        ctx.drawImage(spr, Math.round(cx - cr - 1), Math.round(cy - cr - 1));
        if (state === 'near') ring(ctx, cx, cy, cr + 2, C.ng, 1, 3);
        if (state === 'aligned') ring(ctx, cx, cy, cr + 2, C.okL);
        // 목표 표시: 축 위의 노란 화살표와 점선 원(코일 앞에 보이게)
        ring(ctx, ax, ay, ar + 3, C.yel, 1, 2);
        for (let i = 0; i < 3; i++) rect(ctx, ax - i, ay - 1 + i, i * 2 + 1, 1, C.yel);
        // 유지 진행도
        if (hold > 0) ring(ctx, ax, ay, ar + 6, C.okL, clamp(hold, 0, 1));
        if (flashT > 0) { ctx.globalAlpha = flashT; rect(ctx, 0, 0, w, h, C.niL); ctx.globalAlpha = 1; }
      }

      const finish = (ok, detail) => {
        if (done) return; done = true;
        if (ok) {
          x = sx; y = sy; vx = vy = 0; hold = 1; flashT = 0.5;
          st.textContent = '장착 완료'; SFX.clunk();
          const r = cv.getBoundingClientRect(); feedback('large', r.left + sx, r.top + sy, [C.yel, C.niL, C.cuL]);
        } else {
          st.textContent = detail; SFX.crash(); feedback('large'); vib([120, 60, 120]);
        }
        loop((dt) => { flashT = Math.max(0, flashT - dt * 2); draw(ok ? 'aligned' : 'near'); return flashT > 0; });
        setTimeout(() => resolve({ ok, score: ok ? 100 + Math.round(time * 10) : 0, detail }), 1000);
      };

      loop((dt) => {
        if (done) return false;
        time -= dt;
        let axx = -DAMP * vx, ayy = -DAMP * vy;
        if (drag) { axx += K * (tx - x); ayy += K * (ty - y); }
        vx += axx * dt; vy += ayy * dt;
        x += vx * dt; y += vy * dt;
        if (x < R) { x = R; vx = 0; } if (x > W - R) { x = W - R; vx = 0; }
        if (y < R + 20) { y = R + 20; vy = 0; } if (y > H - R) { y = H - R; vy = 0; }

        const d = Math.hypot(x - sx, y - sy), sp = Math.hypot(vx, vy);
        const aligned = d < SR * 0.45;
        const near = d < R * 0.85 && !aligned;   // 축이 코일 몸통에 걸치는 위치
        if (near && sp > CRASH_SPEED) { finish(false, '축에 세게 부딪혔어요'); return false; }
        if (aligned) {
          if (hold === 0) SFX.tick();
          hold += dt; st.textContent = '그대로 유지하세요';
        } else {
          hold = Math.max(0, hold - dt * 2);
          st.textContent = near ? '천천히, 찍힘 주의' : '구멍을 축에 맞추세요';
        }
        draw(aligned ? 'aligned' : near ? 'near' : '');
        if (hold >= 1) { finish(true); return false; }
        if (time <= 0) { time = 0; tm.textContent = '0.0'; finish(false, '시간 안에 걸지 못했어요'); return false; }
        tm.textContent = time.toFixed(1);
        return true;
      });
    });
  },
});
