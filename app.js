// 도금 두께 맞추기 — 버튼을 누르는 동안 도금이 쌓이고, 손을 떼면 판정한다.
(() => {
  const MAX_UM = 15;          // 게이지 최대 두께(µm)
  const START_LIVES = 3;
  const BEST_KEY = 'plating-game-best';

  const $ = (id) => document.getElementById(id);
  const el = {
    level: $('level'), score: $('score'), lives: $('lives'), best: $('best'),
    target: $('target'), tol: $('tol'), now: $('now'), hint: $('hint'),
    layer: $('layer'), tolBand: $('tolBand'), targetLine: $('targetLine'),
    message: $('message'), btn: $('plateBtn'), gauge: document.querySelector('.gauge'),
    readout: document.querySelector('.readout'),
  };

  const game = {
    state: 'ready',  // ready | plating | result | over
    level: 1, score: 0, lives: START_LIVES,
    best: Number(localStorage.getItem(BEST_KEY) || 0),
    target: 8, tol: 1, thick: 0,
    baseRate: 2, wobble: 0, blind: false,
    startTime: 0, lastTime: 0, rafId: 0, lastSuccess: false,
  };

  // ---------- 레벨 설계 ----------
  function setupRound() {
    const L = game.level;
    game.tol = Math.max(0.2, round1(1.0 - 0.1 * (L - 1)));
    game.target = round1(4 + Math.random() * 8);           // 4.0 ~ 12.0 µm
    game.baseRate = 1.8 + L * 0.25 + Math.random() * 0.6; // µm/초
    game.wobble = L >= 4 ? Math.min(0.6, 0.15 * (L - 3)) : 0; // 전류 흔들림 비율
    game.blind = L >= 7;
    game.thick = 0;
    game.state = 'ready';

    el.layer.className = 'layer';
    el.btn.textContent = '누르고 있기';
    el.btn.disabled = false;
    el.message.className = 'message';
    el.message.innerHTML = L === 1
      ? '버튼을 누르고 있으면 도금이 쌓여요.<br>목표 두께에서 손을 떼세요!'
      : '준비되면 누르세요.';

    const hints = [];
    if (game.wobble) hints.push('⚡ 전류 불안정: 속도가 흔들려요');
    if (game.blind) hints.push('🙈 도금 중 수치 가림');
    el.hint.textContent = hints.join(' · ');

    render();
  }

  // ---------- 도금 진행 ----------
  function startPlating() {
    if (game.state !== 'ready') return;
    game.state = 'plating';
    game.startTime = game.lastTime = performance.now();
    el.btn.classList.add('pressed');
    el.btn.textContent = '도금 중…';
    el.message.textContent = '';
    game.rafId = requestAnimationFrame(tick);
  }

  function tick(t) {
    if (game.state !== 'plating') return;
    const dt = (t - game.lastTime) / 1000;
    game.lastTime = t;
    const elapsed = (t - game.startTime) / 1000;
    // 전류 흔들림: 두 개의 사인파를 섞어 예측하기 어렵게
    const wave = Math.sin(elapsed * 5.1) * 0.6 + Math.sin(elapsed * 2.3 + 1) * 0.4;
    const rate = game.baseRate * (1 + game.wobble * wave);
    game.thick += Math.max(0.2, rate) * dt;

    if (game.thick >= MAX_UM) {
      game.thick = MAX_UM;
      render();
      finishPlating();
      return;
    }
    render();
    game.rafId = requestAnimationFrame(tick);
  }

  function finishPlating() {
    if (game.state !== 'plating') return;
    cancelAnimationFrame(game.rafId);
    el.btn.classList.remove('pressed');
    game.state = 'result';

    const err = Math.abs(game.thick - game.target);
    const ok = err <= game.tol + 1e-9;
    game.lastSuccess = ok;
    const diff = game.thick - game.target;
    const diffText = `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} µm`;

    if (ok) {
      const accuracy = 1 - err / game.tol;              // 1이면 정확히 목표
      const gained = 100 + Math.round(accuracy * 100) + game.level * 10;
      game.score += gained;
      const grade = accuracy > 0.8 ? '완벽!' : accuracy > 0.5 ? '좋아요' : '합격';
      el.layer.className = 'layer ok';
      el.message.className = 'message ok';
      el.message.innerHTML = `${grade} 오차 ${diffText}<br>+${gained}점`;
      vibrate(40);
    } else {
      game.lives -= 1;
      el.layer.className = 'layer bad';
      el.message.className = 'message bad';
      el.message.innerHTML = `${diff > 0 ? '과도금' : '도금 부족'} — 오차 ${diffText}<br>공차 ±${game.tol.toFixed(1)} µm 벗어남`;
      vibrate([60, 60, 60]);
    }

    if (game.score > game.best) {
      game.best = game.score;
      localStorage.setItem(BEST_KEY, String(game.best));
    }

    if (game.lives <= 0) {
      game.state = 'over';
      el.message.innerHTML += `<br><b>게임 오버</b> · 최종 ${game.score}점`;
      el.btn.textContent = '다시 시작';
    } else {
      el.btn.textContent = ok ? '다음 레벨' : '다시 도전';
    }
    // 실수로 연타해 다음 판이 바로 넘어가지 않도록 잠깐 잠금
    el.btn.disabled = true;
    setTimeout(() => { el.btn.disabled = false; }, 600);
    render();
  }

  function nextStep() {
    if (game.state === 'result') {
      if (game.lastSuccess) game.level += 1;
      setupRound();
    } else if (game.state === 'over') {
      game.level = 1; game.score = 0; game.lives = START_LIVES;
      setupRound();
    }
  }

  // ---------- 화면 그리기 ----------
  function render() {
    const usable = el.gauge.clientHeight - 28; // 아래 소지 금속 높이 제외
    const px = (um) => (um / MAX_UM) * usable;

    el.layer.style.height = px(game.thick) + 'px';
    el.targetLine.style.bottom = 28 + px(game.target) - 1 + 'px';
    el.tolBand.style.bottom = 28 + px(game.target - game.tol) + 'px';
    el.tolBand.style.height = px(game.tol * 2) + 'px';

    const hide = game.blind && game.state === 'plating';
    el.now.textContent = hide ? '?.?' : game.thick.toFixed(game.state === 'plating' ? 1 : 2);
    el.readout.classList.toggle('hidden', hide);

    el.level.textContent = game.level;
    el.score.textContent = game.score;
    el.best.textContent = game.best;
    el.lives.textContent = '●'.repeat(Math.max(0, game.lives)) + '○'.repeat(START_LIVES - Math.max(0, game.lives));
    el.target.textContent = game.target.toFixed(1);
    el.tol.textContent = game.tol.toFixed(1);
  }

  // ---------- 입력 ----------
  function onDown(e) {
    e.preventDefault();
    if (el.btn.disabled) return;
    if (game.state === 'ready') {
      if (e.pointerId !== undefined) el.btn.setPointerCapture(e.pointerId);
      startPlating();
    } else {
      nextStep();
    }
  }
  function onUp(e) {
    e.preventDefault();
    if (game.state === 'plating') finishPlating();
  }

  el.btn.addEventListener('pointerdown', onDown);
  el.btn.addEventListener('pointerup', onUp);
  el.btn.addEventListener('pointercancel', onUp);
  el.btn.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 누를 때 메뉴 방지

  // PC 테스트용: 스페이스바
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat) return;
    e.preventDefault();
    onDown(e);
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') onUp(e);
  });
  window.addEventListener('resize', render);

  // 다른 앱으로 전환되면 도금 중지(판정)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'plating') finishPlating();
  });

  function vibrate(p) { if (navigator.vibrate) navigator.vibrate(p); }
  function round1(x) { return Math.round(x * 10) / 10; }

  // ---------- PWA: 오프라인 캐시 등록 ----------
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  setupRound();
})();
