'use strict';

function sampleData() {
  const rand = (n) => Math.floor(Math.random() * n);
  const hoy = new Date();
  const dias = [];
  const notas = ['Día libre aleatorio del padre', 'Cambio de último minuto', 'Aviso tardío por la mañana', ''];
  for (let i = 90; i >= 0; i--) {
    const d = new Date(hoy);
    d.setDate(d.getDate() - i);
    const iso = fmtISO(d);
    const r = Math.random();
    const pernocta = r < 0.78 ? 'madre' : r < 0.9 ? 'padre' : r < 0.96 ? 'vac_madre' : 'vac_padre';
    const c = Math.random();
    const comida = c < 0.5 ? 'padre' : c < 0.8 ? 'colegio' : 'madre';
    const recog = Math.random() < 0.85 ? 'padre' : Math.random() < 0.5 ? 'madre' : 'otro';
    dias.push({
      id: iso, pernocta, comida,
      desayuno: pernocta === 'madre' ? 'madre' : 'padre',
      cena: pernocta === 'madre' ? 'madre' : 'padre',
      ducha: pernocta === 'madre' ? 'madre' : 'padre',
      recogida: pernocta === 'vac_madre' || pernocta === 'vac_padre' ? 'otro' : recog,
      notas: notas[rand(notas.length)],
    });
  }
  const year = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const gastos = [
    ['Salud / Óptica / Dental', 'Gafas graduadas', 145, 60, 'pagado'],
    ['Salud / Óptica / Dental', 'Consulta dentista + empaste', 85, 42.5, 'pendiente'],
    ['Colegio / Escolaridad', 'Cantine scolaire — mensualidad', 92, 0, 'na'],
    ['Colegio / Escolaridad', 'Salida escolar al museo (frais exceptionnels)', 28, 0, 'pendiente'],
    ['Actividades', 'Fútbol — inscripción trimestral', 120, 0, 'rechazado'],
    ['Ropa / Vida diaria', 'Zapatos y abrigo de invierno', 76.9, 0, 'pagado'],
    ['Otros', 'Material escolar septiembre', 54.35, 0, 'pagado'],
    ['Salud / Óptica / Dental', 'Farmacia — tratamiento', 23.4, 15.1, 'pendiente'],
  ].map((g, i) => ({
    id: uid(),
    fecha: year + '-' + mes + '-0' + ((i % 8) + 1),
    categoria: g[0], concepto: g[1], bruto: g[2], reembolsado: g[3], neto: g[2] - g[3],
    avisado: i % 3 === 0 ? 'no' : 'si',
    fechaAviso: i % 3 === 0 ? '' : year + '-' + mes + '-0' + ((i % 8) + 1),
    estadoPadre: g[4],
    notas: i === 4 ? 'Aviso enviado por email antes de la inscripción; respuesta recibida: "OK".' : '',
    adjuntos: [],
  }));
  const escolar = [
    ['Email', 'Madre', 'Convocatoria reunión de padres', 'Padre'],
    ['Llamada telefónica', 'Madre', 'Aviso: fiebre en clase, recogida anticipada', 'Madre'],
    ['Nota / Circular', 'Ambos', 'Circular: fotos escolares', 'Madre'],
    ['Email', 'Madre', 'Retraso reiterado en la recogida de la cantine', 'Madre'],
    ['Reunión', 'Ambos', 'Reunión con la profesora principal', 'Ambos'],
  ].map((e, i) => ({
    id: uid(),
    fecha: year + '-' + mes + '-1' + i,
    canal: e[0], destinatario: e[1], asunto: e[2], gestion: e[3],
    notas: e[1] === 'Madre' ? 'El centro contactó directamente con la madre.' : '',
    adjuntos: [],
  }));
  const inc = [
    ['Llamada rechazada', 'Llamada a las 19:12 para coordinar el fin de semana. Tono de ocupado en tres intentos consecutivos.'],
    ['Móvil apagado', 'El teléfono aparece apagado durante 36 horas (del viernes 18:00 al domingo 06:00).'],
    ['Bloqueo de contacto', 'Al llamar desde otro número sí suena; desde el número habitual suena una vez y corta.'],
    ['Otros', 'Mensaje de voz sin respuesta durante 9 días.'],
  ].map((x, i) => ({
    id: uid(),
    fechaHora: year + '-' + mes + '-0' + (i + 2),
    hora: String(8 + i * 2).padStart(2, '0') + ':' + (i % 2 ? '35' : '05'),
    tipo: x[0], descripcion: x[1], adjuntos: [],
  }));
  const redes = [
    ['YouTube', 'Vídeo "Vlog familial — weekend à la mer"', 'Aparece la voz del menor durante 40 segundos (min 3:20) sin difuminar.'],
    ['YouTube', 'Vídeo "Rentrée des classes"', 'Imagen del menor con el uniforme del colegio, rostro visible.'],
    ['YouTube', 'Directo de canal personal', 'El menor cruza el fondo de la imagen durante la emisión.'],
  ].map((r, i) => ({
    id: uid(),
    fecha: year + '-' + mes + '-0' + (i + 3),
    plataforma: 'YouTube', titulo: r[1], descripcion: r[2], notas: '', adjuntos: [],
  }));
  const mensajes = [
    ['WhatsApp', 'Padre → Madre', 'Puntos de recogida del mes', 'Buenos días. Recuerdo que la recogida es a las 16:30 en la salida del colegio los días indicados. Confírmame por favor.', 'Respuesta recibida 4 días después: "OK".'],
    ['Email', 'Madre → Padre', 'Restriction technique sur la messagerie', 'Bonjour, je vous informe que vos messages n\'arrivent plus (blocage technique). Merci d\'utiliser un autre canal.', 'Sin respuesta durante 11 días; posteriormente: "OK".'],
    ['SMS', 'Padre → Madre', 'Cita médica', 'La cita del dentista es el jueves a las 17:15. ¿Vas tú o voy yo?', 'Sin respuesta.'],
  ].map((m, i) => ({
    id: uid(),
    fecha: year + '-' + mes + '-0' + (i + 1),
    canal: m[0], interlocutores: m[1], asunto: m[2], texto: m[3], notas: m[4], adjuntos: [],
  }));
  return { dias, gastos, escolar, incidencias: inc, redes, mensajes };
}

async function seedSample(marcar) {
  const d = sampleData();
  await db.bulkPut('dias', d.dias);
  await db.bulkPut('gastos', d.gastos);
  await db.bulkPut('escolar', d.escolar);
  await db.bulkPut('incidencias', d.incidencias);
  await db.bulkPut('redes', d.redes);
  await db.bulkPut('mensajes', d.mensajes);
  if (marcar !== false) {
    config.ejemplo = true;
    await guardarConfig();
  }
  actualizarBanner();
}

const VISTAS = {
  panel: renderPanel,
  calendario: renderCalendario,
  escuela: renderEscuela,
  gastos: renderGastos,
  incidencias: renderIncidencias,
  redes: renderRedes,
  mensajes: renderMensajes,
  ajustes: renderAjustes,
};

async function render() {
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.getAttribute('data-tab') === state.tab);
  });
  main().innerHTML = '<p class="empty-note">Cargando…</p>';
  await VISTAS[state.tab]();
}

async function init() {
  const ahora = new Date();
  state.calY = ahora.getFullYear();
  state.calM = ahora.getMonth();
  state.dashY = ahora.getFullYear();
  await cargarConfig();
  if (!config || config.id !== 'config') {
    config = {
      id: 'config',
      menor: 'Hijo/a',
      base: { pernocta: 'madre', desayuno: 'madre', comida: 'padre', cena: 'madre', ducha: 'madre', recogida: 'padre' },
      escuela: { centro: '', curso: '', referente: 'Madre', nota: '' },
      ejemplo: false,
    };
  }
  const dias = await db.getAll('dias');
  if (!dias.length && !config.ejemplo) {
    await seedSample(true);
  }
  actualizarBanner();

  document.querySelectorAll('.tab').forEach((t) => {
    t.addEventListener('click', () => {
      state.tab = t.getAttribute('data-tab');
      render();
    });
  });
  document.getElementById('fab').addEventListener('click', menuRapido);
  document.getElementById('btnInforme').addEventListener('click', modalInforme);
  document.getElementById('btnBackup').addEventListener('click', menuBackup);
  document.getElementById('btnBorrarEjemplo').addEventListener('click', () => {
    confirmar('Borrar datos de ejemplo', 'Se eliminarán todos los registros de ejemplo y la aplicación quedará vacía y lista para tu uso real.', async () => {
      for (const s of STORES_DATOS) await db.clear(s);
      config.ejemplo = false;
      await guardarConfig();
      actualizarBanner();
      render();
    }, 'Borrar');
  });
  document.getElementById(MODAL_ROOT_ID).addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeModal();
  });
  render();
}

init();
