// 손맛 점검: 히트스톱이 겹쳐도 시간 속도가 1로 돌아오는지, 흔들림이 0으로 끝나는지, 소리 버튼 3단계
// 사용법: 서버(8766)를 켠 뒤 node tests/juice.js
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ ...devices['Pixel 7'] });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8766/'); await p.waitForTimeout(800);
  await p.click('#go'); await p.waitForTimeout(600);
  const r = await p.evaluate(async () => {
    const out = {};
    hitStop(0.12); await sleep(30); hitStop(0.12);
    out.during = TIME.scale; await new Promise(r => setTimeout(r, 200)); out.after = TIME.scale;
    feedback('large'); await new Promise(r => setTimeout(r, 900));
    out.trauma = trauma; out.transform = $('#screen').style.transform || '(없음)';
    out.mode = SFX.mode; out.label = $('#mute').textContent;
    $('#mute').click(); out.label2 = $('#mute').textContent;
    $('#mute').click(); out.label3 = $('#mute').textContent;
    $('#mute').click(); out.label4 = $('#mute').textContent;
    return out;
  });
  console.log(r, 'errors:', errs.length ? errs : '없음');
  await b.close();
})();
