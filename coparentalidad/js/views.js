'use strict';

function filtroBarraHTML() {
  const anios = [];
  for (let y = new Date().getFullYear() + 1; y >= new Date().getFullYear() - 6; y--) anios.push([y, String(y)]);
  return '<div class="filters">' +
    fldF('Año', filtroSelect('fAnio', anios, state.dashY)) +
    fldF('Mes', filtroSelect('fMes', MESES.map((m, i) => [i, m]), state.dashM, true, 'Todo el año')) +
    fldF('Categoría de gasto', filtroSelect('fCat', CATEGORIAS.map((c) => [c, c]), state.dashCat, true)) +
    '</div>';
}

function leerFiltros() {
  const a = $('#fAnio'), m = $('#fMes'), c = $('#fCat');
  if (a) state.dashY = Number(a.value) || new Date().getFullYear();
  if (m) state.dashM = m.value === 'todos' ? -1 : Number(m.value);
  if (c) state.dashCat = c.value === 'todos' ? '' : c.value;
}

function periodoTexto() {
  if (state.dashM >= 0) return MESES[state.dashM] + ' ' + state.dashY;
  return 'año ' + state.dashY;
}

async function renderPanel() {
  const iniFin = rangoPeriodo(state.dashY, state.dashM);
  const [gastos, dias, esc, inc, redes] = await Promise.all([
    db.getAll('gastos'), db.getAll('dias'), db.getAll('escolar'),
    db.getAll('incidencias'), db.getAll('redes'),
  ]);

  const gastosF = gastos.filter((g) => enRango(g.fecha, iniFin[0], iniFin[1]) && (!state.dashCat || g.categoria === state.dashCat));
  const bruto = gastosF.reduce((s, g) => s + (Number(g.bruto) || 0), 0);
  const reemb = gastosF.reduce((s, g) => s + (Number(g.reembolsado) || 0), 0);
  const neto = bruto - reemb;

  const porCat = {};
  gastosF.forEach((g) => {
    const c = porCat[g.categoria] = porCat[g.categoria] || { bruto: 0, reemb: 0 };
    c.bruto += Number(g.bruto) || 0;
    c.reemb += Number(g.reembolsado) || 0;
  });

  const hoy = hoyISO();
  const per = { madre: 0, padre: 0, vac_madre: 0, vac_padre: 0 };
  const comidas = { madre: 0, padre: 0, colegio: 0 };
  const recogidas = { madre: 0, padre: 0, otro: 0 };
  let totalDias = 0;
  const diasMap = {};
  dias.forEach((d) => { diasMap[d.id] = d; });
  const cursor = new Date(iniFin[0] + 'T00:00:00');
  const fin = new Date(iniFin[1] + 'T00:00:00');
  while (cursor <= fin) {
    const iso = fmtISO(cursor);
    if (iso <= hoy) {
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
  const pct = (n) => totalDias ? Math.round((n / totalDias) * 100) + '%' : '—';

  const escF = esc.filter((e) => enRango(e.fecha, iniFin[0], iniFin[1]));
  const incF = inc.filter((i) => enRango(i.fechaHora, iniFin[0], iniFin[1]));
  const redesF = redes.filter((r) => enRango(r.fecha, iniFin[0], iniFin[1]));
  const ref = config.escuela.referente || '—';

  main().innerHTML =
    '<div class="card"><h2>Panel resumen</h2><p class="hint">Periodo: ' + periodoTexto() + '</p>' +
    filtroBarraHTML() +
    '<div class="grid-2">' +
    '<div class="kpis">' +
    kpi('Gasto bruto', eur(bruto), '') +
    kpi('Reembolsado SS/Mutua', eur(reemb), 'ok') +
    kpi('Neto a mi cargo (reste à charge)', eur(neto), neto > 0 ? 'danger' : '') +
    '</div>' +
    tablaPorCat(porCat) +
    '</div></div>' +

    '<div class="grid-2">' +
    '<div class="card"><h2>Reparto real de residencia (résidence habituelle)</h2>' +
    '<p class="hint">Pernoctas del periodo (' + totalDias + ' días transcurridos). Los días sin registro usan la configuración base.</p>' +
    '<table><tbody>' +
    '<tr><td>' + chipPernocta('madre') + '</td><td class="num">' + per.madre + ' (' + pct(per.madre) + ')</td></tr>' +
    '<tr><td>' + chipPernocta('padre') + '</td><td class="num">' + per.padre + ' (' + pct(per.padre) + ')</td></tr>' +
    '<tr><td>' + chipPernocta('vac_madre') + '</td><td class="num">' + per.vac_madre + '</td></tr>' +
    '<tr><td>' + chipPernocta('vac_padre') + '</td><td class="num">' + per.vac_padre + '</td></tr>' +
    '</tbody></table>' +
    '<p class="hint" style="margin-top:10px">Comidas de mediodía: Madre ' + comidas.madre + ' · Padre ' + comidas.padre + ' · Colegio ' + comidas.colegio +
    '<br>Recogidas 16:30: Madre ' + recogidas.madre + ' · Padre ' + recogidas.padre + ' · Otro ' + recogidas.otro + '</p>' +
    '</div>' +

    '<div class="card"><h2>Seguimiento escolar</h2>' +
    '<p class="hint">Referente habitual de contacto: <strong>' + esc(ref) + '</strong>' +
    (ref === 'Madre' ? ' (correos y llamadas del centro dirigidos habitualmente a la madre)' : '') + '</p>' +
    '<div class="kpis">' +
    kpi('Comunicaciones escolares', String(escF.length), '') +
    kpi('Dirigidas a la Madre', String(escF.filter((e) => e.destinatario === 'Madre').length), 'danger') +
    kpi('Dirigidas al Padre', String(escF.filter((e) => e.destinatario === 'Padre').length), '') +
    '</div></div>' +

    '<div class="card"><h2>Incidencias de comunicación</h2>' +
    '<div class="kpis">' + kpi('Incidencias registradas en el periodo', String(incF.length), '') + '</div></div>' +

    '<div class="card"><h2>Publicaciones en redes</h2>' +
    '<div class="kpis">' + kpi('Publicaciones registradas en el periodo', String(redesF.length), '') + '</div></div>' +
    '</div>';

  $('#fAnio').addEventListener('change', () => { leerFiltros(); render(); });
  $('#fMes').addEventListener('change', () => { leerFiltros(); render(); });
  $('#fCat').addEventListener('change', () => { leerFiltros(); render(); });
}

function tablaPorCat(porCat) {
  const claves = Object.keys(porCat);
  if (!claves.length) return '<p class="empty-note">Sin gastos en el periodo.</p>';
  return '<table><thead><tr><th>Categoría</th><th class="num">Bruto</th><th class="num">Reemb.</th><th class="num">Neto</th></tr></thead><tbody>' +
    claves.map((c) => {
      const v = porCat[c];
      return '<tr><td>' + esc(c) + '</td><td class="num">' + eur(v.bruto) + '</td><td class="num">' + eur(v.reemb) + '</td><td class="num">' + eur(v.bruto - v.reemb) + '</td></tr>';
    }).join('') + '</tbody></table>';
}

async function renderCalendario() {
  const y = state.calY, m = state.calM;
  const dias = await db.getAll('dias');
  const diasMap = {};
  dias.forEach((d) => { diasMap[d.id] = d; });

  const iniFin = rangoPeriodo(y, m);
  const hoy = hoyISO();
  const per = { madre: 0, padre: 0, vac_madre: 0, vac_padre: 0 };
  let total = 0;
  const cursor = new Date(iniFin[0] + 'T00:00:00');
  const fin = new Date(iniFin[1] + 'T00:00:00');
  while (cursor <= fin) {
    const iso = fmtISO(cursor);
    if (iso <= hoy) {
      total++;
      const p = (diasMap[iso] || {}).pernocta || config.base.pernocta;
      if (per[p] != null) per[p]++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  const pct = (n) => total ? Math.round((n / total) * 100) + '%' : '—';

  const aper = { madre: 0, padre: 0, vac_madre: 0, vac_padre: 0 };
  let atotal = 0;
  const ac = new Date(y + '-01-01T00:00:00');
  const afin = new Date(Math.min(new Date(y + '-12-31T00:00:00').getTime(), new Date(hoy + 'T00:00:00').getTime()));
  while (ac <= afin) {
    const iso = fmtISO(ac);
    const p = (diasMap[iso] || {}).pernocta || config.base.pernocta;
    if (aper[p] != null) aper[p]++;
    atotal++;
    ac.setDate(ac.getDate() + 1);
  }
  const apct = (n) => atotal ? Math.round((n / atotal) * 100) + '%' : '—';

  const primerDow = (new Date(y, m, 1).getDay() + 6) % 7;
  const numDias = new Date(y, m + 1, 0).getDate();

  let celdas = '';
  for (let i = 0; i < primerDow; i++) celdas += '<div class="cal-cell empty"></div>';
  for (let d = 1; d <= numDias; d++) {
    const iso = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    const reg = diasMap[iso];
    const p = (reg && reg.pernocta) || config.base.pernocta;
    const nota = reg && reg.notas ? '✎ ' + reg.notas : '';
    celdas += '<div class="cal-cell' + (iso === hoy ? ' today' : '') + '" data-dia="' + iso + '">' +
      '<span class="cal-daynum">' + d + '</span>' + chipPernocta(p) +
      (nota ? '<span class="cal-note">' + esc(nota) + '</span>' : '') +
      '</div>';
  }

  main().innerHTML =
    '<div class="card">' +
    '<div class="cal-head"><h2>' + MESES[m] + ' ' + y + '</h2>' +
    '<div class="cal-nav">' +
    '<button class="btn btn-sm" id="calPrev" type="button">‹</button>' +
    '<button class="btn btn-sm" id="calHoy" type="button">Hoy</button>' +
    '<button class="btn btn-sm" id="calNext" type="button">›</button>' +
    '</div></div>' +
    '<div class="cal-summary">' +
    '<span><strong>Pernoctas ' + MESES[m] + ':</strong> Madre ' + per.madre + ' (' + pct(per.madre) + ') · Padre ' + per.padre + ' (' + pct(per.padre) + ')</span>' +
    '<span><strong>Pernoctas ' + y + ':</strong> Madre ' + aper.madre + ' (' + apct(aper.madre) + ') · Padre ' + aper.padre + ' (' + apct(aper.padre) + ')</span>' +
    '</div>' +
    '<div class="cal-grid">' +
    DOW.map((d) => '<div class="cal-dow">' + d + '</div>').join('') + celdas +
    '</div>' +
    '<p class="hint" style="margin-top:10px">Toca un día para registrar pernocta, comidas, recogida y notas. Los días sin registro muestran la configuración base (' +
    esc(labelDe(PERNOCTAS, config.base.pernocta)) + ').</p>' +
    '</div>';

  $('#calPrev').addEventListener('click', () => { state.calM--; if (state.calM < 0) { state.calM = 11; state.calY--; } render(); });
  $('#calNext').addEventListener('click', () => { state.calM++; if (state.calM > 11) { state.calM = 0; state.calY++; } render(); });
  $('#calHoy').addEventListener('click', () => { const n = new Date(); state.calY = n.getFullYear(); state.calM = n.getMonth(); render(); });
  main().querySelectorAll('[data-dia]').forEach((c) => {
    c.addEventListener('click', () => abrirDia(c.getAttribute('data-dia')));
  });
}

async function abrirDia(iso) {
  const reg = await db.get('dias', iso);
  const d = reg || {};
  const b = config.base;
  abrirForm({
    titulo: 'Día ' + fmtFecha(iso),
    sinAdjuntos: true,
    guardarTexto: 'Guardar día',
    campos:
      fldF('Pernocta (résidence habituelle)', segF('fPernocta', PERNOCTAS, d.pernocta || b.pernocta)) +
      fldF('Comida de mediodía', segF('fComida', COMIDAS, d.comida || b.comida)) +
      fldF('Desayuno', segF('fDesayuno', PADRES, d.desayuno || b.desayuno)) +
      fldF('Cena', segF('fCena', PADRES, d.cena || b.cena)) +
      fldF('Ducha', segF('fDucha', PADRES, d.ducha || b.ducha)) +
      fldF('Recogida escolar 16:30', segF('fRecogida', RECOGIDAS, d.recogida || b.recogida)) +
      fldF('Notas del día (opcional)', '<textarea id="fNotas">' + esc(d.notas || '') + '</textarea>') +
      (reg ? '<button class="btn btn-danger btn-sm" id="btnResetDia" type="button">Restablecer a configuración base</button>' : ''),
    guardar: async () => {
      await db.put('dias', {
        id: iso,
        pernocta: radioVal('fPernocta'),
        comida: radioVal('fComida'),
        desayuno: radioVal('fDesayuno'),
        cena: radioVal('fCena'),
        ducha: radioVal('fDucha'),
        recogida: radioVal('fRecogida'),
        notas: val('fNotas'),
      });
      closeModal();
      render();
    },
  });
  const btnReset = document.getElementById('btnResetDia');
  if (btnReset) {
    btnReset.addEventListener('click', async () => {
      await db.delete('dias', iso);
      closeModal();
      render();
    });
  }
}

async function renderEscuela() {
  const rows = (await db.getAll('escolar')).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const e = config.escuela;
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Perfil escolar</h2>' +
    '<p class="hint">Referente habitual de contacto: <strong>' + esc(e.referente || '—') + '</strong>' +
    (e.referente === 'Madre' ? ' — correos y llamadas de avisos/incidencias dirigidos habitualmente a la madre.' : '') +
    '</p></div><button class="btn" id="btnPerfil" type="button">Editar perfil</button></div>' +
    '<dl class="detail-grid">' +
    '<dt>Centro</dt><dd>' + esc(e.centro || '—') + '</dd>' +
    '<dt>Curso</dt><dd>' + esc(e.curso || '—') + '</dd>' +
    '<dt>Nota</dt><dd>' + esc(e.nota || '—') + '</dd>' +
    '</dl></div>' +
    '<div class="card"><div class="card-head"><h2>Comunicaciones y avisos escolares</h2>' +
    '<button class="btn btn-primary" id="btnNuevaEsc" type="button">＋ Registrar comunicación</button></div>' +
    (rows.length
      ? '<table><thead><tr><th>Fecha / Asunto</th><th>Canal / Destinatario</th><th>Adjuntos</th></tr></thead><tbody>' +
        rows.map((r) => filaLista(r.id, fmtFecha(r.fecha) + ' — ' + r.asunto,
          r.canal + ' · Gestionó: ' + esc(r.gestion || '—'),
          '<span class="chip ' + (r.destinatario === 'Madre' ? 'chip-madre' : r.destinatario === 'Padre' ? 'chip-padre' : 'chip-otro') + '">' + esc(r.destinatario) + '</span>',
          adjTexto(r.adjuntos))).join('') + '</tbody></table>'
      : '<p class="empty-note">Sin comunicaciones registradas todavía.</p>') +
    '</div>';

  $('#btnPerfil').addEventListener('click', editarPerfilEscuela);
  $('#btnNuevaEsc').addEventListener('click', () => formEscolar(null));
  main().querySelectorAll('[data-ver]').forEach((tr) => {
    tr.addEventListener('click', async () => {
      const r = await db.get('escolar', tr.getAttribute('data-ver'));
      if (r) formEscolar(r, true);
    });
  });
}

function editarPerfilEscuela() {
  const e = config.escuela;
  abrirForm({
    titulo: 'Perfil escolar',
    sinAdjuntos: true,
    campos:
      fldF('Centro escolar', inputF('fCentro', 'text', e.centro)) +
      fldF('Curso', inputF('fCurso', 'text', e.curso)) +
      fldF('Referente habitual de contacto', selectF('fRef', DESTINOS, e.referente)) +
      fldF('Nota (contexto objetivo)', '<textarea id="fNota">' + esc(e.nota || '') + '</textarea>'),
    guardar: async () => {
      config.escuela = { centro: val('fCentro'), curso: val('fCurso'), referente: val('fRef'), nota: val('fNota') };
      await guardarConfig();
      closeModal();
      render();
    },
  });
}

function formEscolar(r, ver) {
  r = r || { fecha: hoyISO(), canal: CANALES_ESC[0], destinatario: 'Madre', asunto: '', gestion: '', notas: '', adjuntos: [] };
  abrirForm({
    titulo: ver ? 'Comunicación escolar' : 'Registrar comunicación escolar',
    adjuntos: r.adjuntos,
    campos:
      fldF('Fecha', inputF('fFecha', 'date', r.fecha, true)) +
      fldF('Canal', selectF('fCanal', CANALES_ESC.map((c) => [c, c]), r.canal)) +
      fldF('Destinatario principal', selectF('fDest', DESTINOS, r.destinatario)) +
      fldF('Asunto o resumen objetivo', inputF('fAsunto', 'text', r.asunto, true)) +
      fldF('¿Quién gestionó la respuesta o incidencia?', selectF('fGestion', DESTINOS, r.gestion)) +
      fldF('Notas', '<textarea id="fNotas">' + esc(r.notas || '') + '</textarea>'),
    guardar: async () => {
      const obj = {
        id: r.id || uid(), fecha: val('fFecha'), canal: val('fCanal'), destinatario: val('fDest'),
        asunto: val('fAsunto'), gestion: val('fGestion'), notas: val('fNotas'),
        adjuntos: leerAdjuntosActuales(),
      };
      await db.put('escolar', obj);
      closeModal();
      render();
    },
  });
  if (ver) anadirAccionesRegistro('escolar', r.id);
}

async function renderGastos() {
  const rows = (await db.getAll('gastos')).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const totalBruto = rows.reduce((s, g) => s + (Number(g.bruto) || 0), 0);
  const totalNeto = rows.reduce((s, g) => s + ((Number(g.bruto) || 0) - (Number(g.reembolsado) || 0)), 0);
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Gastos y facturas</h2>' +
    '<p class="hint">Total registrado: ' + eur(totalBruto) + ' · Neto a tu cargo (reste à charge): ' + eur(totalNeto) + '</p></div>' +
    '<button class="btn btn-primary" id="btnNuevoGasto" type="button">＋ Añadir gasto</button></div>' +
    (rows.length
      ? '<table><thead><tr><th>Fecha / Concepto</th><th>Categoría</th><th class="num">Bruto</th><th class="num">Neto</th><th>Padre</th><th>Adj.</th></tr></thead><tbody>' +
        rows.map((r) => filaGasto(r)).join('') + '</tbody></table>'
      : '<p class="empty-note">Sin gastos registrados todavía.</p>') +
    '</div>';
  $('#btnNuevoGasto').addEventListener('click', () => formGasto(null));
  main().querySelectorAll('[data-ver]').forEach((tr) => {
    tr.addEventListener('click', async () => {
      const r = await db.get('gastos', tr.getAttribute('data-ver'));
      if (r) formGasto(r, true);
    });
  });
}

function filaGasto(r) {
  const neto = (Number(r.bruto) || 0) - (Number(r.reembolsado) || 0);
  return '<tr class="rowlink" data-ver="' + esc(r.id) + '">' +
    '<td><strong>' + fmtFecha(r.fecha) + '</strong> — ' + esc(r.concepto) + '</td>' +
    '<td>' + esc(r.categoria) + '</td>' +
    '<td class="num">' + eur(r.bruto) + '</td>' +
    '<td class="num">' + eur(neto) + '</td>' +
    '<td>' + chipEstado(r.estadoPadre) + '</td>' +
    '<td>' + (r.adjuntos && r.adjuntos.length ? '📎 ' + r.adjuntos.length : '—') + '</td></tr>';
}

function formGasto(r, ver) {
  r = r || { fecha: hoyISO(), categoria: CATEGORIAS[0], concepto: '', bruto: '', reembolsado: '', avisado: 'no', fechaAviso: '', estadoPadre: 'pendiente', notas: '', adjuntos: [] };
  abrirForm({
    titulo: ver ? 'Gasto' : 'Registrar gasto',
    adjuntos: r.adjuntos,
    campos:
      fldF('Fecha', inputF('fFecha', 'date', r.fecha, true)) +
      fldF('Categoría', selectF('fCat', CATEGORIAS.map((c) => [c, c]), r.categoria)) +
      fldF('Concepto', inputF('fConcepto', 'text', r.concepto, true)) +
      fldF('Importe total (€)', inputF('fBruto', 'number', r.bruto, true, 'step="0.01" min="0"')) +
      fldF('Importe reembolsado Seguridad Social / Mutua (€)', inputF('fReemb', 'number', r.reembolsado, false, 'step="0.01" min="0"')) +
      fldF('Neto a mi cargo (calculado automáticamente)', '<input id="fNeto" type="text" readonly disabled value="' + esc(r.bruto === '' ? '' : (Number(r.bruto) || 0) - (Number(r.reembolsado) || 0)) + '">') +
      fldF('¿Se avisó al otro progenitor?', segF('fAvisado', SI_NO, r.avisado)) +
      fldF('Fecha del aviso', inputF('fFechaAviso', 'date', r.fechaAviso || '')) +
      fldF('Estado de reembolso del padre', selectF('fEstado', ESTADO_PADRE, r.estadoPadre)) +
      fldF('Notas', '<textarea id="fNotas">' + esc(r.notas || '') + '</textarea>'),
    guardar: async () => {
      const bruto = Number(val('fBruto')) || 0;
      const reemb = Number(val('fReemb')) || 0;
      await db.put('gastos', {
        id: r.id || uid(), fecha: val('fFecha'), categoria: val('fCat'), concepto: val('fConcepto'),
        bruto, reembolsado: reemb, neto: bruto - reemb,
        avisado: radioVal('fAvisado'), fechaAviso: val('fFechaAviso'),
        estadoPadre: val('fEstado'), notas: val('fNotas'),
        adjuntos: leerAdjuntosActuales(),
      });
      closeModal();
      render();
    },
  });
  const recalc = () => {
    const n = (Number(val('fBruto')) || 0) - (Number(val('fReemb')) || 0);
    document.getElementById('fNeto').value = n.toFixed(2) + ' €';
  };
  document.getElementById('fBruto').addEventListener('input', recalc);
  document.getElementById('fReemb').addEventListener('input', recalc);
  if (ver) anadirAccionesRegistro('gastos', r.id);
}

async function renderIncidencias() {
  const rows = (await db.getAll('incidencias')).sort((a, b) => ((b.fechaHora || '') + (b.hora || '')).localeCompare((a.fechaHora || '') + (a.hora || '')));
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Incidencias de comunicación (móvil / llamadas)</h2>' +
    '<p class="hint">Registro objetivo de hechos: llamadas rechazadas, móvil apagado, bloqueos…</p></div>' +
    '<button class="btn btn-primary" id="btnNuevaInc" type="button">＋ Registrar incidencia</button></div>' +
    (rows.length
      ? '<table><thead><tr><th>Fecha y hora</th><th>Tipo / Descripción</th><th>Adjuntos</th></tr></thead><tbody>' +
        rows.map((r) => filaLista(r.id, fmtFecha(r.fechaHora) + (r.hora ? ' ' + r.hora : ''), r.tipo,
          '<span class="chip chip-danger">' + esc(r.tipo) + '</span>', adjTexto(r.adjuntos))).join('') +
        '</tbody></table>'
      : '<p class="empty-note">Sin incidencias registradas todavía.</p>') +
    '</div>';
  $('#btnNuevaInc').addEventListener('click', () => formIncidencia(null));
  main().querySelectorAll('[data-ver]').forEach((tr) => {
    tr.addEventListener('click', async () => {
      const r = await db.get('incidencias', tr.getAttribute('data-ver'));
      if (r) formIncidencia(r, true);
    });
  });
}

function formIncidencia(r, ver) {
  r = r || { fechaHora: hoyISO(), hora: '', tipo: TIPOS_INC[0], descripcion: '', adjuntos: [] };
  abrirForm({
    titulo: ver ? 'Incidencia' : 'Registrar incidencia',
    adjuntos: r.adjuntos,
    campos:
      fldF('Fecha', inputF('fFecha', 'date', r.fechaHora, true)) +
      fldF('Hora', inputF('fHora', 'time', r.hora || '')) +
      fldF('Tipo', selectF('fTipo', TIPOS_INC.map((t) => [t, t]), r.tipo)) +
      fldF('Descripción objetiva de los hechos', '<textarea id="fDesc">' + esc(r.descripcion || '') + '</textarea>'),
    guardar: async () => {
      await db.put('incidencias', {
        id: r.id || uid(), fechaHora: val('fFecha'), hora: val('fHora'), tipo: val('fTipo'),
        descripcion: val('fDesc'), adjuntos: leerAdjuntosActuales(),
      });
      closeModal();
      render();
    },
  });
  if (ver) anadirAccionesRegistro('incidencias', r.id);
}

async function renderRedes() {
  const rows = (await db.getAll('redes')).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Registro de redes / YouTube</h2>' +
    '<p class="hint">Publicaciones detectadas (por ejemplo, voz o imagen del menor).</p></div>' +
    '<button class="btn btn-primary" id="btnNuevaRed" type="button">＋ Registrar publicación</button></div>' +
    (rows.length
      ? '<table><thead><tr><th>Fecha</th><th>Plataforma / Título</th><th>Adjuntos</th></tr></thead><tbody>' +
        rows.map((r) => filaLista(r.id, fmtFecha(r.fecha) + ' — ' + r.titulo, r.plataforma,
          '<span class="chip chip-padre">' + esc(r.plataforma) + '</span>', adjTexto(r.adjuntos))).join('') +
        '</tbody></table>'
      : '<p class="empty-note">Sin publicaciones registradas todavía.</p>') +
    '</div>';
  $('#btnNuevaRed').addEventListener('click', () => formRed(null));
  main().querySelectorAll('[data-ver]').forEach((tr) => {
    tr.addEventListener('click', async () => {
      const r = await db.get('redes', tr.getAttribute('data-ver'));
      if (r) formRed(r, true);
    });
  });
}

function formRed(r, ver) {
  r = r || { fecha: hoyISO(), plataforma: 'YouTube', titulo: '', descripcion: '', notas: '', adjuntos: [] };
  abrirForm({
    titulo: ver ? 'Publicación' : 'Registrar publicación',
    adjuntos: r.adjuntos,
    campos:
      fldF('Fecha de publicación o detección', inputF('fFecha', 'date', r.fecha, true)) +
      fldF('Plataforma', selectF('fPlat', PLATAFORMAS.map((p) => [p, p]), r.plataforma)) +
      fldF('Título o enlace del vídeo', inputF('fTitulo', 'text', r.titulo, true)) +
      fldF('¿Quién aparece / qué hace?', '<textarea id="fDesc">' + esc(r.descripcion || '') + '</textarea>') +
      fldF('Notas', '<textarea id="fNotas">' + esc(r.notas || '') + '</textarea>'),
    guardar: async () => {
      await db.put('redes', {
        id: r.id || uid(), fecha: val('fFecha'), plataforma: val('fPlat'), titulo: val('fTitulo'),
        descripcion: val('fDesc'), notas: val('fNotas'), adjuntos: leerAdjuntosActuales(),
      });
      closeModal();
      render();
    },
  });
  if (ver) anadirAccionesRegistro('redes', r.id);
}

async function renderMensajes() {
  const rows = (await db.getAll('mensajes')).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Archivo de emails y mensajes</h2>' +
    '<p class="hint">Copia textual de correos, SMS, WhatsApp o correo postal.</p></div>' +
    '<button class="btn btn-primary" id="btnNuevoMsg" type="button">＋ Archivar mensaje</button></div>' +
    (rows.length
      ? '<table><thead><tr><th>Fecha</th><th>Canal / Asunto</th><th>Adjuntos</th></tr></thead><tbody>' +
        rows.map((r) => filaLista(r.id, fmtFecha(r.fecha) + ' — ' + (r.asunto || '(sin asunto)'), r.canal + ' · ' + r.interlocutores,
          '<span class="chip chip-otro">' + esc(r.canal) + '</span>', adjTexto(r.adjuntos))).join('') +
        '</tbody></table>'
      : '<p class="empty-note">Sin mensajes archivados todavía.</p>') +
    '</div>';
  $('#btnNuevoMsg').addEventListener('click', () => formMensaje(null));
  main().querySelectorAll('[data-ver]').forEach((tr) => {
    tr.addEventListener('click', async () => {
      const r = await db.get('mensajes', tr.getAttribute('data-ver'));
      if (r) formMensaje(r, true);
    });
  });
}

function formMensaje(r, ver) {
  r = r || { fecha: hoyISO(), canal: 'Email', interlocutores: '', asunto: '', texto: '', notas: '', adjuntos: [] };
  abrirForm({
    titulo: ver ? 'Mensaje archivado' : 'Archivar mensaje',
    adjuntos: r.adjuntos,
    campos:
      fldF('Fecha', inputF('fFecha', 'date', r.fecha, true)) +
      fldF('Canal', selectF('fCanal', CANALES_MSG.map((c) => [c, c]), r.canal)) +
      fldF('Emisor / receptor', inputF('fInter', 'text', r.interlocutores, true)) +
      fldF('Asunto o resumen', inputF('fAsunto', 'text', r.asunto)) +
      fldF('Texto completo (pegar)', '<textarea id="fTexto" style="min-height:140px">' + esc(r.texto || '') + '</textarea>') +
      fldF('Notas', '<textarea id="fNotas">' + esc(r.notas || '') + '</textarea>'),
    guardar: async () => {
      await db.put('mensajes', {
        id: r.id || uid(), fecha: val('fFecha'), canal: val('fCanal'), interlocutores: val('fInter'),
        asunto: val('fAsunto'), texto: val('fTexto'), notas: val('fNotas'), adjuntos: leerAdjuntosActuales(),
      });
      closeModal();
      render();
    },
  });
  if (ver) anadirAccionesRegistro('mensajes', r.id);
}

async function renderAjustes() {
  const b = config.base;
  main().innerHTML =
    '<div class="card"><div class="card-head"><div><h2>Identidad y configuración base de residencia</h2>' +
    '<p class="hint">Valores por defecto para los días sin registro manual (por ejemplo: résidence habituelle con la madre).</p></div>' +
    '<button class="btn" id="btnEditBase" type="button">Editar</button></div>' +
    '<dl class="detail-grid">' +
    '<dt>Menor</dt><dd>' + esc(config.menor || '—') + '</dd>' +
    '<dt>Pernocta</dt><dd>' + esc(labelDe(PERNOCTAS, b.pernocta)) + '</dd>' +
    '<dt>Comida mediodía</dt><dd>' + esc(labelDe(COMIDAS, b.comida)) + '</dd>' +
    '<dt>Desayuno / Cena / Ducha</dt><dd>' + esc(labelDe(PADRES, b.desayuno)) + ' / ' +
    esc(labelDe(PADRES, b.cena)) + ' / ' + esc(labelDe(PADRES, b.ducha)) + '</dd>' +
    '<dt>Recogida 16:30</dt><dd>' + esc(labelDe(RECOGIDAS, b.recogida)) + '</dd>' +
    '</dl></div>' +
    '<div class="card"><h2>Copia de seguridad</h2>' +
    '<p class="hint">Exporta o importa un archivo JSON con todos los registros y adjuntos. Los datos nunca salen de este navegador salvo que tú exportes el archivo.</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn btn-primary" id="btnExport" type="button">Exportar copia completa (JSON)</button>' +
    '<button class="btn" id="btnImport" type="button">Importar copia (JSON)</button>' +
    '<input type="file" id="fileImport" accept="application/json" style="display:none">' +
    '</div></div>' +
    '<div class="card"><h2>Datos</h2>' +
    '<p class="hint">Los datos de ejemplo son ficticios y sirven para probar la aplicación.</p>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
    '<button class="btn" id="btnCargarEjemplo" type="button">Cargar datos de ejemplo</button>' +
    '<button class="btn btn-danger" id="btnBorrarTodo" type="button">Borrar todos los registros</button>' +
    '</div></div>';

  $('#btnEditBase').addEventListener('click', () => {
    const b2 = config.base;
    abrirForm({
      titulo: 'Configuración base',
      sinAdjuntos: true,
      campos:
        fldF('Nombre del menor', inputF('fMenor', 'text', config.menor)) +
        fldF('Pernocta habitual (résidence habituelle)', segF('fPernocta', PERNOCTAS, b2.pernocta)) +
        fldF('Comida de mediodía habitual', segF('fComida', COMIDAS, b2.comida)) +
        fldF('Desayuno habitual', segF('fDesayuno', PADRES, b2.desayuno)) +
        fldF('Cena habitual', segF('fCena', PADRES, b2.cena)) +
        fldF('Ducha habitual', segF('fDucha', PADRES, b2.ducha)) +
        fldF('Recogida escolar habitual', segF('fRecogida', RECOGIDAS, b2.recogida)),
      guardar: async () => {
        config.menor = val('fMenor');
        config.base = {
          pernocta: radioVal('fPernocta'), comida: radioVal('fComida'),
          desayuno: radioVal('fDesayuno'), cena: radioVal('fCena'),
          ducha: radioVal('fDucha'), recogida: radioVal('fRecogida'),
        };
        await guardarConfig();
        closeModal();
        render();
      },
    });
  });
  $('#btnExport').addEventListener('click', exportarBackup);
  $('#btnImport').addEventListener('click', () => $('#fileImport').click());
  $('#fileImport').addEventListener('change', importarBackup);
  $('#btnCargarEjemplo').addEventListener('click', () => {
    confirmar('Cargar datos de ejemplo', 'Se añadirán registros ficticios. Puedes borrarlos después con "Borrar todos los registros".', async () => {
      await seedSample(false);
      render();
    }, 'Cargar');
  });
  $('#btnBorrarTodo').addEventListener('click', () => {
    confirmar('Borrar todos los registros', 'Se eliminarán todos los registros y adjuntos de este navegador. La copia de seguridad no se ve afectada.', async () => {
      for (const s of STORES_DATOS) await db.clear(s);
      config.ejemplo = false;
      await guardarConfig();
      actualizarBanner();
      render();
    }, 'Borrar todo');
  });
}
