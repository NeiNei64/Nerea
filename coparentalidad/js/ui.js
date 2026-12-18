'use strict';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DOW = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const CATEGORIAS = ['Salud / Óptica / Dental', 'Colegio / Escolaridad', 'Actividades', 'Ropa / Vida diaria', 'Otros'];
const CANALES_ESC = ['Email', 'Llamada telefónica', 'Nota / Circular', 'Reunión'];
const CANALES_MSG = ['Email', 'SMS', 'WhatsApp', 'Correo postal'];
const TIPOS_INC = ['Llamada rechazada', 'Móvil apagado', 'Bloqueo de contacto', 'Otros'];
const PLATAFORMAS = ['YouTube', 'Instagram', 'TikTok', 'Facebook', 'Otra'];
const PERNOCTAS = [['madre', 'Madre'], ['padre', 'Padre'], ['vac_madre', 'Vacaciones madre'], ['vac_padre', 'Vacaciones padre']];
const COMIDAS = [['madre', 'Madre'], ['padre', 'Padre'], ['colegio', 'Colegio']];
const SI_NO = [['si', 'Sí'], ['no', 'No']];
const ESTADO_PADRE = [['pendiente', 'Pendiente'], ['rechazado', 'Rechazado'], ['pagado', 'Pagado'], ['na', 'No aplica']];
const DESTINOS = [['Madre', 'Madre'], ['Padre', 'Padre'], ['Ambos', 'Ambos']];
const PADRES = [['madre', 'Madre'], ['padre', 'Padre']];
const RECOGIDAS = [['madre', 'Madre'], ['padre', 'Padre'], ['otro', 'Otro']];
const STORES_DATOS = ['dias', 'gastos', 'escolar', 'incidencias', 'redes', 'mensajes'];
const MODAL_ROOT_ID = 'modalRoot';

const state = {
  tab: 'panel',
  calY: 0,
  calM: 0,
  dashY: 0,
  dashM: -1,
  dashCat: '',
  adjTemp: [],
};

let config = {
  id: 'config',
  menor: 'Hijo/a',
  base: { pernocta: 'madre', desayuno: 'madre', comida: 'padre', cena: 'madre', ducha: 'madre', recogida: 'padre' },
  escuela: { centro: '', curso: '', referente: 'Madre', nota: '' },
  ejemplo: false,
};

const $ = (sel) => document.querySelector(sel);
const main = () => document.getElementById('main');

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

function hoyISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function fmtISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function eur(n) {
  return (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

function fmtFecha(iso) {
  if (!iso) return '—';
  const p = String(iso).split('-');
  if (p.length < 3) return iso;
  return p[2].slice(0, 2) + '/' + p[1] + '/' + p[0];
}

function labelDe(pares, v) {
  const f = pares.find((p) => p[0] === v);
  return f ? f[1] : (v || '—');
}

function chipPernocta(v) {
  if (v === 'madre') return '<span class="chip chip-madre">Madre</span>';
  if (v === 'padre') return '<span class="chip chip-padre">Padre</span>';
  if (v === 'vac_madre') return '<span class="chip chip-vac">Vac. madre</span>';
  if (v === 'vac_padre') return '<span class="chip chip-vac">Vac. padre</span>';
  return '<span class="chip chip-otro">—</span>';
}

function chipComida(v) {
  if (v === 'colegio') return '<span class="chip chip-colegio">Colegio</span>';
  return chipPernocta(v);
}

function chipRecogida(v) {
  if (v === 'otro') return '<span class="chip chip-otro">Otro</span>';
  return chipPernocta(v);
}

function chipEstado(v) {
  const map = { pendiente: ['chip-warn', 'Pendiente'], rechazado: ['chip-danger', 'Rechazado'], pagado: ['chip-ok', 'Pagado'], na: ['chip-otro', 'No aplica'] };
  const m = map[v] || ['chip-otro', '—'];
  return '<span class="chip ' + m[0] + '">' + m[1] + '</span>';
}

function rangoPeriodo(y, m) {
  if (m >= 0) {
    const ini = y + '-' + String(m + 1).padStart(2, '0') + '-01';
    const fin = fmtISO(new Date(y, m + 1, 0));
    return [ini, fin];
  }
  return [y + '-01-01', y + '-12-31'];
}

function enRango(fecha, ini, fin) {
  return fecha && String(fecha) >= ini && String(fecha) <= fin;
}

function adjTexto(adj) {
  if (!adj || !adj.length) return '';
  return adj.length + ' adjunto' + (adj.length > 1 ? 's' : '');
}

function dataURLtoBlob(dataURL) {
  const parts = String(dataURL).split(',');
  const meta = parts[0].match(/:(.*?);/);
  const mime = meta ? meta[1] : 'application/octet-stream';
  const bin = atob(parts[1] || '');
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function verAdjunto(adj) {
  try {
    const blob = dataURLtoBlob(adj.data);
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    alert('No se pudo abrir el adjunto.');
  }
}

const inputF = (id, type, val0, req, extra) =>
  '<input id="' + id + '" type="' + type + '" value="' + esc(val0 == null ? '' : val0) + '"' + (req ? ' required' : '') + (extra ? ' ' + extra : '') + '>';

const selectF = (id, pares, val0) =>
  '<select id="' + id + '">' + pares.map((p) =>
    '<option value="' + esc(p[0]) + '"' + (p[0] === val0 ? ' selected' : '') + '>' + esc(p[1]) + '</option>').join('') + '</select>';

const segF = (name, pares, val0) =>
  '<div class="seg">' + pares.map((p) =>
    '<label><input type="radio" name="' + name + '" value="' + esc(p[0]) + '"' + (p[0] === val0 ? ' checked' : '') + '><span class="seg-opt">' + esc(p[1]) + '</span></label>').join('') + '</div>';

const fldF = (label, inner) => '<label class="fld"><span>' + esc(label) + '</span>' + inner + '</label>';

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function radioVal(name) {
  const el = document.querySelector('input[name="' + name + '"]:checked');
  return el ? el.value : null;
}

function openModal(html) {
  document.getElementById(MODAL_ROOT_ID).innerHTML =
    '<div class="modal-backdrop"><div class="modal">' + html + '</div></div>';
}

function closeModal() {
  document.getElementById(MODAL_ROOT_ID).innerHTML = '';
  state.adjTemp = [];
}

function confirmar(titulo, msg, onOk, textoOk) {
  openModal(
    '<h3>' + esc(titulo) + '</h3><p style="font-size:.9rem">' + esc(msg) + '</p>' +
    '<div class="modal-actions"><button class="btn" data-close type="button">Cancelar</button>' +
    '<button class="btn btn-danger" id="btnOk" type="button">' + esc(textoOk || 'Confirmar') + '</button></div>'
  );
  document.getElementById('btnOk').addEventListener('click', () => { closeModal(); onOk(); });
}

function abrirForm(opts) {
  state.adjTemp = Array.isArray(opts.adjuntos) ? opts.adjuntos.slice() : [];
  openModal(
    '<form id="frm" novalidate>' +
    '<h3>' + esc(opts.titulo) + '</h3>' +
    opts.campos +
    (opts.sinAdjuntos ? '' :
      fldF('Adjuntos (PDF, JPG, PNG…)',
        '<input type="file" id="fAdj" multiple accept="application/pdf,image/*">' +
        '<div id="adjList" class="adj-list"></div>')) +
    '<div class="modal-actions">' +
    '<button class="btn" type="button" data-close>Cancelar</button>' +
    '<button class="btn btn-primary" type="submit">' + esc(opts.guardarTexto || 'Guardar') + '</button>' +
    '</div></form>'
  );
  document.getElementById('frm').addEventListener('submit', (e) => { e.preventDefault(); opts.guardar(); });
  if (!opts.sinAdjuntos) {
    document.getElementById('fAdj').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      for (const f of files) {
        const data = await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(r.result);
          r.onerror = () => rej(r.error);
          r.readAsDataURL(f);
        });
        state.adjTemp.push({ id: uid(), nombre: f.name, tipo: f.type, tamano: f.size, data });
      }
      e.target.value = '';
      renderAdjList();
    });
    document.getElementById('adjList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-adj-del]');
      if (!btn) return;
      state.adjTemp.splice(Number(btn.getAttribute('data-adj-del')), 1);
      renderAdjList();
    });
    renderAdjList();
  }
}

function renderAdjList() {
  const box = document.getElementById('adjList');
  if (!box) return;
  box.innerHTML = state.adjTemp.map((a, i) =>
    '<div class="adj-item"><span class="adj-name">📎 ' + esc(a.nombre) + '</span>' +
    '<span><button class="btn btn-sm" type="button" data-adj-ver="' + i + '">Ver</button> ' +
    '<button class="btn btn-sm btn-danger" type="button" data-adj-del="' + i + '">Quitar</button></span></div>'
  ).join('');
  box.querySelectorAll('[data-adj-ver]').forEach((b) => {
    b.addEventListener('click', () => verAdjunto(state.adjTemp[Number(b.getAttribute('data-adj-ver'))]));
  });
}

function leerAdjuntosActuales() {
  return state.adjTemp.slice();
}

async function cargarConfig() {
  const c = await db.get('config', 'config');
  if (c) config = c;
}

async function guardarConfig() {
  await db.put('config', config);
}

function actualizarBanner() {
  document.getElementById('sampleBanner').classList.toggle('hidden', !config.ejemplo);
}

function descargar(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function filtroSelect(id, pares, actual, conTodos, todosTxt) {
  let opts = '';
  if (conTodos) opts += '<option value="todos"' + (String(actual) === '' ? ' selected' : '') + '>' + esc(todosTxt || 'Todos') + '</option>';
  opts += pares.map((p) => '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(actual) ? ' selected' : '') + '>' + esc(p[1]) + '</option>').join('');
  return '<select id="' + id + '">' + opts + '</select>';
}

function kpi(lbl, val0, cls) {
  return '<div class="kpi"><div class="kpi-lbl">' + esc(lbl) + '</div><div class="kpi-val ' + (cls || '') + '">' + esc(val0) + '</div></div>';
}

function filaLista(id, titulo, sub, chips, adj) {
  return '<tr class="rowlink" data-ver="' + esc(id) + '"><td>' +
    '<strong>' + esc(titulo) + '</strong><br><span style="color:var(--muted);font-size:.8rem">' + esc(sub) + '</span></td>' +
    '<td>' + chips + '</td><td style="white-space:nowrap">' + (adj ? '📎 ' + esc(adj) : '—') + '</td></tr>';
}

function anadirAccionesRegistro(store, id) {
  const acciones = document.createElement('div');
  acciones.className = 'modal-actions';
  acciones.innerHTML = '<button class="btn btn-danger" id="btnEliminar" type="button">Eliminar registro</button>';
  const frm = document.getElementById('frm');
  const h3 = frm.querySelector('h3');
  h3.after(acciones);
  document.getElementById('btnEliminar').addEventListener('click', () => {
    confirmar('Eliminar registro', 'Esta acción no se puede deshacer.', async () => {
      await db.delete(store, id);
      closeModal();
      render();
    }, 'Eliminar');
  });
}
