// 4. 분할 — 원롤을 고객 길이로 자르면서(타코미터 자동) 비전 카메라로 외관 불량을 잡는다
STAGES.push({
  name: '분할', short: '분할',
  desc: '2,000m가 넘는 원롤을 고객 라인에 맞게<br><b>200~300m</b>로 잘라 줍니다.<br>길이는 타코미터가 자동으로 맞추고,<br><b>비전 검사기</b>가 외관을 검사해요.',
  how: '비전 카메라 화면에 지나가는 <b>얼룩</b>을 탭해서 체크하세요.<br>놓치면 <b>불량 유출</b>, 깨끗한 곳을 누르면 과검출 감점!',
  defect: '불량 유출',
  cause: '비전 검사에서 얼룩을 놓치면 불량 소재가 고객에게 갑니다.',
  lesson: '분할 공정의 비전 검사기는 고객에게 가기 전 마지막 외관 관문입니다.',

  run(area, G) {
    return new Promise(async (resolve) => {
      const ROLL_LEN = 250, ROLL_SEC = 10, ROLLS = 3;
      const extra = G.lineFails * 3;                  // 연속 라인 실패만큼 얼룩 증가
      const TOTAL = 5 + extra;
      area.innerHTML = `
        <div class="hud"><span>롤 <b id="roll">1</b>/${ROLLS}</span><span><b id="m">0</b> m / ${ROLL_LEN} m</span><span>체크 <b id="cg">0</b> · 유출 <b id="ms">0</b></span></div>
        <div class="cam"><canvas class="cv" id="cv"></canvas><div class="rec">● VISION CAM</div></div>
        <div class="tip">${extra ? `⚠️ 연속 라인 불량으로 <b>얼룩이 ${extra}개 더</b> 지나갑니다!` : '얼룩이 보이면 바로 탭!'}</div>`;
      const cv = $('#cv', area), rollEl = $('#roll', area), mEl = $('#m', area), cgEl = $('#cg', area), msEl = $('#ms', area);
      const { ctx, W, H } = fitCanvas(cv);
      const bx0 = W * 0.18, bx1 = W * 0.82, speed = H / 2.2;

      // 얼룩 등장 시각을 미리 흩어 놓는다
      const times = Array.from({ length: TOTAL }, () => rand(0.6, ROLL_SEC * ROLLS - 1.5)).sort((a, b) => a - b);
      const stains = [], fx = [];
      let t = 0, caught = 0, missed = 0, falseHit = 0, roll = 1, flash = 0, stripe = 0;

      cv.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
        const hit = stains.find((s) => !s.marked && Math.hypot(s.x - px, s.y - py) < s.r + 18);
        if (hit) { hit.marked = true; caught++; vib(20); cgEl.textContent = caught; }
        else { falseHit++; fx.push({ x: px, y: py, life: 0.6 }); vib([30, 30, 30]); }
      });

      await readyGo(area.querySelector('.cam'), '라인 가동…');

      await loop((dt) => {
        t += dt;
        while (times.length && times[0] <= t) {
          times.shift();
          const r = rand(9, 15);
          stains.push({ x: rand(bx0 + r + 6, bx1 - r - 6), y: -r, r, marked: false, a: rand(0, 6), out: false });
        }
        for (const s of stains) {
          s.y += speed * dt;
          if (!s.out && s.y > H + s.r) { s.out = true; if (!s.marked) { missed++; msEl.textContent = missed; fx.push({ x: s.x, y: H - 20, life: 0.8, text: '유출!' }); } }
        }
        const r = Math.min(ROLLS, Math.floor(t / ROLL_SEC) + 1);
        if (r !== roll) { roll = r; flash = 1.1; rollEl.textContent = roll; }
        const meter = t >= ROLL_SEC * ROLLS ? ROLL_LEN : Math.floor(((t % ROLL_SEC) / ROLL_SEC) * ROLL_LEN);
        mEl.textContent = meter;
        stripe = (stripe + speed * dt) % 30;
        flash = Math.max(0, flash - dt);
        for (const f of fx) f.life -= dt;

        // 그리기
        ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createLinearGradient(bx0, 0, bx1, 0);
        g.addColorStop(0, '#9aa3ac'); g.addColorStop(0.5, '#e4e8ec'); g.addColorStop(1, '#9aa3ac');
        ctx.fillStyle = g; ctx.fillRect(bx0, 0, bx1 - bx0, H);
        ctx.strokeStyle = 'rgba(0,0,0,.07)';
        for (let y = -30 + stripe; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(bx0, y); ctx.lineTo(bx1, y); ctx.stroke(); }
        for (const s of stains) {
          if (s.out) continue;
          ctx.fillStyle = 'rgba(110, 80, 50, .75)';
          ctx.beginPath();
          for (let k = 0; k < 3; k++) ctx.arc(s.x + Math.cos(s.a + k * 2) * s.r * 0.45, s.y + Math.sin(s.a + k * 2) * s.r * 0.45, s.r * 0.7, 0, 7);
          ctx.fill();
          if (s.marked) {
            ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 2.5;
            ctx.strokeRect(s.x - s.r - 6, s.y - s.r - 6, (s.r + 6) * 2, (s.r + 6) * 2);
            ctx.lineWidth = 1;
          }
        }
        // 카메라 프레임
        ctx.strokeStyle = 'rgba(76,195,138,.8)'; ctx.lineWidth = 2;
        const c = 18, m = 10;
        [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => {
          ctx.beginPath(); ctx.moveTo(x, y + c * sy); ctx.lineTo(x, y); ctx.lineTo(x + c * sx, y); ctx.stroke();
        });
        ctx.lineWidth = 1;
        for (const f of fx) {
          if (f.life <= 0) continue;
          ctx.globalAlpha = clamp(f.life * 2, 0, 1);
          ctx.fillStyle = '#ff4d4d'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(f.text || '✕ 과검출', f.x, f.y);
          ctx.textAlign = 'left'; ctx.globalAlpha = 1;
        }
        if (flash > 0) {
          ctx.fillStyle = `rgba(224,178,74,${Math.min(1, flash)})`;
          ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(`✂ ${ROLL_LEN}m 컷 — ${roll - 1}번 롤 완료`, W / 2, H / 2);
          ctx.textAlign = 'left';
        }
        return !(t >= ROLL_SEC * ROLLS && times.length === 0 && stains.every((s) => s.out));
      });

      const ok = missed === 0;
      resolve({
        ok,
        score: Math.max(0, caught * 30 - falseHit * 10),
        detail: `얼룩 ${TOTAL}개 중 <b>${caught}개 체크</b> · 유출 ${missed} · 과검출 ${falseHit}`
          + (extra ? `<br>연속 라인 불량 때문에 얼룩이 ${extra}개 더 생겼어요` : ''),
      });
    });
  },
});
