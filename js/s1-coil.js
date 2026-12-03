// 1. 소재 투입 — 에어밸런서로 코일을 잡아 언와인더 축에 건다
STAGES.push({
  name: '소재 투입', short: '투입',
  desc: '사람 몸만 한 소재 코일을 <b>에어밸런서</b>로 잡아<br><b>언와인더</b> 축에 겁니다.',
  warn: '⚠️ 끼임 주의 — 손 조심!',
  how: '코일을 손가락으로 끌어서 가운데 구멍을 <b>축(노란 화살표)</b>에 맞추고 <b>1초 유지</b>하세요.<br>축 근처에서 빠르게 움직이면 코일이 찍혀요!',
  defect: '측면 찍힘',
  cause: '코일 중심이 어긋난 채 축에 부딪히면 코일 측면이 찍힙니다.',
  lesson: '무거운 코일은 에어밸런서로 천천히, 중심을 맞춰 겁니다.',

  run(area) {
    return new Promise((resolve) => {
      area.innerHTML = `
        <div class="hud"><span>남은 시간 <b id="tm">15.0</b>초</span><span id="st">코일을 끌어 보세요</span></div>
        <div class="field" id="field">
          <div class="floor"></div>
          <div class="stand" id="stand"></div>
          <div class="cable" id="cable"></div>
          <div class="shaft" id="shaft"><i>▲</i></div>
          <div class="coil" id="coil"></div>
          <div class="hold-ring" id="ring"></div>
        </div>`;
      const field = $('#field', area), coil = $('#coil', area), shaft = $('#shaft', area);
      const cable = $('#cable', area), ring = $('#ring', area), stand = $('#stand', area);
      const tm = $('#tm', area), st = $('#st', area);

      const W = field.clientWidth, H = field.clientHeight;
      const R = Math.min(W * 0.3, H * 0.24, 110);           // 코일 반지름
      const SR = R * 0.26;                                   // 축 반지름
      const sx = W * 0.68, sy = H * 0.58;                    // 축 위치
      coil.style.width = coil.style.height = R * 2 + 'px';
      Object.assign(shaft.style, { width: SR * 2 + 'px', height: SR * 2 + 'px', left: sx - SR + 'px', top: sy - SR + 'px' });
      Object.assign(ring.style, { width: SR * 2 + 16 + 'px', height: SR * 2 + 16 + 'px', left: sx - SR - 8 + 'px', top: sy - SR - 8 + 'px' });
      Object.assign(stand.style, { left: sx - SR * 0.8 + 'px', top: sy + 'px', width: SR * 1.6 + 'px', height: H - sy + 'px' });

      // 코일 상태 (스프링으로 따라오게 해서 '둥둥 뜨는' 에어밸런서 느낌)
      let x = W * 0.28, y = H * 0.32, vx = 0, vy = 0, tx = x, ty = y;
      let drag = false, ox = 0, oy = 0, hold = 0, time = 15, done = false;
      const K = 30, C = 6, CRASH_SPEED = 280;

      const pos = (e) => { const r = field.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      field.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const [px, py] = pos(e);
        drag = true; ox = x - px; oy = y - py; tx = x; ty = y;
        try { field.setPointerCapture(e.pointerId); } catch (_) { /* 무시 */ }
      });
      field.addEventListener('pointermove', (e) => { if (!drag) return; const [px, py] = pos(e); tx = px + ox; ty = py + oy; });
      const up = () => { drag = false; };
      field.addEventListener('pointerup', up);
      field.addEventListener('pointercancel', up);

      const finish = (ok, detail) => {
        if (done) return; done = true;
        if (ok) {
          x = sx; y = sy; draw();
          st.textContent = '철컥! 장착 완료';
          vib(60);
        } else {
          st.textContent = detail;
          coil.classList.add('danger');
          vib([120, 60, 120]);
        }
        setTimeout(() => resolve({ ok, score: ok ? 100 + Math.round(time * 10) : 0, detail }), 900);
      };

      function draw() {
        coil.style.transform = `translate(${x - R}px, ${y - R}px)`;
        cable.style.left = x + 'px';
        cable.style.height = Math.max(0, y - R) + 'px';
      }

      loop((dt) => {
        if (done) return false;
        time -= dt;
        let ax = -C * vx, ay = -C * vy;
        if (drag) { ax += K * (tx - x); ay += K * (ty - y); }
        vx += ax * dt; vy += ay * dt;
        x += vx * dt; y += vy * dt;
        if (x < R) { x = R; vx = 0; } if (x > W - R) { x = W - R; vx = 0; }
        if (y < R) { y = R; vy = 0; } if (y > H - R) { y = H - R; vy = 0; }
        draw();

        const d = Math.hypot(x - sx, y - sy), sp = Math.hypot(vx, vy);
        const aligned = d < SR * 0.45;
        const near = d < R * 0.85 && !aligned;   // 축이 코일 몸통에 걸치는 위치
        coil.classList.toggle('aligned', aligned);
        coil.classList.toggle('danger', near);

        if (near && sp > CRASH_SPEED) { finish(false, '축에 세게 부딪혔어요!'); return false; }
        if (aligned) {
          hold += dt;
          st.textContent = '그대로 유지…';
        } else {
          hold = Math.max(0, hold - dt * 2);
          st.textContent = near ? '천천히! 찍힘 주의' : '구멍을 축에 맞추세요';
        }
        const p = clamp(hold, 0, 1);
        ring.style.background = `conic-gradient(var(--ok) ${p * 360}deg, transparent 0)`;
        ring.style.mask = ring.style.webkitMask = 'radial-gradient(circle, transparent 62%, #000 64%)';
        if (hold >= 1) { finish(true); return false; }
        if (time <= 0) { time = 0; tm.textContent = '0.0'; finish(false, '시간 초과 — 장착 실패'); return false; }
        tm.textContent = time.toFixed(1);
        return true;
      });
    });
  },
});
