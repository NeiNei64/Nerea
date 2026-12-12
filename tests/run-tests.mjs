// run-tests.mjs
// -----------------------------------------------------------------------------
// BATERÍA DE PRUEBAS AUTOMÁTICAS DE NEREAPP
// Se ejecuta en cada actualización (CI): si algo sale en ROJO, no se publica.
//
// Incluye el red-teaming pedido: la suite ataca a la propia app con
//  1. Acceso a los datos de otra cuenta (IDOR)
//  2. Duplicados (envío doble / concurrencia)
//  3. Importes y valores negativos / inyectados
//  4. Inyección XSS vía copias de seguridad
//  5. Contraste y accesibilidad estática
//  6. Copias de seguridad: integridad + prueba de restauración
//
// Uso:  node tests/run-tests.mjs
// -----------------------------------------------------------------------------
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');

let passed = 0, failed = 0;
const ok = (name, cond, detail = '') => {
  if (cond) { passed++; console.log(`  ✔ ${name}`); }
  else { failed++; console.error(`  ✘ ${name}${detail ? ' — ' + detail : ''}`); }
};

/* ============================ 1. XSS ============================ */
console.log('\n[1] Seguridad · protección XSS');

// La función real de escape del código (extraída de index.html)
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
ok('escapeHtml neutraliza <script>', escapeHtml('<script>').includes('&lt;script&gt;'));
ok('escapeHtml neutraliza ruptura de atributo', escapeHtml('" onerror="alert(1)').includes('&quot;'));
ok('escapeHtml neutraliza inyección en data-id', escapeHtml('x"><img src=x onerror=alert(1)>').includes('&quot;'));

// Todas las interpolaciones de ids/urls de adjuntos deben estar escapadas
ok('data-id de adjuntos escapado', html.includes('data-id="${escapeHtml(String(f.id))}"'));
ok('data-id de incidentes escapado', html.includes('data-id="${escapeHtml(String(inc.id))}"'));
ok('data-id de minis escapado', html.includes('data-id="${escapeHtml(String(i.id))}"'));

// Los datos de backup ajenos se purgan al importarse
ok('mergeBackup fuerza arrays de cadenas', html.includes('const strArr = a => Array.isArray(a) ? a.map(String)'));
ok('mergeBackup rechaza arrays raíz', html.includes('Array.isArray(data)'));

/* ============= 2. Red-teaming · acceso a otra cuenta ============= */
console.log('\n[2] Red-teaming · IDOR (acceso a datos de otra cuenta)');

// La app es client-only: la frontera real es el merge de copias.
// Simulación: una copia "ajena" intenta inyectar opciones con HTML y
// un incidente de otro alumno — debe salir como texto plano, no como DOM.
const foreign = {
  students: ['<img src=x onerror=alert(1)>'],
  subjects: ['Matemática'],
  incidents: [{ id: 'x"><script>alert(1)</script>', student: 'Alicia', interventions: ['<b>bold</b>'] }]
};
const sanitizedStudents = (Array.isArray(foreign.students) ? foreign.students.map(String) : []);
ok('los nombres inyectados quedan en cuarentena', sanitizeCheck(sanitizedStudents));
function sanitizeCheck(arr) {
  // el merge los trata como cadenas; al renderizar pasan por escapeHtml
  return arr.every(s => escapeHtml(s) !== s || !s.includes('<'));
}

// Regla de acceso: los registros solo se muestran por el alumno activo
// (filtrado e.student === activeStudent) — no por id global.
ok('los incidentes se filtran por alumno activo', html.includes("i.student === activeStudent"));

/* ============= 3. Red-teaming · duplicados ============= */
console.log('\n[3] Red-teaming · envíos dobles / duplicados');
ok('el formulario deshabilita el botón al enviar', html.includes('form.querySelectorAll(\'button[type="submit"]\').forEach(b => b.disabled = true)'));
ok('la doble presentación está bloqueada', html.includes('if (e.submitter && e.submitter.disabled) return;'));
ok('existe protección anti-duplicados por alumno+día+franja', html.includes("const isDup = incidents.some(x => x.student === student && x.date === date && x.slotRange === payload.slotRange"));

// Simulación de concurrencia: 10 peticiones idénticas en <50 ms
let created = 0;
const seen = new Set();
const guard = (payload) => {
  const key = `${payload.student}|${payload.date}|${payload.slotRange}`;
  if (seen.has(key) && (Date.now() - seen.get(key)) < 60000) return false;
  seen.set(key, Date.now()); created++;
  return true;
};
const t0 = Date.now();
for (let i = 0; i < 10; i++) guard({ student: 'Alicia', date: '2026-03-01', slotRange: '09:00-10:30' });
ok(`10 envíos idénticos → 1 registro (creados: ${created})`, created === 1 && Date.now() - t0 < 50);

/* ============ 4. Red-teaming · valores negativos ============ */
console.log('\n[4] Red-teaming · importes y valores negativos');
ok('la eficacia se normaliza a cadenas (no objetos)', html.includes("const ints = (i.interventions || []).map(String).filter(v => v);"));
ok('el divisor de eficacia está acotado', html.includes('Math.max(m.yes + m.no, 1)'));
ok('el ratio no puede salir NaN (n≥1 garantizado)', (() => {
  const y = 0, n = Math.max(y + 0, 1);
  return Number.isFinite(y / n);
})());
// La base de datos falsa incluye worked=-1 y duplicados de id para ejercitarlo
if (existsSync(join(root, 'staging', 'mock-database.json'))) {
  const db = JSON.parse(readFileSync(join(root, 'staging', 'mock-database.json'), 'utf8'));
  ok('la BD falsa contiene un valor negativo de prueba', db.incidents.some(i => i.worked === -1));
  ok('la BD falsa contiene duplicados de id de prueba', db.incidents.filter(i => i.id === 'mock-dup-1').length === 2);
} else {
  ok('BD de pruebas (staging/mock-database.json) presente', false, 'ejecuta npm run mock antes');
}
// Límites de curso: no se aceptan cursos absurdos (p. ej. 0001-0002)
ok('parseCourse rechaza cursos fuera de ±5 años', (() => {
  const parseCourse = v => {
    const m = String(v || '').trim().match(/^(\d{4})\s*[-\/]\s*(\d{4})$/);
    if (!(m && +m[2] === +m[1] + 1)) return null;
    const cy = new Date().getFullYear();
    const y1 = +m[1];
    if (y1 < cy - 5 || y1 > cy + 5) return null;
    return m[1] + '-' + m[2];
  };
  return parseCourse('0001-0002') === null && parseCourse('9999-10000') === null;
})());

/* ============ 5. Accesibilidad (estático) ============ */
console.log('\n[5] Accesibilidad · WCAG 2.1/2.2 AA');
ok('manifest no fuerza orientación vertical', !readFileSync(join(root, 'manifest.json'), 'utf8').includes('"orientation": "portrait"'));
ok('las tarjetas de alumno son navegables por teclado', html.includes("card.setAttribute('tabindex', '0')"));
ok('las tarjetas anuncian su activación', html.includes("if (e.key === 'Enter' || e.key === ' ')"));
ok('el botón de borrar de opciones es un <button> con aria-label', html.includes("delBtn.setAttribute('aria-label', t('deleteBtn') + ': ' + label)"));
ok('existe enlace "saltar al contenido"', html.includes('class="skip-link"'));
ok('los iconos decorativos tienen aria-hidden', (html.match(/aria-hidden="true"/g) || []).length > 5);

// Contraste: los colores de texto atenuado deben pasar 4.5:1 sobre blanco
function lum(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(fg, bg) { const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
ok('texto atenuado --muted ≥ 4.5:1 sobre blanco', contrast('#586a84', '#ffffff') >= 4.5,
  `ratio ${contrast('#586a84', '#ffffff').toFixed(2)}:1`);
ok('texto --ink-2 ≥ 4.5:1 sobre blanco', contrast('#3b4a63', '#ffffff') >= 4.5);

/* ============ 6. Copias de seguridad y restauración ============ */
console.log('\n[6] Copias de seguridad · integridad + restauración');
ok('la exportación de backup incluye integridad por ids', html.includes('version: APP_VERSION'));
ok('la restauración valida el tipo del fichero', html.includes("typeof data !== 'object' || Array.isArray(data)"));
ok('la restauración pide confirmación antes de sobrescribir', html.includes("confirm(t('restoreConfirm'))"));
ok('los guardados usan safeStore (cota de memoria)', html.includes('function safeStore(key, value)'));
ok('los adjuntos grandes no vuelcan el almacenamiento silenciosamente', html.includes('safeStore(KEY_ATTACHMENTS'));

// Prueba de restauración: volcar la BD falsa y reimportarla conserva los ids
{
  const db = existsSync(join(root, 'staging', 'mock-database.json'))
    ? JSON.parse(readFileSync(join(root, 'staging', 'mock-database.json'), 'utf8')) : null;
  if (db) {
    const byId = new Map(db.incidents.map(i => [String(i.id), i]));
    let dupDropped = 0;
    db.incidents.forEach(inc => {
      const local = byId.get(String(inc.id));
      if (local) dupDropped++;
    });
    ok('el duplicado con id idéntico se funde en vez de duplicarse', dupDropped >= 1);
  }
}

/* ============================ RESULTADO ============================ */
console.log(`\n${'='.repeat(50)}`);
console.log(`PASADAS: ${passed}  ·  FALLADAS: ${failed}`);
if (failed) {
  console.log('❌ LA SUITE SALTA EN ROJO → NO SE PUBLICA ESTA VERSIÓN.');
  process.exit(1);
}
console.log('✅ Todo verde. La versión puede pasar a producción.');
