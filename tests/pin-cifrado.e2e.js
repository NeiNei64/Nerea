const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale:'es-ES' }); const pg = await ctx.newPage();
  const errs=[]; pg.on('pageerror', e => errs.push(String(e).slice(0,160))); pg.on('dialog', d => { errs.push('DIALOG '+d.message().slice(0,80)); d.dismiss(); });
  
  await pg.route('**/*', r => r.request().url().startsWith(process.env.BASE_URL) ? r.continue() : r.abort());
  const url=process.env.BASE_URL+'/index.html';
  // legacy plaintext data before first run
  await pg.goto(url);
  await pg.evaluate(() => { localStorage.setItem('aesh_students_v1', JSON.stringify(['Ana'])); localStorage.setItem('aesh_subjects_v1', JSON.stringify(['Mates'])); });
  await pg.reload();
  console.log('gate visible', await pg.isVisible('#nereGate'), '| text:', (await pg.textContent('#nereGate')).slice(0,60));
  await pg.click('#gStart'); await pg.fill('#gName','MA'); await pg.click('#gNext');
  await pg.fill('#gPin','12345'); await pg.fill('#gPin2','12345'); await pg.click('#gNext'); console.log('short pin err:', await pg.textContent('.err'));
  await pg.fill('#gPin','123456'); await pg.fill('#gPin2','123456'); await pg.click('#gNext'); console.log('weak pin err:', await pg.textContent('.err'));
  await pg.fill('#gPin','493817'); await pg.fill('#gPin2','493817'); await pg.click('#gNext');
  await pg.selectOption('#gQ','birth'); await pg.fill('#gA','Zarautz'); await pg.fill('#gA2','Zarautz'); await pg.click('#gNext'); await pg.click('#gGo');
  await pg.waitForSelector('#nereGate', {state:'detached', timeout:20000});
  console.log('ERRS', errs);
  console.log('unlocked; students in app:', await pg.evaluate(() => typeof students==='undefined'?'UNDEF':JSON.stringify(students)), '| plaintext left:', await pg.evaluate(() => localStorage.getItem('aesh_students_v1')));
  await pg.evaluate(() => { students.push('Beñat'); saveStudents(); });
  await pg.waitForTimeout(600);
  const raw = await pg.evaluate(() => Object.keys(localStorage).filter(k=>k.includes(':d:')).map(k=>k+'='+localStorage.getItem(k).slice(0,20)));
  console.log('encrypted keys', raw.length, raw[0]);
  console.log('Beñat in clear anywhere?', await pg.evaluate(() => Object.values(localStorage).some(v => v.includes('Beñat') || v.includes('Ana'))));
  await pg.reload();
  await pg.fill('#gPin','000000'); await pg.click('#gGo'); await pg.waitForFunction(()=>document.querySelector('.err').textContent.length>0 && !document.querySelector('#gGo').disabled);
  console.log('wrong pin:', await pg.textContent('.err'));
  await pg.fill('#gPin','493817'); await pg.click('#gGo'); await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000});
  console.log('after unlock students:', await pg.evaluate(() => JSON.stringify(students)));
  // recovery
  await pg.reload(); await pg.click('#gForgot'); await pg.fill('#gA','zarautz'); await pg.fill('#gPin','654321'); await pg.fill('#gPin2','654321'); await pg.click('#gGo');
  await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000});
  console.log('recovered students:', await pg.evaluate(() => JSON.stringify(students)));
  await pg.reload(); await pg.fill('#gPin','654321'); await pg.click('#gGo'); await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000}); console.log('new pin works');
  console.log('errors:', errs);
  await b.close();
  if (errs.some(e => !String(e).startsWith('DIALOG'))) { console.error('FALLO: errores de página'); process.exit(1); }
})();
