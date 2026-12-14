// ============================================================
// NEREAPP - SCRIPT DE BACKUP Y RESTAURACIÓN
// ============================================================
// Uso:
//   1. Ejecutar: node backup.js
//   2. Se crea un archivo nereapp_backup_YYYY-MM-DD.json
//   3. Para restaurar: node backup.js --restore backup.json
// ============================================================

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

// Leer configuración
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const SERVICE_ROLE_KEY = process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Falta configuración: VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY || SUPABASE_KEY);

// --------------------------------------------------------
// BACKUP: Exportar todos los datos de un usuario
// --------------------------------------------------------
async function backup(userId) {
  const tables = [
    'students', 'subjects', 'incidents', 'custom_options',
    'slots', 'attachments', 'student_classes', 'ess_data'
  ];
  
  const backup = {
    userId,
    exportedAt: new Date().toISOString(),
    data: {}
  };
  
  for (const table of tables) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', userId);
    
    if (error) {
      console.error(`Error exportando ${table}:`, error.message);
    } else {
      backup.data[table] = data || [];
      console.log(`  ${table}: ${data?.length || 0} registros`);
    }
  }
  
  // Guardar en archivo con nombre legible
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
  const filename = `nereapp_${dateStr}.json`;
  fs.writeFileSync(path.join(process.cwd(), filename), JSON.stringify(backup, null, 2));
  console.log(`\n✅ Backup guardado en: ${filename}`);
  return filename;
}

// --------------------------------------------------------
// RESTORE: Importar datos desde un archivo de backup
// --------------------------------------------------------
async function restore(filename, userId) {
  const raw = fs.readFileSync(path.join(process.cwd(), filename), 'utf-8');
  const backup = JSON.parse(raw);
  
  if (backup.userId !== userId) {
    console.warn(`⚠️  El backup es del usuario ${backup.userId}, no de ${userId}. Continuando...`);
  }
  
  const tables = [
    'students', 'subjects', 'incidents', 'custom_options',
    'slots', 'attachments', 'student_classes', 'ess_data'
  ];
  
  for (const table of tables) {
    const rows = backup.data[table];
    if (!rows || rows.length === 0) continue;
    
    // Borrar datos existentes del usuario
    await supabase.from(table).delete().eq('user_id', userId);
    
    // Insertar datos del backup
    for (const row of rows) {
      const { error } = await supabase.from(table).insert({
        ...row,
        user_id: userId
      });
      if (error) {
        console.error(`Error insertando en ${table}:`, error.message);
      }
    }
    
    console.log(`  ${table}: ${rows.length} registros restaurados`);
  }
  
  console.log('\n✅ Restauración completada.');
}

// --------------------------------------------------------
// PRUEBA DE RESTAURACIÓN (validar integridad)
// --------------------------------------------------------
async function testRestore(filename) {
  const raw = fs.readFileSync(path.join(process.cwd(), filename), 'utf-8');
  const backup = JSON.parse(raw);
  
  const errors = [];
  
  // Validar estructura
  if (!backup.userId) errors.push('Falta userId');
  if (!backup.exportedAt) errors.push('Falta exportedAt');
  if (!backup.data) errors.push('Falta data');
  
  // Validar tablas críticas
  if (!Array.isArray(backup.data?.students)) errors.push('students no es array');
  if (!Array.isArray(backup.data?.incidents)) errors.push('incidents no es array');
  
  // Validar incidentes
  for (const inc of backup.data?.incidents || []) {
    if (!inc.date) errors.push(`Incidente sin fecha: ${JSON.stringify(inc)}`);
    if (!inc.student_name) errors.push(`Incidente sin alumno: ${JSON.stringify(inc)}`);
    if (inc.date > new Date().toISOString().slice(0,10)) {
      errors.push(`Incidente con fecha futura: ${inc.date}`);
    }
  }
  
  if (errors.length > 0) {
    console.error('❌ Prueba de restauración FALLIDA:');
    errors.forEach(e => console.error('  -', e));
    process.exit(1);
  } else {
    console.log('✅ Prueba de restauración PASADA. El backup es válido.');
    console.log(`   Fecha de exportación: ${backup.exportedAt}`);
    console.log(`   Total de registros: ${Object.values(backup.data).reduce((sum, rows) => sum + (rows?.length || 0), 0)}`);
    process.exit(0);
  }
}

// --------------------------------------------------------
// EJECUTAR
// --------------------------------------------------------
const args = process.argv.slice(2);

if (args.includes('--restore')) {
  const filename = args[args.indexOf('--restore') + 1];
  const userId = args[args.indexOf('--user') + 1];
  if (!filename || !userId) {
    console.error('Uso: node backup.js --restore archivo.json --user ID_USUARIO');
    process.exit(1);
  }
  restore(filename, userId);
} else if (args.includes('--test')) {
  const filename = args[args.indexOf('--test') + 1];
  if (!filename) {
    console.error('Uso: node backup.js --test archivo.json');
    process.exit(1);
  }
  testRestore(filename);
} else {
  const userId = args[0];
  if (!userId) {
    console.error('Uso: node backup.js ID_USUARIO');
    process.exit(1);
  }
  backup(userId);
}
