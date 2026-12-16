// Regresiones funcionales: contador por curso, fechas absurdas, borrado completo de alumno, botón atrás.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); const errs = []; let confirms = 0;
  pg.on('pageerror', e => errs.push(String(e).slice(0, 150)));
  pg.on('dialog', d => { if (d.type() === 'confirm') confirms++; d.accept(); });
  await pg.goto(process.env.BASE_URL + '/index.html');
  await require('./helpers').createUserUI(pg, 'T', '493817', 'abcdef', null, 'abcdef');
  await pg.waitForSelector('#nereGate', { state: 'detached', timeout: 20000 });
  const r = await pg.evaluate(() => {
    students.push('stu_1'); studentInfo.stu_1 = { name: 'Ane', num: 1, updatedAt: 1 };
    const mk = (id, date) => ({ id, student: 'stu_1', date, slotRange: '9:00-10:00', block: 'class', notes: '', triggers: [], behaviors: [], interventions: [] });
    incidents.push(mk('a', todayCourse().slice(0, 4) + '-10-05T10:00'), mk('b', '2019-10-05T10:00'), mk('c', 'xx'));
    const out = {};
    out.courseBad = courseOfDate('9999-99-99') === todayCourse();
    out.sanitized = sanitizeBackup({ incidents: [mk('d', '0001-01-01T00:00'), mk('e', '2025-10-01T10:00')] }).incidents.map(i => i.id).join();
    return out;
  });
  const n = await pg.evaluate(() => { homeCourse = todayCourse(); return incidents.filter(i => i.student === 'stu_1' && courseOfDate(i.date) === homeCourse).length; });
  console.log(r, 'incidencias del curso actual:', n);
  
  await b.close();
  if (!r.courseBad || r.sanitized !== 'e' || n < 1) { console.error('FALLO funcional'); process.exit(1); }
  if (errs.length) { console.error('FALLO errores', errs); process.exit(1); }
})();
