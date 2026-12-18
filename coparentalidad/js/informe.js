'use strict';

async function exportarBackup() {
  const datos = {};
  for (const s of ['config', ...STORES_DATOS]) datos[s] = await db.getAll(s);
  const json = JSON.stringify({ app: 'registro-coparentalidad', version: 1, exportado: new Date().toISOString(), datos }, null, 2);
  descargar('copia-coparentalidad-' + hoyISO().replace(/-/g, '') + '.json', json, 'application/json');
}

async function importarBackup(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch (err) {
    alert('El archivo no es un JSON válido.');
    return;
  }
  const datos = json && json.datos;
  if (!datos || !datos.config || !Array.isArray(datos.gastos)) {
    alert('El archivo no parece una copia de seguridad de esta aplicación.');
    return;
  }
  confirmar('Importar copia de seguridad', 'Se reemplazarán TODOS los datos actuales por los del archivo (' + file.name + ').', async () => {
    await db.clearAll();
    for (const s of ['config', ...STORES_DATOS]) {
      if (Array.isArray(datos[s]) && datos[s].length) await db.bulkPut(s, datos[s]);
    }
    await cargarConfig();
    const ahora = new Date();
    state.calY = ahora.getFullYear();
    state.calM = ahora.getMonth();
    state.dashY = ahora.getFullYear();
    state.dashM = -1;
    state.dashCat = '';
    state.tab = 'panel';
    actualizarBanner();
    render();
  }, 'Importar');
}

function modalInforme() {
  const hoy = new Date();
  const primero = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-01';
  abrirForm({
    titulo: 'Generar informe / Exportar',
    sinAdjuntos: true,
    guardarTexto: 'Generar informe',
    campos:
      '<p class="hint">Genera un documento limpio y cronológico con totales de gastos, reparto real de residencia, seguimiento escolar y tablas de cada sección, con referencia numerada de los adjuntos. Imprímelo o guárdalo como PDF desde el diálogo de impresión.</p>' +
      fldF('Desde', inputF('rDesde', 'date', primero, true)) +
      fldF('Hasta', inputF('rHasta', 'date', hoyISO(), true)),
    guardar: () => {
      const d = val('rDesde'), h = val('rHasta');
      if (d > h) { alert('La fecha "Desde" debe ser anterior a "Hasta".'); return; }
      generarInforme(d, h);
      closeModal();
    },
  });
}

async function generarInforme(desde, hasta) {
  const [gastos, dias, escolar, inc, redes, mensajes] = await Promise.all([
    db.getAll('gastos'), db.getAll('dias'), db.getAll('escolar'),
    db.getAll('incidencias'), db.getAll('redes'), db.getAll('mensajes'),
  ]);
  const f = (arr, campo) => arr.filter((r) => enRango(r[campo], desde, hasta))
    .sort((a, b) => String(a[campo]).localeCompare(String(b[campo])));

  const gastosF = f(gastos, 'fecha');
  const escolarF = f(escolar, 'fecha');
  const incF = f(inc, 'fechaHora');
  const redesF = f(redes, 'fecha');
  const mensajesF = f(mensajes, 'fecha');

  const porCat = {};
  gastosF.forEach((g) => {
    const c = porCat[g.categoria] = porCat[g.categoria] || { bruto: 0, reemb: 0 };
    c.bruto += Number(g.bruto) || 0;
    c.reemb += Number(g.reembolsado) || 0;
  });
  const bruto = gastosF.reduce((s, g) => s + (Number(g.bruto) || 0), 0);
  const reemb = gastosF.reduce((s, g) => s + (Number(g.reembolsado) || 0), 0);

  const diasMap = {};
  dias.forEach((d) => { diasMap[d.id] = d; });
  const hoy = hoyISO();
  const per = { madre: 0, padre: 0, vac_madre: 0, vac_padre: 0 };
  const comidas = { madre: 0, padre: 0, colegio: 0 };
  const recogidas = { madre: 0, padre: 0, otro: 0 };
  let totalDias = 0;
  const hastaEfectivo = hasta < hoy ? hasta : hoy;
  const cursor = new Date(desde + 'T00:00:00');
  const fin = new Date(hastaEfectivo + 'T00:00:00');
  while (cursor <= fin) {
    const iso = fmtISO(cursor);
    if (iso >= desde) {
      totalDias++;
      const d = diasMap[iso] || {};
      const p = d.pernocta || config.base.pernocta;
      if (per[p] != null) per[p]++;
      const c = d.comida || config.base.comida;
      if (comidas[c] != null) comidas[c]++;
      const r = d.recogida || config.base.recogida;
      if (recogidas[r] != null) recogidas[r]++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  const pct = (n) => totalDias ? (100 * n / totalDias).toFixed(1) + ' %' : '—';

  let nAdj = 0;
  const anexo = [];
  const codes = (adjuntos, prefijo) => (adjuntos || []).map((a) => {
    nAdj++;
    const code = prefijo + nAdj;
    anexo.push('<li><strong>[' + code + ']</strong> ' + esc(a.nombre) + ' (' + esc(a.tipo || 'archivo') + ')</li>');
    return '[' + code + ']';
  }).join(' ');

  const th = (t) => '<th>' + esc(t) + '</th>';

  const tablaEsc = escolarF.length
    ? '<table><thead><tr>' + th('Fecha') + th('Canal') + th('Destinatario') + th('Asunto') + th('Gestionó') + th('Adjuntos') + '</tr></thead><tbody>' +
      escolarF.map((r) => '<tr><td>' + fmtFecha(r.fecha) + '</td><td>' + esc(r.canal) + '</td><td>' + esc(r.destinatario) + '</td><td>' + esc(r.asunto) +
        (r.notas ? '<br><span style="color:#555">' + esc(r.notas) + '</span>' : '') + '</td><td>' + esc(r.gestion || '—') + '</td><td>' + (codes(r.adjuntos, 'E') || '—') + '</td></tr>').join('') +
      '</tbody></table>'
    : '<p>Sin comunicaciones escolares en el periodo.</p>';

  const tablaGastos = gastosF.length
    ? '<table><thead><tr>' + th('Fecha') + th('Categoría') + th('Concepto') + th('Bruto') + th('Reemb.') + th('Neto') + th('Avisado') + th('Estado padre') + th('Adjuntos') + '</tr></thead><tbody>' +
      gastosF.map((r) => '<tr><td>' + fmtFecha(r.fecha) + '</td><td>' + esc(r.categoria) + '</td><td>' + esc(r.concepto) + '</td>' +
        '<td>' + eur(r.bruto) + '</td><td>' + eur(r.reembolsado) + '</td><td>' + eur((Number(r.bruto) || 0) - (Number(r.reembolsado) || 0)) + '</td>' +
        '<td>' + (r.avisado === 'si' ? 'Sí' + (r.fechaAviso ? ' (' + fmtFecha(r.fechaAviso) + ')' : '') : 'No') + '</td>' +
        '<td>' + esc(labelDe(ESTADO_PADRE, r.estadoPadre)) + '</td><td>' + (codes(r.adjuntos, 'G') || '—') + '</td></tr>').join('') +
      '</tbody></table>'
    : '<p>Sin gastos en el periodo.</p>';

  const tablaInc = incF.length
    ? '<table><thead><tr>' + th('Fecha y hora') + th('Tipo') + th('Descripción') + th('Adjuntos') + '</tr></thead><tbody>' +
      incF.map((r) => '<tr><td>' + fmtFecha(r.fechaHora) + (r.hora ? ' ' + r.hora : '') + '</td><td>' + esc(r.tipo) + '</td><td>' + esc(r.descripcion) +
        '</td><td>' + (codes(r.adjuntos, 'I') || '—') + '</td></tr>').join('') + '</tbody></table>'
    : '<p>Sin incidencias en el periodo.</p>';

  const tablaRedes = redesF.length
    ? '<table><thead><tr>' + th('Fecha') + th('Plataforma') + th('Título / enlace') + th('Quién aparece') + th('Adjuntos') + '</tr></thead><tbody>' +
      redesF.map((r) => '<tr><td>' + fmtFecha(r.fecha) + '</td><td>' + esc(r.plataforma) + '</td><td>' + esc(r.titulo) + '</td><td>' + esc(r.descripcion) +
        '</td><td>' + (codes(r.adjuntos, 'R') || '—') + '</td></tr>').join('') + '</tbody></table>'
    : '<p>Sin publicaciones registradas en el periodo.</p>';

  const tablaMsg = mensajesF.length
    ? '<table><thead><tr>' + th('Fecha') + th('Canal') + th('Emisor / receptor') + th('Asunto y texto (extracto)') + th('Adjuntos') + '</tr></thead><tbody>' +
      mensajesF.map((r) => '<tr><td>' + fmtFecha(r.fecha) + '</td><td>' + esc(r.canal) + '</td><td>' + esc(r.interlocutores) + '</td><td>' +
        esc(r.asunto || '') + '<br><span style="color:#555;white-space:pre-wrap">' + esc((r.texto || '').slice(0, 400)) + '</span></td>' +
        '<td>' + (codes(r.adjuntos, 'M') || '—') + '</td></tr>').join('') + '</tbody></table>'
    : '<p>Sin mensajes archivados en el periodo.</p>';

  const baseNota = 'Días sin registro manual: se aplica la configuración base (' + labelDe(PERNOCTAS, config.base.pernocta) + ').';

  const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe coparentalidad ' + desde + ' a ' + hasta + '</title>' +
    '<style>body{font-family:Georgia,serif;font-size:12px;color:#111;margin:24px;max-width:900px}h1{font-size:19px;margin:0 0 4px}h2{font-size:15px;border-bottom:1px solid #999;padding-bottom:3px;margin-top:26px}table{width:100%;border-collapse:collapse;margin:8px 0;font-size:11px}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eee}.meta{color:#444;font-size:11px}.pie{margin-top:30px;color:#555;font-size:10px;border-top:1px solid #ccc;padding-top:8px}</style></head><body>' +
    '<h1>Informe de coparentalidad — ' + esc(config.menor || 'Menor') + '</h1>' +
    '<p class="meta">Periodo: ' + fmtFecha(desde) + ' – ' + fmtFecha(hasta) + ' · Documento generado el ' + fmtFecha(hoyISO()) +
    ' · Registro personal con datos locales. Documento de apoyo para mediación familiar o Juge auxiliaire aux affaires familiales (JAF).</p>' +

    '<h2>1. Gastos y facturas (total bruto ' + eur(bruto) + ' · reembolsado ' + eur(reemb) + ' · neto ' + eur(bruto - reemb) + ')</h2>' +
    (Object.keys(porCat).length
      ? '<table><thead><tr>' + th('Categoría') + th('Bruto') + th('Reembolsado SS/Mutua') + th('Neto (reste à charge)') + '</tr></thead><tbody>' +
        Object.keys(porCat).map((c) => '<tr><td>' + esc(c) + '</td><td>' + eur(porCat[c].bruto) + '</td><td>' + eur(porCat[c].reemb) + '</td><td>' + eur(porCat[c].bruto - porCat[c].reemb) + '</td></tr>').join('') +
        '</tbody></table>' : '<p>Sin gastos.</p>') +
    tablaGastos +

    '<h2>2. Reparto real de residencia (résidence habituelle)</h2>' +
    '<p>Pernoctas sobre ' + totalDias + ' días transcurridos del periodo. ' + esc(baseNota) + '</p>' +
    '<table><thead><tr>' + th('Progenitor / modalidad') + th('Pernoctas') + th('%') + th('Comidas mediodía') + th('Recogidas 16:30') + '</tr></thead><tbody>' +
    '<tr><td>Madre</td><td>' + per.madre + '</td><td>' + pct(per.madre) + '</td><td>' + comidas.madre + '</td><td>' + recogidas.madre + '</td></tr>' +
    '<tr><td>Padre</td><td>' + per.padre + '</td><td>' + pct(per.padre) + '</td><td>' + comidas.padre + '</td><td>' + recogidas.padre + '</td></tr>' +
    '<tr><td>Vacaciones madre</td><td>' + per.vac_madre + '</td><td>' + pct(per.vac_madre) + '</td><td>—</td><td>—</td></tr>' +
    '<tr><td>Vacaciones padre</td><td>' + per.vac_padre + '</td><td>' + pct(per.vac_padre) + '</td><td>—</td><td>—</td></tr>' +
    (recogidas.otro ? '<tr><td>Recogida por otra persona</td><td>—</td><td>—</td><td>—</td><td>' + recogidas.otro + '</td></tr>' : '') +
    '</tbody></table>' +
    '<p>Comidas de mediodía: Madre ' + comidas.madre + ' · Padre ' + comidas.padre + ' · Colegio ' + comidas.colegio + '.</p>' +

    '<h2>3. Seguimiento escolar</h2>' +
    '<p>Centro: ' + esc(config.escuela.centro || '—') + (config.escuela.curso ? ' · Curso: ' + esc(config.escuela.curso) : '') +
    '. <strong>Referente habitual de contacto: ' + esc(config.escuela.referente || '—') + '</strong>' +
    (config.escuela.referente === 'Madre' ? ' (correos y llamadas del centro dirigidos habitualmente a la madre).' : '.') +
    (config.escuela.nota ? ' ' + esc(config.escuela.nota) : '') +
    ' Total de comunicaciones en el periodo: ' + escolarF.length + '.</p>' +
    tablaEsc +

    '<h2>4. Incidencias de comunicación (móvil / llamadas)</h2>' + tablaInc +
    '<h2>5. Publicaciones en redes / YouTube</h2>' + tablaRedes +
    '<h2>6. Archivo de emails y mensajes</h2>' + tablaMsg +

    '<h2>Anexo — Referencia de adjuntos (' + nAdj + ')</h2>' +
    (nAdj ? '<ol>' + anexo.join('') + '</ol>' : '<p>Sin adjuntos registrados en el periodo. Los adjuntos pueden exportarse desde la aplicación con la copia de seguridad JSON.</p>') +
    '<p class="pie">Documento generado localmente a partir de un registro personal. No constituye asesoramiento jurídico. Los adjuntos referenciados se conservan en el navegador y en la copia de seguridad JSON.</p>' +
    '</body></html>';

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '100%';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch (e) { /* navegadores que bloquean la impresión automática */ }
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
      URL.revokeObjectURL(url);
    }, 60000);
  };
  iframe.src = url;
  openModal(
    '<h3>Informe generado</h3>' +
    '<p style="font-size:.9rem">Se ha abierto el diálogo de impresión: elige <strong>Guardar como PDF</strong> para obtener el documento. Si no aparece, abre la vista previa:</p>' +
    '<div class="modal-actions"><button class="btn" data-close type="button">Cerrar</button>' +
    '<a class="btn btn-primary" href="' + url + '" target="_blank" rel="noopener">Abrir vista previa</a></div>'
  );
}

function menuRapido() {
  const opts = [
    ['dia', '📅 Día del calendario'],
    ['gasto', '€ Gasto / factura'],
    ['escuela', '🏫 Comunicación escolar'],
    ['incidencia', '📵 Incidencia de llamada'],
    ['red', '▶️ Publicación en redes'],
    ['mensaje', '✉️ Archivar mensaje'],
  ];
  openModal('<h3>Añadir registro</h3>' +
    '<div style="display:flex;flex-direction:column;gap:8px">' +
    opts.map((o) => '<button class="btn" data-rapido="' + o[0] + '" type="button" style="text-align:left">' + o[1] + '</button>').join('') +
    '</div><div class="modal-actions"><button class="btn" data-close type="button">Cancelar</button></div>');
  document.querySelectorAll('[data-rapido]').forEach((b) => {
    b.addEventListener('click', () => {
      const v = b.getAttribute('data-rapido');
      closeModal();
      if (v === 'dia') {
        state.tab = 'calendario';
        render();
        setTimeout(() => abrirDia(hoyISO()), 150);
        return;
      }
      const mapa = {
        gasto: () => formGasto(null),
        escuela: () => formEscolar(null),
        incidencia: () => formIncidencia(null),
        red: () => formRed(null),
        mensaje: () => formMensaje(null),
      };
      if (mapa[v]) mapa[v]();
    });
  });
}

function menuBackup() {
  openModal('<h3>Copia de seguridad</h3>' +
    '<p class="hint">Exporta un archivo JSON con todos los registros y adjuntos, o importa una copia previa. Todo se procesa en tu navegador.</p>' +
    '<div style="display:flex;flex-direction:column;gap:8px">' +
    '<button class="btn btn-primary" id="mbExport" type="button">Exportar copia completa (JSON)</button>' +
    '<button class="btn" id="mbImport" type="button">Importar copia (JSON)</button>' +
    '<input type="file" id="mbFile" accept="application/json" style="display:none">' +
    '</div><div class="modal-actions"><button class="btn" data-close type="button">Cerrar</button></div>');
  document.getElementById('mbExport').addEventListener('click', exportarBackup);
  document.getElementById('mbImport').addEventListener('click', () => document.getElementById('mbFile').click());
  document.getElementById('mbFile').addEventListener('change', importarBackup);
}
