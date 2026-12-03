// 4. 분할 — 원롤을 고객 길이로 자르면서(타코미터 자동) 비전 카메라로 외관 불량을 잡는다
STAGES.push({
  name: '분할', short: '분할',
  desc: '2,000m가 넘는 원롤을 고객 라인에 맞게 <b>200~300m</b>로 잘라 줍니다. 길이는 타코미터가 자동으로 맞추고, <b>비전 검사기</b>가 외관을 검사합니다.',
  how: '비전 카메라 화면에 지나가는 얼룩을 눌러 체크하세요. 놓치면 불량 유출, 깨끗한 곳을 누르면 과검출로 감점됩니다.',
  defect: '불량 유출',
  cause: '비전 검사에서 얼룩을 놓쳐 불량 소재가 고객에게 갈 뻔했습니다.',
  lesson: '분할 공정의 비전 검사기는 고객에게 가기 전 마지막 외관 관문입니다.',

  run(area, G) {
    return new Promise(async (resolve) => {
      const ROLL_LEN = 250, ROLL_SEC = 10, ROLLS = 3;
      const extra = G.lineFails * 3;                  // 연속 라인 실패만큼 얼룩 증가
      const TOTAL = 5 + extra;
      area.innerHTML = `
        <div class="hud"><span>롤 <b id="roll">1</b> / ${ROLLS}</span><span><b id="m">0</b> / ${ROLL_LEN}m</span><span>체크 <b id="cg">0</b> 유출 <b id="ms">0</b></span></div>
        <div class="cam"><canvas class="cv" id="cv"></canvas></div>
        <p class="tip">${extra ? `연속 라인 불량 때문에 얼룩이 <b>${extra}개 더</b> 지나갑니다.` : '얼룩이 보이면 바로 누르세요.'}</p>`;
      const cv = $('#cv', area), rollEl = $('#roll', area), mEl = $('#m', area), cgEl = $('#cg', area), msEl = $('#ms', area);
      const { ctx, w, h, k } = pixCanvas(cv);
      const bx0 = Math.round(w * 0.16), bx1 = Math.round(w * 0.84), speed = h / 2.2;

      const times = Array.from({ length: TOTAL }, () => rand(0.6, ROLL_SEC * ROLLS - 1.5)).sort((a, b) => a - b);
      const stains = [], fx = [];
      let t = 0, caught = 0, missed = 0, falseHit = 0, roll = 1, flash = 0;

      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault(); SFX.unlock();
        const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k;
        const hit = stains.find((s) => !s.marked && !s.out && Math.hypot(s.x - px, s.y - py) < s.r + 7);
        if (hit) { hit.marked = true; caught++; cgEl.textContent = caught; SFX.mark(); vib(20); feedback('small', e.clientX, e.clientY, [C.ng, C.yel]); }
        else { falseHit++; fx.push({ x: px, y: py, life: 0.6, text: '과검출' }); SFX.miss(); vib([30, 30, 30]); }
      });

      function draw() {
        rect(ctx, 0, 0, w, h, C.ink);
        // 소재(니켈 도금된 은색 띠)
        rect(ctx, bx0, 0, bx1 - bx0, h, C.ni);
        rect(ctx, bx0, 0, 2, h, C.niL); rect(ctx, bx1 - 2, 0, 2, h, C.niD);
        for (let y = (t * speed) % 9 - 9; y < h; y += 9) rect(ctx, bx0 + 3, y, bx1 - bx0 - 6, 1, '#c3cbd2');
        for (const s of stains) {
          if (s.out) continue;
          for (const [dx, dy, rr] of s.blobs) disc(ctx, s.x + dx, s.y + dy, rr, '#6b5034');
          disc(ctx, s.x, s.y, Math.max(1, s.r - 3), '#4a3622');
          if (s.marked) {
            const m = s.r + 3;
            for (let i = -m; i <= m; i++) {
              rect(ctx, s.x + i, s.y - m, 1, 1, C.ng); rect(ctx, s.x + i, s.y + m, 1, 1, C.ng);
              rect(ctx, s.x - m, s.y + i, 1, 1, C.ng); rect(ctx, s.x + m, s.y + i, 1, 1, C.ng);
            }
          }
        }
        // 카메라 모서리 표시, 녹화 표시
        const c = 8, m = 3;
        [[m, m, 1, 1], [w - m - 1, m, -1, 1], [m, h - m - 1, 1, -1], [w - m - 1, h - m - 1, -1, -1]].forEach(([x, y, sx, sy]) => {
          rect(ctx, sx > 0 ? x : x - c + 1, y, c, 1, C.okL); rect(ctx, x, sy > 0 ? y : y - c + 1, 1, c, C.okL);
        });
        if (Math.floor(t * 2) % 2 === 0) disc(ctx, 9, 10, 2, C.ng);
        ptext(ctx, '비전', 14, 6, C.okL);
        for (const f of fx) if (f.life > 0) ptext(ctx, f.text, f.x, f.y - 4, f.life > 0.3 ? C.ng : C.ngD, 'center');
        if (flash > 0) {
          rect(ctx, 0, h / 2 - 9, w, 18, C.yel);
          ptext(ctx, `${roll - 1}번 롤 ${ROLL_LEN}m 컷`, w / 2, h / 2 - 4, C.ink, 'center');
        }
      }

      draw();
      await readyGo(area.querySelector('.cam'));

      await loop((dt) => {
        t += dt;
        while (times.length && times[0] <= t) {
          times.shift();
          const r = Math.round(rand(4, 6));
          const blobs = [0, 1, 2].map((i) => [Math.round(Math.cos(i * 2.1 + r) * r * 0.5), Math.round(Math.sin(i * 2.1 + r) * r * 0.5), Math.max(2, r - 1)]);
          stains.push({ x: Math.round(rand(bx0 + r + 3, bx1 - r - 3)), y: -r, r, blobs, marked: false, out: false });
        }
        for (const s of stains) {
          s.y += speed * dt;
          if (!s.out && s.y > h + s.r) {
            s.out = true;
            if (!s.marked) { missed++; msEl.textContent = missed; fx.push({ x: s.x, y: h - 8, life: 0.8, text: '유출' }); SFX.miss(); addTrauma(0.35); }
          }
        }
        const r = Math.min(ROLLS, Math.floor(t / ROLL_SEC) + 1);
        if (r !== roll) { roll = r; flash = 1.1; rollEl.textContent = roll; SFX.cut(); }
        mEl.textContent = t >= ROLL_SEC * ROLLS ? ROLL_LEN : Math.floor(((t % ROLL_SEC) / ROLL_SEC) * ROLL_LEN);
        flash = Math.max(0, flash - dt);
        for (const f of fx) { f.life -= dt; f.y -= 10 * dt; }
        draw();
        return !(t >= ROLL_SEC * ROLLS && times.length === 0 && stains.every((s) => s.out));
      });

      SFX.cut();
      resolve({
        ok: missed === 0,
        score: Math.max(0, caught * 30 - falseHit * 10),
        detail: `얼룩 ${TOTAL}개 중 ${caught}개를 체크했습니다. 유출 ${missed}개, 과검출 ${falseHit}번.`
          + (extra ? `<br>연속 라인 불량 때문에 얼룩이 ${extra}개 더 생겼습니다.` : ''),
      });
    });
  },
});
