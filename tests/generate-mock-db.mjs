// generate-mock-db.mjs
// -----------------------------------------------------------------------------
// SITIO DE PRUEBAS CON BASE DE DATOS FALSA (staging)
// Genera datos 100 % ficticios, deterministas (semilla fija) y sin ninguna
// información personal real (cumple RGPD: nada de producción ni de menores
// sale a entornos de pruebas).
//
// Uso:  node tests/generate-mock-db.mjs
//       -> escribe staging/mock-database.json
// La aplicación (o cualquier script de prueba) puede importarla tal cual.
// -----------------------------------------------------------------------------
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- Generador pseudoaleatorio determinista (mulberry32) ---
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261212);
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

// --- Datos ficticios (NOMBRES FICTICIOS: no proceden de ningún registro real) ---
const STUDENT_NAMES = [
  'Amaia (ficticio)', 'Bittor (ficticio)', 'Cristina (ficticio)', 'Deia (ficticio)',
  'Eneko (ficticio)', 'Frida (ficticio)', 'Gari (ficticio)', 'Haizea (ficticio)'
];
const SUBJECTS = ['Matemática', 'Idiomas', 'Ciencias', 'Ed. Física'];
const SLOTS = [
  { start: '09:00', end: '10:30', block: 'class' },
  { start: '11:00', end: '12:30', block: 'class' },
  { start: '10:30', end: '11:00', block: 'break' },
  { start: '14:30', end: '15:00', block: 'peri' }
];
const TRIGGERS = ['Estímulo nuevo', 'Miedo al error', 'Cambio de actividad'];
const BEHAVIORS = ['Llanto', 'Rechazo', 'Retraimiento'];
const INTERVENTIONS = ['Apoyo visual', 'Toma de tiempo', 'Punto de calma'];

// Curso escolar "actual" ficticio
const today = new Date();
const startYear = today.getMonth() >= 8 ? today.getFullYear() : today.getFullYear() - 1;
const currentCourse = `${startYear}-${startYear + 1}`;

// --- Construcción de la base de datos falsa ---
const students = STUDENT_NAMES.map(n => ({ key: n, num: 0 }));
const incidents = [];
const studentInfo = {};
const studentClasses = {};

students.forEach((s, i) => {
  s.num = i + 1;
  studentInfo[s.key] = { name: s.key, surname: '', num: i + 1, updatedAt: Date.now() - int(1, 999) };
  studentClasses[s.key] = { [currentCourse]: `2.º ESO ${String.fromCharCode(65 + i)}` };
  const nInc = int(2, 5);
  for (let j = 0; j < nInc; j++) {
    const slot = pick(SLOTS);
    const day = int(1, 28).toString().padStart(2, '0');
    const month = (int(9, 12) % 4 + 9).toString().padStart(2, '0'); // meses 9-12 o curso
    incidents.push({
      id: `mock-${i + 1}-${j + 1}`,
      date: `${startYear}-${month === '1' ? '01' : month}-${day}T00:00:00.000Z`,
      student: s.key,
      subject: pick(SUBJECTS),
      slotRange: `${slot.start}-${slot.end}`,
      block: slot.block,
      triggers: [pick(TRIGGERS)],
      behaviors: [pick(BEHAVIORS)],
      interventions: [pick(INTERVENTIONS)],
      notes: `Registro de prueba nº ${j + 1} (datos ficticios)`,
      otherText: {},
      worked: rnd() > 0.3 ? true : false,
      pending: false,
      updatedAt: Date.now() - int(1, 500000)
    });
  }
});

// Casos límite para las pruebas de ataque (importes/valores negativos y duplicados)
incidents.push(
  { ...incidents[0], id: 'mock-neg-1', worked: -1, notes: 'valor numérico negativo inyectado' },
  { ...incidents[0], id: 'mock-dup-1' }, // duplicado exacto de id
  { ...incidents[0], id: 'mock-dup-1', notes: 'doble registro con mismo id' }
);

const db = {
  _meta: {
    generatedAt: new Date().toISOString(),
    seed: 20261212,
    fictitious: true,
    note: 'BASE DE DATOS FALSA PARA PRUEBAS. No contiene datos reales de menores.'
  },
  students: students.map(s => s.key),
  subjects: SUBJECTS,
  incidents,
  studentInfo,
  studentOptions: {},
  customOptions: null,
  slots: SLOTS,
  catalog: null,
  studentClasses,
  currentCourse,
  essData: {},
  attachments: {},
  title: 'Centro de Pruebas (ficticio)',
  lang: 'eu'
};

// --- Escritura ---
const out = join(root, 'staging', 'mock-database.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(db, null, 2), 'utf8');

console.log(`✔ Base de datos falsa generada en ${out}`);
console.log(`  ${students.length} alumnos ficticios · ${incidents.length} registros · curso ${currentCourse}`);
console.log('  Incluye casos límite: importe negativo (worked=-1) y 2 duplicados con id idéntico.');
