// Migración de datos antiguos en claro con el almacenamiento casi lleno, y fallo recuperable sin perder nada.
const { chromium } = require('playwright'); const { createUserUI } = require('./helpers');
(async () => {
  const b = await chromium.launch(); const errs = []; let ok = true; const check = (c, m) => { console.log(c ? '✔' : '✘', m); if (!c) ok = false; };
  // --- A) almacenamiento ajustado: el original no cabe junto a su copia, pero sí después ---
  let ctx = await b.newContext({ locale: 'es-ES' }); let pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e).slice(0, 150))); pg.on('dialog', d => { errs.push('DIALOG ' + d.message().slice(0, 60)); d.accept(); });
  await pg.goto(process.env.BASE_URL + '/index.html');
  const L = await pg.evaluate(() => { let n = 0, step = 1 << 20; localStorage.clear(); try { for (;;) { try { localStorage.setItem('probe', 'x'.repeat(n + step)); n += step; } catch (e) { if (step === 1) break; step >>= 1; } } } catch (e) {} localStorage.clear(); return n; });
  console.log('límite aproximado (caracteres):', L);
  const big = await pg.evaluate((L) => { const bytes = new Uint8Array(Math.floor(L * 0.62 * 0.75)); for (let i = 0; i < bytes.length; i += 65536) crypto.getRandomValues(bytes.subarray(i, Math.min(i + 65536, bytes.length))); let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return JSON.stringify({ stu_x: [{ id: 'a1', name: 'f.pdf', mime: 'application/pdf', dataUrl: 'data:application/pdf;base64,' + btoa(s) }] }); }, L);
  await pg.evaluate((big) => { localStorage.setItem('aesh_students_v1', JSON.stringify(['Ane'])); localStorage.setItem('aesh_attachments_v1', big); }, big);
  await pg.reload(); await createUserUI(pg, 'T', '493817', 'abcdef');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 60000 });
  const A = await pg.evaluate((len) => ({ students: JSON.stringify(students), attOk: appStore.getItem('aesh_attachments_v1').length === len, clear: !!localStorage.getItem('aesh_students_v1') || !!localStorage.getItem('aesh_attachments_v1') }), big.length);
  check(A.students === '["Ane"]' && A.attOk && !A.clear, 'A) migración con poco espacio: datos intactos y sin originales en claro');
  await ctx.close();
  // --- B) fallo total de escritura: no se entra a la app, nada se pierde, y el reintento funciona ---
  ctx = await b.newContext({ locale: 'es-ES' }); pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(String(e).slice(0, 150))); pg.on('dialog', d => d.accept());
  await pg.goto(process.env.BASE_URL + '/index.html');
  await pg.evaluate(() => { localStorage.setItem('aesh_students_v1', JSON.stringify(['Ane', 'Beñat'])); });
  await pg.reload();
  await pg.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (window.__block && String(k).includes(':d:')) { const e = new Error('lleno'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); }; window.__block = true; });
  await createUserUI(pg, 'T', '493817', 'abcdef');
  await pg.waitForSelector('#gRetry', { timeout: 30000 });
  const B1 = await pg.evaluate(() => ({ kept: localStorage.getItem('aesh_students_v1'), gate: !!document.getElementById('nereGate'), app: typeof students !== 'undefined' }));
  check(B1.kept === '["Ane","Beñat"]' && B1.gate && !B1.app, 'B) con fallo: datos originales intactos, no se abre la app, se ofrece reintentar');
  await pg.evaluate(() => { window.__block = false; }); await pg.click('#gRetry');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 30000 });
  const B2 = await pg.evaluate(() => ({ s: JSON.stringify(students), clear: !!localStorage.getItem('aesh_students_v1') }));
  check(B2.s === '["Ane","Beñat"]' && !B2.clear, 'B) tras reintentar: todo migrado y cifrado');
  await b.close();
  if (errs.length) { console.error('errores', errs); ok = false; }
  if (!ok) { console.error('FALLO migración'); process.exit(1); }
})();
