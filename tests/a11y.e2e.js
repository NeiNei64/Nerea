// Accesibilidad WCAG 2.2 AA con axe-core en las vistas principales. Cualquier violación rompe la build.
const { chromium } = require('playwright'); const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 430, height: 900 } }); let bad = 0;
  await pg.goto(process.env.BASE_URL + '/index.html');
  await require('./helpers').createUserUI(pg, 'T', '493817', 'abcdef', null, 'abcdef');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 20000 }); await pg.waitForTimeout(600);
  await pg.evaluate(() => document.querySelectorAll('[role=dialog].fixed').forEach(m => { m.classList.add('hidden'); m.classList.remove('flex'); }));
  for (const code of ["navigateTo('home')", "navigateTo('form')", "navigateTo('config')"]) {
    await pg.evaluate(code); await pg.waitForTimeout(400);
    const v = await pg.evaluate(async (src) => { if (!window.axe) eval(src); const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }); return r.violations.map(x => x.id + ' x' + x.nodes.length); }, axeSrc);
    console.log(code, v); bad += v.length;
  }
  await b.close(); if (bad) { console.error('FALLO accesibilidad'); process.exit(1); }
})();
