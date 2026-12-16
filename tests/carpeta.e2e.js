// Copia automática a cada cambio en la carpeta (OPFS hace de carpeta) y recuperación sin PIN ni pregunta, solo con el código.
const { chromium } = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const { createUserUI } = require('./helpers');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx1 = await b.newContext({ locale: 'es-ES' }); const pg = await ctx1.newPage();
  pg.on('pageerror', e => errs.push(String(e).slice(0, 150))); pg.on('dialog', d => d.accept());
  await pg.addInitScript(() => { window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
  await pg.goto(process.env.BASE_URL + '/index.html');
  await createUserUI(pg, 'MA', '493817', 'Zarautz');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 20000 });
  await pg.evaluate(() => { students.push('stu_1'); studentInfo.stu_1 = { name: 'Ane', num: 1, updatedAt: 1 }; saveStudents(); saveStudentInfo();
    incidents.push({ id: 'i1', student: 'stu_1', date: '2026-12-01T10:00', slotRange: '9:00-10:00', block: 'class', notes: 'uno', triggers: [], behaviors: [], interventions: [] }); saveIncidents(); });
  pg.evaluate(() => document.getElementById('folderChooseBtn').click());
  await pg.waitForSelector('#bcCode', { timeout: 15000 });
  const code = (await pg.textContent('#bcCode')).trim();
  const okFormat = /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/.test(code);
  await pg.check('#bcOk'); await pg.click('#bcDone');
  const read = () => pg.evaluate(async () => { const r = await navigator.storage.getDirectory(); try { const d = await r.getDirectoryHandle('NereappBakup'); const names = []; for await (const [n] of d.entries()) names.push(n); const f = await (await d.getFileHandle('nereapp_ultima.nereapp-enc.json')).getFile(); return { names, text: await f.text() }; } catch (e) { return null; } });
  let first = null; for (let i = 0; i < 60 && !first; i++) { first = await read(); if (!first) await pg.waitForTimeout(500); }
  console.log('archivos:', first && first.names, '| código con formato:', okFormat);
  // cambio posterior → se guarda solo (sin pulsar nada)
  await pg.evaluate(() => { incidents.push({ id: 'i2', student: 'stu_1', date: '2026-12-02T10:00', slotRange: '9:00-10:00', block: 'class', notes: 'dos', triggers: [], behaviors: [], interventions: [] }); saveIncidents(); });
  let latest = null; for (let i = 0; i < 80; i++) { latest = await read(); const n = latest && await pg.evaluate(async (t) => (await decryptBackup(JSON.parse(t), normCode(appStore.getItem('nereapp_bk_pw')))).incidents.length, latest.text).catch(() => 0); if (n === 2) break; await pg.waitForTimeout(500); }
  const n2 = await pg.evaluate(async (t) => (await decryptBackup(JSON.parse(t), normCode(appStore.getItem('nereapp_bk_pw')))).incidents.length, latest.text);
  const plainLeak = /stu_1|Ane|uno/.test(latest.text);
  console.log('incidencias en la copia tras el cambio:', n2, '| texto en claro:', plainLeak);
  const tmp = path.join(os.tmpdir(), 'nereapp_ultima_test.json'); fs.writeFileSync(tmp, latest.text);
  await ctx1.close();
  // ===== "dispositivo nuevo": sin PIN ni pregunta, solo archivo + código =====
  const ctx2 = await b.newContext({ locale: 'es-ES' }); const p2 = await ctx2.newPage();
  p2.on('pageerror', e => errs.push(String(e).slice(0, 150))); p2.on('dialog', d => d.accept());
  await p2.goto(process.env.BASE_URL + '/index.html');
  await p2.click('#gRestore'); await p2.setInputFiles('#gFile', tmp);
  await p2.fill('#gCode', 'AAAA-AAAA-AAAA-AAAA-AAAA'); await p2.click('#gGo'); await p2.waitForFunction(() => document.querySelector('.err').textContent.includes('código incorrecto'));
  await p2.fill('#gCode', code.toLowerCase()); await p2.click('#gGo');
  await p2.waitForSelector('#gName'); await p2.fill('#gName', 'Nuevo'); await p2.click('#gNext');
  await p2.fill('#gPin', '906514'); await p2.fill('#gPin2', '906514'); await p2.click('#gNext');
  await p2.fill('#gA', 'Donostia'); await p2.fill('#gA2', 'Donostia'); await p2.click('#gNext'); await p2.click('#gGo');
  await p2.waitForSelector('#nereGate', { state: 'detached', timeout: 20000 }); await p2.waitForTimeout(2500);
  const r = await p2.evaluate(() => ({ students: students.join(), inc: incidents.length, name: studentInfo.stu_1 && studentInfo.stu_1.name, code: appStore.getItem('nereapp_bk_pw') }));
  console.log('restaurado:', r);
  await b.close();
  if (!okFormat || plainLeak || n2 !== 2 || r.inc !== 2 || r.name !== 'Ane' || !r.code) { console.error('FALLO carpeta'); process.exit(1); }
  if (errs.length) { console.error('FALLO errores', errs); process.exit(1); }
})();
