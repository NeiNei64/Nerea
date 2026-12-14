// Entorno de pruebas para NereApp
// Este script valida la lógica de seguridad antes de integrarla en el archivo principal

const TEST_KEYS = {
  KEY_STUDENTS: 'aesh_students',
  KEY_INCIDENTS: 'aesh_incidents',
  KEY_AUTO_BACKUP: 'aesh_auto_backup'
};

// 1. Simulación de la función safeSave
function safeSave(key, data, mockLocalStorage = null) {
  const ls = mockLocalStorage || {};
  try {
    // Validación básica antes de guardar
    if (key === TEST_KEYS.KEY_STUDENTS && !Array.isArray(data)) {
      throw new Error("Datos de estudiantes inválidos");
    }
    if (key === TEST_KEYS.KEY_INCIDENTS && Array.isArray(data)) {
      for (const inc of data) {
        if (!inc.date || !inc.student || !inc.subject) {
          console.warn(`safeSave: incidente sin datos críticos`, inc);
        }
      }
    }
    ls.setItem = ls.setItem || ((k, v) => { ls[k] = v; });
    ls.getItem = ls.getItem || ((k) => ls[k] || null);
    ls.setItem(key, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error("Error al guardar de forma segura:", e);
    return false;
  }
}

// 2. Simulación de la función autoBackup
function autoBackup(data, mockLocalStorage = null) {
  const ls = mockLocalStorage || {};
  try {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      students: data.students || [],
      incidents: data.incidents || []
    };
    ls.setItem = ls.setItem || ((k, v) => { ls[k] = v; });
    ls.setItem(TEST_KEYS.KEY_AUTO_BACKUP, JSON.stringify(snapshot));
    console.log('Copia de seguridad automática guardada:', snapshot.exportedAt);
    return true;
  } catch (e) {
    console.warn('No se pudo guardar la copia de seguridad automática:', e);
    return false;
  }
}

// 3. Simulación de restauración
function restoreAutoBackup(mockLocalStorage = null) {
  const ls = mockLocalStorage || {};
  ls.getItem = ls.getItem || ((k) => ls[k] || null);
  const raw = ls.getItem(TEST_KEYS.KEY_AUTO_BACKUP);
  if (!raw) {
    console.log('No hay copia de seguridad automática disponible.');
    return false;
  }
  try {
    const snapshot = JSON.parse(raw);
    if (!Array.isArray(snapshot.students) || !Array.isArray(snapshot.incidents)) {
      throw new Error('Snapshot corrupto');
    }
    console.log('Restauración simulada exitosa:', snapshot.exportedAt);
    return true;
  } catch (e) {
    console.error('Error al restaurar:', e.message);
    return false;
  }
}

// 4. Validación de integridad de datos
function validateData(data) {
  const errors = [];
  if (data.students && Array.isArray(data.students)) {
    for (const s of data.students) {
      if (typeof s !== 'string') errors.push(`Estudiante inválido: ${s}`);
    }
  }
  if (data.incidents && Array.isArray(data.incidents)) {
    for (const inc of data.incidents) {
      if (!inc.date) errors.push(`Incidente sin fecha: ${JSON.stringify(inc)}`);
      if (!inc.student) errors.push(`Incidente sin estudiante: ${JSON.stringify(inc)}`);
      if (inc.notes && typeof inc.notes !== 'string') errors.push(`Notes no es texto: ${JSON.stringify(inc)}`);
    }
  }
  return errors;
}

// 5. Sanitización de texto para prevenir XSS
function sanitizeText(txt) {
  if (typeof txt !== 'string') return '';
  return txt.replace(/<[^>]*>/g, '').trim();
}

// Ejecución de pruebas
function runTests() {
  console.log('=== Iniciando pruebas de seguridad para NereApp ===');
  
  // Test 1: Validación de estudiantes
  console.log('\nTest 1: Validación de estudiantes');
  const mockLS1 = {};
  const result1 = safeSave(TEST_KEYS.KEY_STUDENTS, ['Amaia', 'Bakartxo'], mockLS1);
  console.log('Resultados:', result1 ? 'PASADO' : 'FALLADO');
  
  // Test 2: Validación de incidentes
  console.log('\nTest 2: Validación de incidentes');
  const mockLS2 = {};
  const validIncidents = [
    { date: '2024-01-15', student: 'amaia', subject: 'matemáticas', notes: 'Todo correcto' },
    { date: '2024-01-16', student: 'bakartxo', subject: 'lengua', notes: 'Bien' }
  ];
  const result2 = safeSave(TEST_KEYS.KEY_INCIDENTS, validIncidents, mockLS2);
  console.log('Resultados:', result2 ? 'PASADO' : 'FALLADO');
  
  // Test 3: Copia de seguridad automática
  console.log('\nTest 3: Copia de seguridad automática');
  const mockLS3 = {};
  const result3 = autoBackup({ students: ['Amaia'], incidents: validIncidents }, mockLS3);
  console.log('Resultados:', result3 ? 'PASADO' : 'FALLADO');
  
  // Test 4: Restauración de copia de seguridad
  console.log('\nTest 4: Restauración de copia de seguridad');
  const result4 = restoreAutoBackup(mockLS3);
  console.log('Resultados:', result4 ? 'PASADO' : 'FALLADO');
  
  // Test 5: Validación de integridad
  console.log('\nTest 5: Validación de integridad');
  const dataToValidate = { students: ['Amaia', 'Bakartxo'], incidents: validIncidents };
  const errors = validateData(dataToValidate);
  console.log('Resultados:', errors.length === 0 ? 'PASADO' : 'FALLADO');
  if (errors.length > 0) {
    console.log('Errores encontrados:', errors);
  }
  
  // Test 6: Sanitización XSS
  console.log('\nTest 6: Sanitización XSS');
  const maliciousInput = '<script>alert("xss")</script>';
  const sanitized = sanitizeText(maliciousInput);
  console.log('Resultado:', sanitized === '' ? 'PASADO' : 'FALLADO');
  console.log('Texto original:', maliciousInput);
  console.log('Texto sanitizado:', JSON.stringify(sanitized));
  
  console.log('\n=== Pruebas completadas ===');
}

runTests();
