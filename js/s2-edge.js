// 2. 엣지 — 금형 롤러로 소재 사이드만 눌러 형상을 잡는다. 핵심은 압력 세팅.
STAGES.push({
  name: '엣지', short: '엣지',
  desc: '소재가 롤 사이로 들어가면 <b>금형 롤러</b>가 양옆을 눌러<br><b>사이드만</b> 형상을 잡아 줍니다.',
  how: '압력 다이얼을 정하고 <b>[시험 가공]</b>을 누르세요.<br>단면 모양을 <b>점선(목표 형상)</b>과 비교해서 압력을 조정합니다. 기회는 <b>3번</b>!',
  defect: '치수 아웃',
  cause: '압력이 약하면 형상이 덜 잡히고, 세면 찌그러져 치수가 벗어납니다.',
  lesson: '엣지 공정은 압력 세팅이 핵심! 시험 가공으로 단면을 보며 맞춥니다.',

  run(area) {
    return new Promise((resolve) => {
      const target = rand(28, 72), TOL = 7;
      let tries = 3, busy = false;

      area.innerHTML = `
        <div class="hud"><span>시험 기회 <b id="tries">●●●</b></span><span>점선 모양에 맞추기</span></div>
        <div class="edge-view">
          <svg viewBox="0 0 240 130">
            <defs><linearGradient id="metal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#e3b08a"/><stop offset=".5" stop-color="#d9895a"/><stop offset="1" stop-color="#a8613a"/>
            </linearGradient></defs>
            <rect class="roller" id="rl" x="-40" y="35" width="34" height="60" rx="8"/>
            <rect class="roller" id="rr" x="246" y="35" width="34" height="60" rx="8"/>
            <polygon class="cur" id="cur"/>
            <polygon class="tgt" id="tgt"/>
          </svg>
          <div class="legend"><span style="color:var(--gold)">┅ 목표 형상</span><span>■ 현재 소재 단면</span></div>
        </div>
        <div class="dial"><span>약</span><input type="range" id="p" min="0" max="100" value="50"><span>강</span></div>
        <div class="msg" id="msg">압력을 정하고 시험 가공을 눌러 보세요.</div>
        <button class="btn primary" id="go">시험 가공</button>`;

      const cur = $('#cur', area), tgt = $('#tgt', area), rl = $('#rl', area), rr = $('#rr', area);
      const input = $('#p', area), msg = $('#msg', area), go = $('#go', area), triesEl = $('#tries', area);

      // 압력 p(0~100)에 따른 단면 모양: 사이드가 깎이듯 눌리고, 너무 세면 옆으로 퍼진다
      function shape(p) {
        const c = (p / 100) * 26;                 // 모서리가 눌린 정도
        const s = Math.max(0, p - 50) * 0.5;      // 과가압으로 옆으로 퍼짐
        const t = Math.max(0, p - 50) * 0.08;     // 과가압으로 얇아짐
        const L = 25, Rx = 215, T = 45 + t, B = 85 - t;
        return [
          [L + c, T], [Rx - c, T], [Rx + s, T + c * 0.9], [Rx + s * 1.4, 65], [Rx + s, B - c * 0.9],
          [Rx - c, B], [L + c, B], [L - s, B - c * 0.9], [L - s * 1.4, 65], [L - s, T + c * 0.9],
        ].map((q) => q.join(',')).join(' ');
      }
      tgt.setAttribute('points', shape(target));
      cur.setAttribute('points', shape(0));

      go.addEventListener('click', async () => {
        if (busy) return;
        busy = true; go.disabled = true; input.disabled = true;
        const p = Number(input.value);
        // 롤러가 양옆에서 눌러 들어오는 연출
        const push = 18 + p * 0.25;
        rl.style.transform = `translateX(${push}px)`;
        rr.style.transform = `translateX(${-push}px)`;
        msg.className = 'msg'; msg.textContent = '가공 중…';
        await sleep(450);
        cur.setAttribute('points', shape(p));
        rl.style.transform = rr.style.transform = '';
        await sleep(450);

        const diff = p - target;
        tries -= 1;
        triesEl.textContent = '●'.repeat(tries) + '○'.repeat(3 - tries);
        if (Math.abs(diff) <= TOL) {
          msg.className = 'msg ok';
          msg.textContent = '세팅 완료! 형상이 목표와 딱 맞아요';
          vib(40);
          const score = [100, 200, 300][tries];
          setTimeout(() => resolve({ ok: true, score, detail: `${3 - tries}번 만에 세팅 성공` }), 1000);
          return;
        }
        const much = Math.abs(diff) > 20 ? '많이' : '조금';
        msg.className = 'msg ng';
        msg.innerHTML = diff < 0
          ? `형상이 덜 잡혔어요 — 압력이 <b>${much} 약해요</b>`
          : `과가압! 찌그러졌어요 — 압력이 <b>${much} 세요</b>`;
        vib([60, 40, 60]);
        if (tries <= 0) {
          setTimeout(() => resolve({ ok: false, score: 0, detail: diff < 0 ? '압력 부족으로 형상 미달' : '과가압으로 형상 찌그러짐' }), 1300);
          return;
        }
        busy = false; go.disabled = false; input.disabled = false;
      });
    });
  },
});
