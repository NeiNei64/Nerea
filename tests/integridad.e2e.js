// Las librerías locales deben cargar y no debe haber peticiones externas.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); const ext = [], errs = [];
  pg.on('request', r => { if (!r.url().startsWith(process.env.BASE_URL) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) ext.push(r.url()); });
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
  await pg.goto(process.env.BASE_URL + '/index.html');
  await require('./helpers').createUserUI(pg, 'T', '493817', 'abcdef', null, 'abcdef');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 20000 });
  const libs = await pg.evaluate(() => [typeof Chart, typeof html2pdf, typeof PDFLib, typeof ChartDataLabels].join(' '));
  console.log('libs:', libs, '| externas:', ext, '| errores:', errs);
  await b.close();
  if (libs !== 'function function object object' || ext.length || errs.length) { console.error('FALLO integridad'); process.exit(1); }
})();
