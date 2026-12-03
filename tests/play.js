const { chromium, devices } = require('playwright');
// 자동 플레이 테스트: 처음부터 출하까지 진행하고 JS 오류를 확인한다
// 사용법: (저장소 폴더에서) python3 -m http.server 8766 & 를 켠 뒤  node tests/play.js <스크린샷 저장 폴더>
const SP = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], hasTouch: false });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  const shot = (n) => p.screenshot({ path: `${SP}/g-${n}.png` });
  const go = async () => { await p.waitForSelector('#go'); await p.click('#go'); };
  const center = async (sel) => { const r = await p.locator(sel).boundingBox(); return [r.x + r.width/2, r.y + r.height/2]; };
  const log = (...a) => console.log(...a);
  await p.goto('http://localhost:8766/'); await p.waitForTimeout(1200);
  await shot('0-title'); await go();
  // ---- 1. 소재 투입
  await shot('1-intro'); await go(); await p.waitForTimeout(300);
  const bb = await p.locator('#cv').boundingBox(); let cx = bb.x+bb.width*0.28, cy = bb.y+bb.height*0.3; const sx = bb.x+bb.width*0.68, sy = bb.y+bb.height*0.58;
  await p.mouse.move(cx, cy); await p.mouse.down();
  let x = cx, y = cy; const d = Math.hypot(sx-cx, sy-cy), n = Math.ceil(d/4);
  for (let i=1;i<=n;i++){ x = cx+(sx-cx)*i/n; y = cy+(sy-cy)*i/n; await p.mouse.move(x,y); await p.waitForTimeout(25); if(i===Math.floor(n/2)) await shot('1-play'); }
  await p.waitForTimeout(1600); await p.mouse.up();
  await p.waitForSelector('.report'); await p.waitForTimeout(700); log('1 소재 투입:', (await p.textContent('.report')).replace(/\s+/g,' ').slice(0,80)); await shot('1-result'); await go();
  // ---- 2. 엣지 (이분 탐색)
  await go(); let lo=0, hi=100;
  for (let k=0;k<3;k++){ const v=Math.round((lo+hi)/2); await p.$eval('#p',(e,v)=>{e.value=v},v); await p.click('#go'); await p.waitForTimeout(1400);
    const m = await p.textContent('#msg'); if(k===0) await shot('2-play'); if(m.includes('올리세요')) lo=v; else if(m.includes('내리세요')) hi=v; else break; }
  await p.waitForSelector('.report'); log('2 엣지:', (await p.textContent('.report')).replace(/\s+/g,' ').slice(0,80)); await go();
  // ---- 3. 연속 라인
  await go(); await p.waitForTimeout(1900);
  for (let k=0;k<10;k++){ await p.locator('#hb').dispatchEvent('pointerdown'); await p.waitForTimeout(700); if(k===3) await shot('3a-pretreat'); await p.locator('#hb').dispatchEvent('pointerup'); await p.waitForTimeout(600); if (!(await p.$('#en'))) break; }
  await p.waitForSelector('#now', { timeout: 20000 }); await p.waitForTimeout(300);
  const tgt = parseFloat(await p.textContent('.tip b'));
  await p.locator('#hb').dispatchEvent('pointerdown');
  for (let w=0; w<800 && parseFloat(await p.textContent('#now')) < tgt - 0.05; w++) await p.waitForTimeout(10);
  await p.locator('#hb').dispatchEvent('pointerup'); await shot('3b-plating');
  await p.waitForSelector('#tb', { timeout: 10000 }); await p.waitForTimeout(1800);
  for (let k=0;k<20;k++){ await p.locator('#hb').dispatchEvent('pointerdown'); await p.waitForTimeout(520); if(k===8) await shot('3c-chromate'); if (!(await p.$('#tb'))) break; }
  await p.waitForSelector('.report', { timeout: 20000 }); log('3 연속 라인:', (await p.textContent('.report')).replace(/\s+/g,' ').slice(0,120)); await shot('3-result'); await go();
  // ---- 4. 분할 (아무것도 안 누름 → 유출 확인)
  await go(); await p.waitForTimeout(7000); await shot('4-vision');
  const [vx,vy] = await center('#cv'); await p.mouse.click(vx-150, vy); // 빈 곳 탭 → 과검출
  await p.waitForSelector('.report', { timeout: 40000 }); log('4 분할:', (await p.textContent('.report')).replace(/\s+/g,' ').slice(0,120)); await shot('4-result'); await go();
  // ---- 5. 신뢰성
  await go(); await p.locator('#hb').dispatchEvent('pointerdown'); await p.waitForTimeout(700); await shot('5a-weld'); await p.waitForTimeout(1000); await p.locator('#hb').dispatchEvent('pointerup');
  await p.waitForSelector('#pass:not([disabled])', { timeout: 15000 }); await shot('5c-graph'); await p.click('#pass');
  await p.waitForSelector('.report'); log('5 신뢰성:', (await p.textContent('.report')).replace(/\s+/g,' ').slice(0,140)); await go();
  await p.waitForSelector('.final'); await shot('6-final'); log('완성 화면:', (await p.textContent('.final')).replace(/\s+/g,' ').slice(0,200));
  log('JS 오류:', errs.length ? errs : '없음');
  await b.close();
})();
