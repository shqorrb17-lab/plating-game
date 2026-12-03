// 2. 엣지 — 금형 롤러로 소재 사이드만 눌러 형상을 잡는다. 핵심은 압력 세팅.
STAGES.push({
  name: '엣지', short: '엣지',
  desc: '소재가 롤 사이로 들어가면 <b>금형 롤러</b>가 양옆을 눌러 <b>사이드만</b> 형상을 잡아 줍니다.',
  how: '압력 다이얼을 정하고 시험 가공을 누르세요. 아래 단면을 노란 점선(목표 형상)과 비교해 압력을 고칩니다. 기회는 3번입니다.',
  defect: '치수 아웃',
  cause: '압력이 맞지 않아 사이드 형상이 목표 치수를 벗어났습니다.',
  lesson: '엣지 공정은 압력 세팅이 핵심입니다. 시험 가공으로 단면을 보며 맞춥니다.',

  run(area) {
    return new Promise((resolve) => {
      const target = rand(28, 72), TOL = 7;
      let tries = 3, busy = false, shown = 0;   // shown: 지금 단면에 보이는 압력

      area.innerHTML = `
        <div class="hud"><span>시험 기회 <b id="tries">3</b>번</span><span>점선 모양에 맞추기</span></div>
        <canvas class="cv" id="cv"></canvas>
        <div class="dial"><span>약</span><input type="range" id="p" min="0" max="100" value="50" aria-label="엣지 압력"><span>강</span></div>
        <p class="msg" id="msg">압력을 정하고 시험 가공을 눌러 보세요.</p>
        <button class="btn" id="go">시험 가공</button>`;
      const cv = $('#cv', area), input = $('#p', area), msg = $('#msg', area), go = $('#go', area), triesEl = $('#tries', area);
      const { ctx, w, h } = pixCanvas(cv);

      // 단면 한 줄(y)마다 왼쪽·오른쪽 끝 위치를 계산한다.
      // 압력이 셀수록 모서리가 깊게 눌리고, 너무 세면 옆으로 퍼지며 얇아진다.
      const SW = Math.min(80, w - 30), ST = 16;
      function section(p) {
        const c = (p / 100) * 8, s = Math.max(0, p - 50) * 0.12, thin = Math.round(Math.max(0, p - 50) * 0.06);
        const rows = [], T = ST - thin * 2, mid = (T - 1) / 2;
        for (let y = 0; y < T; y++) {
          const d = Math.min(y, T - 1 - y);
          const inset = Math.max(0, c - d);
          const bulge = s * (1 - Math.abs(y - mid) / (mid || 1));
          rows.push({ y: y + thin, l: Math.round(inset - bulge), r: Math.round(SW - 1 - inset + bulge) });
        }
        return rows;
      }
      const tgtRows = section(target);

      function draw(roll = 0, push = 0) {
        rect(ctx, 0, 0, w, h, C.tankD);
        // 위: 롤러 사이를 지나는 소재(위에서 본 모습)
        const topH = Math.round(h * 0.42), bx = Math.round(w / 2 - 14);
        rect(ctx, 0, 0, w, topH, C.wallD);
        rect(ctx, bx, 0, 28, topH, C.cu); rect(ctx, bx, 0, 1, topH, C.cuL); rect(ctx, bx + 27, 0, 1, topH, C.cuD);
        for (let y = (roll * 30) % 10 - 10; y < topH; y += 10) rect(ctx, bx + 3, y, 22, 1, C.cuD);
        const ry = Math.round(topH / 2), rr = 9;
        for (const side of [-1, 1]) {
          const rx = Math.round(w / 2 + side * (14 + rr + 6 - push));
          disc(ctx, rx, ry, rr + 1, C.ink); disc(ctx, rx, ry, rr, C.niD); disc(ctx, rx - 1, ry - 1, rr - 2, C.ni);
          const a = roll * 6 * side; rect(ctx, rx + Math.cos(a) * (rr - 3), ry + Math.sin(a) * (rr - 3), 2, 2, C.niDD);
          disc(ctx, rx, ry, 2, C.niDD);
        }
        ptext(ctx, '금형 롤러', 4, 4, C.ni);
        // 아래: 단면 확대
        const oy = topH + 14, ox = Math.round(w / 2 - SW / 2);
        ptext(ctx, '단면 확대', 4, topH + 3, C.ni);
        if (shown >= 0) for (const r of section(shown)) {
          rect(ctx, ox + r.l, oy + r.y, r.r - r.l + 1, 1, r.y < 3 ? C.cuL : r.y > ST - 4 ? C.cuD : C.cu);
        }
        tgtRows.forEach((r, i) => {
          if (i % 2 === 0) { rect(ctx, ox + r.l, oy + r.y, 1, 1, C.yel); rect(ctx, ox + r.r, oy + r.y, 1, 1, C.yel); }
          if (i === 0 || i === tgtRows.length - 1) for (let xx = r.l; xx <= r.r; xx += 3) rect(ctx, ox + xx, oy + r.y, 1, 1, C.yel);
        });
        ptext(ctx, '점선: 목표 형상', 4, h - 11, C.yel);
      }
      shown = 0; draw();

      go.addEventListener('click', async () => {
        if (busy) return;
        busy = true; go.disabled = true; input.disabled = true;
        const p = Number(input.value);
        msg.className = 'msg'; msg.textContent = '가공 중입니다';
        SFX.press();
        let t = 0;
        await loop((dt) => {
          t += dt;
          const push = Math.sin(Math.min(1, t / 0.9) * Math.PI) * (2 + p * 0.06);
          if (t > 0.45 && shown !== p) { shown = p; SFX.press(); }
          draw(t * 3, push);
          return t < 0.9;
        });
        draw();

        const diff = p - target;
        tries -= 1; triesEl.textContent = tries;
        if (Math.abs(diff) <= TOL) {
          msg.className = 'msg ok'; msg.textContent = '세팅 완료. 형상이 목표와 맞습니다.';
          SFX.ok(); feedbackAt('medium', cv, [C.yel, C.cuL, C.niL]);
          const score = [100, 200, 300][tries];
          setTimeout(() => resolve({ ok: true, score, detail: `시험 가공 ${3 - tries}번 만에 세팅했습니다.` }), 1100);
          return;
        }
        const much = Math.abs(diff) > 20 ? '많이' : '조금';
        msg.className = 'msg ng';
        msg.innerHTML = diff < 0
          ? `형상이 덜 잡혔습니다. 압력을 <b>${much} 올리세요</b>.`
          : `너무 눌려 찌그러졌습니다. 압력을 <b>${much} 내리세요</b>.`;
        SFX.miss(); vib([60, 40, 60]); addTrauma(0.25);
        if (tries <= 0) {
          feedback('large');
          setTimeout(() => resolve({ ok: false, score: 0, detail: diff < 0 ? '압력이 약해 형상이 덜 잡혔습니다.' : '압력이 세서 형상이 찌그러졌습니다.' }), 1300);
          return;
        }
        busy = false; go.disabled = false; input.disabled = false;
      });
    });
  },
});
