// Recorre el asistente de alta (bienvenida → nombre → PIN → recuperación → resumen).
async function createUserUI(pg, name, pin, answer, q, answer2) {
  await pg.click('#gStart');
  await pg.fill('#gName', name); await pg.click('#gNext');
  await pg.fill('#gPin', pin); await pg.fill('#gPin2', pin); await pg.click('#gNext');
  if (q) await pg.selectOption('#gQ', q);
  await pg.fill('#gA', answer); await pg.fill('#gA2', answer2 || answer); await pg.click('#gNext');
  await pg.click('#gGo');
}
module.exports = { createUserUI };
