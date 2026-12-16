const { chromium } = require('playwright'); const fs=require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ locale:'eu-ES', acceptDownloads:true }); const pg = await ctx.newPage();
  const errs=[], dl=[]; pg.on('pageerror', e => errs.push(String(e).slice(0,160)));
  let confirmAns=true; const msgs=[];
  pg.on('dialog', d => { msgs.push(d.type()+': '+d.message().slice(0,70).replace(/\n/g,' ')); d.type()==='confirm'? (confirmAns?d.accept():d.dismiss()) : d.accept(); });
  
  await pg.route('**/*', r => r.request().url().startsWith(process.env.BASE_URL) ? r.continue() : r.abort());
  await pg.goto(process.env.BASE_URL+'/index.html');
  console.log('lang gate eu:', (await pg.textContent('#gt')));
  await pg.click('#gStart'); await pg.fill('#gName','x'); await pg.click('#gNext'); await pg.fill('#gPin','493817'); await pg.fill('#gPin2','493817'); await pg.click('#gNext');
  console.log('questions:', await pg.$$eval('#gQ option', o=>o.map(x=>x.textContent)));
  await pg.click('#gPrev'); await pg.click('#gPrev'); await pg.click('#gPrev');
  await require('./helpers').createUserUI(pg, 'MA', '493817', 'Zarautz', null, 'zarautz');
  await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000});
  await pg.evaluate(() => { students.push('stu_1'); studentInfo['stu_1']={name:'Ane',num:1,updatedAt:1}; saveStudents(); saveStudentInfo();
    incidents.push({id:'i1',student:'stu_1',date:'2026-12-01T10:00',slotRange:'9:00-10:00',block:'m',notes:'x'}); saveIncidents && saveIncidents(); });
  // encrypted export + restore test
  const waitMsg = async (t) => { for (let i = 0; i < 120 && !msgs.some(m => m.includes(t)); i++) await pg.waitForTimeout(250); if (!msgs.some(m => m.includes(t))) throw new Error('sin mensaje ' + t + ' | ' + msgs.join(' || ')); };
  const dlP = pg.waitForEvent('download', { timeout: 60000 });
  pg.evaluate(() => document.getElementById('exportBackupBtn').click());
  await pg.waitForSelector('form[role=dialog] input', { timeout: 30000 });
  { const ins = await pg.$$('form[role=dialog] input'); await ins[0].fill('clavesegura1'); await ins[1].fill('clavesegura1'); await pg.click('form[role=dialog] button[type=submit]'); }
  const d = await dlP;
  const path=''+require('os').tmpdir()+'/bk.json'; await d.saveAs(path);
  const f=JSON.parse(fs.readFileSync(path,'utf8')); console.log('export format', f.format, 'plaintext leak:', fs.readFileSync(path,'utf8').includes('stu_1'));
  // restore test w/ file chooser
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(()=>document.getElementById('restoreTestBtn').click())]);
  const p2 = fc.setFiles(path);
  await pg.waitForSelector('form[role=dialog] input'); await pg.fill('form[role=dialog] input','clavesegura1'); await pg.click('form[role=dialog] button[type=submit]');
  await waitMsg('irakurgarria');
  // change PIN
  await pg.evaluate(()=>document.getElementById('changePinBtn').click()); const ins=await pg.$$('form[role=dialog] input'); await ins[0].fill('493817'); await ins[1].fill('258036'); await ins[2].fill('258036'); await pg.click('form[role=dialog] button[type=submit]'); await waitMsg('PIN OK');
  // replace mode with the backup, after deleting the student locally
  await pg.evaluate(()=>{ students.length=0; incidents.length=0; saveStudents(); saveIncidents&&saveIncidents(); });
  const [fc2] = await Promise.all([pg.waitForEvent('filechooser'), pg.evaluate(()=>document.getElementById('importBackupInput').click())]);
  await fc2.setFiles(path);
  await pg.waitForSelector('form[role=dialog] input'); await pg.fill('form[role=dialog] input','clavesegura1'); await pg.click('form[role=dialog] button[type=submit]');
  await pg.waitForSelector('#nereGate',{timeout:30000});
  await pg.fill('#gPin','258036'); await pg.click('#gGo'); await pg.waitForSelector('#nereGate',{state:'detached',timeout:20000});
  await pg.waitForTimeout(1500);
  console.log('after replace:', await pg.evaluate(()=>JSON.stringify({s:students,i:incidents.length,pend:appStore.getItem('__pending_restore')})));
  console.log(msgs.join('\n')); console.log('errors:', errs);
  await b.close();
  if (errs.some(e => !String(e).startsWith('DIALOG'))) { console.error('FALLO: errores de página'); process.exit(1); }
})();
