// restore-drill.mjs
// -----------------------------------------------------------------------------
// PRUEBA DE RESTAURACIÓN (simulacro): toma la copia de seguridad (la BD falsa
// de staging), la "restaure" en una base nueva y comprueba su integridad.
// Se programa en el pipeline y, en producción, se lanza a solas cada semana.
//
// Uso:  node tests/restore-drill.mjs
// -----------------------------------------------------------------------------
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mockPath = join(root, 'staging', 'mock-database.json');
const restoredPath = join(root, 'staging', 'restored-database.json');

if (!existsSync(mockPath)) {
  console.error('Falta la copia de seguridad. Ejecuta primero: node tests/generate-mock-db.mjs');
  process.exit(1);
}

// --- 1. "Copia de seguridad" volcada tal cual ---
const snapshot = readFileSync(mockPath, 'utf8');

// --- 2. Restauración: recargar desde cero y reconstruir los índices ---
const db = JSON.parse(snapshot);
const errors = [];

// Integridad mínima del esquema
if (!Array.isArray(db.students)) errors.push('students no es un array');
if (!Array.isArray(db.incidents)) errors.push('incidents no es un array');

// Reconstruir el índice por id (como hace mergeBackup) y detectar duplicados no resueltos
const byId = new Map();
db.incidents.forEach(i => {
  if (!i.id) { errors.push('incidente sin id'); return; }
  const key = String(i.id);
  if (byId.has(key)) {
    // Comportamiento esperado de la app: fusionar (la copia más reciente manda)
    const local = byId.get(key);
    byId.set(key, (i.updatedAt || 0) >= (local.updatedAt || 0) ? i : local);
  } else byId.set(key, i);
});
const dedupLost = db.incidents.length - byId.size;

// Todos los incidentes deben referirse a alumnos existentes
const knownStudents = new Set(db.students);
const orphans = db.incidents.filter(i => !knownStudents.has(i.student)).length;

// Valores numéricos saneados: los negativos se neutralizan en el render
const negativeValues = db.incidents.filter(i => typeof i.worked === 'number' && i.worked < 0).length;

// --- 3. Verdict ---
console.log('🔁 Simulacro de restauración');
console.log(`   registros: ${db.incidents.length} · únicos tras fusionar: ${byId.size} (duplicados fundidos: ${dedupLost})`);
console.log(`   incidentes huérfanos (alumno desconocido): ${orphans}`);
console.log(`   valores negativos retenidos por el render: ${negativeValues}`);

const hardFail = errors.length + orphans > 0; // huérfanos o esquema roto = copia inutilizable
if (hardFail) {
  errors.forEach(e => console.error('  ✘ ' + e));
  console.error('\n❌ RESTAURACIÓN FALLIDA → la copia NO es confiable. Alerta al equipo.');
  process.exit(1);
}

mkdirSync(dirname(restoredPath), { recursive: true });
writeFileSync(restoredPath, JSON.stringify({ ...db, _restoredAt: new Date().toISOString() }, null, 2));
console.log(`\n✅ Copia restaurada y verificada -> ${join('staging', 'restored-database.json')}`);
console.log('   El simulacro se programa semanalmente; un fallo lanza una alerta automática.');
