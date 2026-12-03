// 5. 신뢰성 실험 — 간이 리드탭(소재 + PP 필름)을 전해액에 24시간 → 필름 박리 강도 확인
STAGES.push({
  name: '신뢰성 실험', short: '신뢰성',
  desc: '소재 조각에 PP 필름을 융착해 <b>간이 리드탭</b>을 만들고,<br><b>전해액</b>에 24시간 담근 뒤<br>필름을 강제로 떼어 <b>박리 강도</b>를 확인합니다.',
  how: '① 꾹 눌러 필름 융착 → ② 전해액 24시간 → ③ 박리 그래프를 보고 <b>합격/불합격</b>을 판정하세요.<br>평탄 구간이 <b>기준선 위</b>면 합격!',
  defect: 'DBT NG',
  cause: '후처리(크롬 피막)가 잘못되면 전해액 속에서 PP 필름이 쉽게 떨어져 박리 강도가 낮아집니다.',
  lesson: '신뢰성 실험은 고객 배터리 안 환경(전해액)에서도 필름이 잘 붙어 있는지 확인합니다.',

  async run(area, G) {
    // ① 융착
    area.innerHTML = `
      <div class="tip">① 소재 조각에 PP 필름을 올리고 <b>꾹 눌러 융착</b>하세요</div>
      <div class="weld"><div class="metal">소재</div><div class="film" id="film">PP 필름</div><div class="press" id="pr"></div></div>
      <div class="progress"><div id="pg"></div></div>
      <button class="btn hold" id="hb">꾹 누르기</button>`;
    const film = $('#film', area), pr = $('#pr', area), pg = $('#pg', area), hb = $('#hb', area);
    let on = false, p = 0;
    bindHold(hb, () => { on = true; pr.classList.add('down'); }, () => { on = false; pr.classList.remove('down'); });
    await loop((dt) => {
      p = clamp(p + (on ? dt / 1.2 : -dt * 0.4), 0, 1);
      pg.style.width = p * 100 + '%';
      return p < 1;
    });
    film.classList.add('fused'); film.textContent = '융착 완료';
    pr.classList.remove('down'); hb.disabled = true;
    vib(40);
    await sleep(700);

    // ② 전해액 24시간
    area.innerHTML = `
      <div class="tip">② 간이 리드탭을 <b>전해액</b>에 담가 24시간 둡니다 (배터리 속 환경 재현)</div>
      <div class="beaker"><div class="liquid"></div><div class="sample"></div></div>
      <div class="clock" id="ck">0시간</div>`;
    const ck = $('#ck', area);
    let t = 0;
    await loop((dt) => { t += dt; ck.textContent = `${Math.min(24, Math.floor((t / 2.4) * 24))}시간`; return t < 2.6; });
    ck.textContent = '24시간 경과 ✓';
    await sleep(500);

    // ③ 박리 시험 그래프
    const actualOk = !G.postFail;
    area.innerHTML = `
      <div class="tip">③ 시험기가 필름을 강제로 떼어 냅니다. 그래프가 다 그려지면 판정하세요.<br><span class="muted">평탄 구간이 <b>기준선 위</b>면 합격</span></div>
      <canvas class="cv" id="cv"></canvas>
      <div class="judge"><button class="btn ok" id="pass" disabled>합격</button><button class="btn ng" id="fail" disabled>불합격<br><small>DBT NG</small></button></div>`;
    const cv = $('#cv', area);
    const { ctx, W, H } = fitCanvas(cv);
    const N = 220, plateau = actualOk ? rand(1.3, 1.5) : rand(0.55, 0.75);
    const dipX = rand(0.5, 0.8), ph = rand(0, 6);
    const ys = Array.from({ length: N }, (_, i) => {
      const x = i / (N - 1);
      if (x < 0.1) return (x / 0.1) * plateau * 1.12;
      const settle = x < 0.14 ? plateau * 1.12 - ((x - 0.1) / 0.04) * plateau * 0.1 : plateau;
      return settle + 0.04 * Math.sin(x * 15 + ph) - 0.22 * plateau * Math.exp(-(((x - dipX) / 0.025) ** 2)) + rand(-0.015, 0.015);
    });
    const L = 34, R = W - 10, T = 14, B = H - 26, maxY = 2;
    const X = (i) => L + (i / (N - 1)) * (R - L), Y = (v) => B - (v / maxY) * (B - T);

    function frame(n) {
      ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#2c3542';
      for (let k = 0; k <= 4; k++) { const y = T + ((B - T) * k) / 4; ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke(); }
      ctx.strokeStyle = '#8a94a3'; ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, B); ctx.lineTo(R, B); ctx.stroke();
      ctx.fillStyle = '#8a94a3'; ctx.font = '11px sans-serif';
      ctx.save(); ctx.translate(12, (T + B) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('하중', 0, 0); ctx.restore();
      ctx.textAlign = 'center'; ctx.fillText('이동 거리 →', (L + R) / 2, H - 8); ctx.textAlign = 'left';
      // 기준선
      ctx.strokeStyle = '#e5534b'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(L, Y(1)); ctx.lineTo(R, Y(1)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e5534b'; ctx.fillText('기준', R - 28, Y(1) - 5);
      // 하중 곡선
      ctx.strokeStyle = '#6aa8ff'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < n; i++) { if (i === 0) ctx.moveTo(X(i), Y(ys[i])); else ctx.lineTo(X(i), Y(ys[i])); }
      ctx.stroke(); ctx.lineWidth = 1;
    }
    t = 0;
    await loop((dt) => { t += dt; frame(Math.min(N, Math.floor((t / 4) * N) + 1)); return t < 4; });
    frame(N);

    const pass = $('#pass', area), fail = $('#fail', area);
    pass.disabled = fail.disabled = false;
    const choice = await Promise.race([once(pass).then(() => true), once(fail).then(() => false)]);
    const correct = choice === actualOk;
    return {
      ok: actualOk,
      score: correct ? 150 : 0,
      detail: `${correct ? '✓ 판정 정확!' : '✗ 판정이 틀렸어요.'} 평탄 구간이 기준선 ${actualOk ? '위 → 합격' : '아래 → DBT NG'}`
        + (G.postFail ? '<br>원인: 연속 라인의 <b>후처리(크롬 피막)</b> 실패' : ''),
    };
  },
});
