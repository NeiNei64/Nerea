// Script de pruebas para NereApp
// Ejecutar en el navegador (consola del desarrollador) o con Node.js

const TEST_KEYS = {
  KEY_STUDENTS: 'aesh_students',
  KEY_INCIDENTS: 'aesh_incidents',
  KEY_AUTO_BACKUP: 'aesh_auto_backup'
};

// Mock de localStorage para pruebas
function createMockLocalStorage() {
  const storage = {};
  return {
    setItem: (k, v) => { storage[k] = v; },
    getItem: (k) => storage[k] || null,
    removeItem: (k) => { delete storage[k]; },
    clear: () => { Object.keys(storage).forEach(k => delete storage[k]); },
    _get: () => storage
  };
}

// 1. Simulación de la función safeSave
function safeSave(key, data, mockLS = null) {
  const ls = mockLS || createMockLocalStorage();
  try {
    if (key === TEST_KEYS.KEY_STUDENTS && !Array.isArray(data)) {
      throw new Error("Datos de estudiantes inválidos");
    }
    if (key === TEST_KEYS.KEY_INCIDENTS && Array.isArray(data)) {
      for (const inc of data) {
        if (!inc.date || !inc.student || !inc.subject) {
          console.warn(`safeSave: incidente sin datos críticos`, inc);
        }
        if (inc.notes) inc.notes = sanitizeText(inc.notes);
        if (inc.otherText) {
          for (const k of Object.keys(inc.otherText)) {
            inc.otherText[k] = sanitizeText(inc.otherText[k]);
          }
        }
      }
    }
    ls.setItem(key, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error("Error al guardar de forma segura:", e);
    return false;
  }
}

// 2. Simulación de la función autoBackup
function autoBackup(data, mockLS = null) {
  const ls = mockLS || createMockLocalStorage();
  try {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      students: data.students || [],
      incidents: data.incidents || []
    };
    ls.setItem(TEST_KEYS.KEY_AUTO_BACKUP, JSON.stringify(snapshot));
    console.log('Copia de seguridad automática guardada:', snapshot.exportedAt);
    return true;
  } catch (e) {
    console.warn('No se pudo guardar la copia de seguridad automática:', e);
    return false;
  }
}

// 3. Simulación de restauración
function restoreAutoBackup(mockLS = null) {
  const ls = mockLS || createMockLocalStorage();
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

// 4. Sanitización de texto para prevenir XSS
function sanitizeText(txt) {
  if (typeof txt !== 'string') return '';
  return txt.replace(/<[^>]*>/g, '').trim();
}

// 5. Validación de integridad de datos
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
    }
  }
  return errors;
}

// Ejecución de pruebas
function runTests() {
  console.log('=== Iniciando pruebas de seguridad para NereApp ===');
  let passed = 0;
  let failed = 0;
  
  const test = (name, fn) => {
    try {
      fn();
      console.log(`✅ ${name}: PASADO`);
      passed++;
    } catch (e) {
      console.error(`❌ ${name}: FALLADO - ${e.message}`);
      failed++;
    }
  };
  
  // Test 1: Validación de estudiantes
  test('Test 1: Validación de estudiantes', () => {
    const ls = createMockLocalStorage();
    const result = safeSave(TEST_KEYS.KEY_STUDENTS, ['Amaia', 'Bakartxo'], ls);
    if (!result) throw new Error('No se guardó correctamente');
  });
  
  // Test 2: Validación de incidentes
  test('Test 2: Validación de incidentes', () => {
    const ls = createMockLocalStorage();
    const validIncidents = [
      { date: '2024-01-15', student: 'amaia', subject: 'matemáticas', notes: 'Todo correcto' },
      { date: '2024-01-16', student: 'bakartxo', subject: 'lengua', notes: 'Bien' }
    ];
    const result = safeSave(TEST_KEYS.KEY_INCIDENTS, validIncidents, ls);
    if (!result) throw new Error('No se guardó correctamente');
  });
  
  // Test 3: Copia de seguridad automática
  test('Test 3: Copia de seguridad automática', () => {
    const ls = createMockLocalStorage();
    const result = autoBackup({ students: ['Amaia'], incidents: [] }, ls);
    if (!result) throw new Error('No se guardó correctamente');
  });
  
  // Test 4: Restauración de copia de seguridad
  test('Test 4: Restauración de copia de seguridad', () => {
    const ls = createMockLocalStorage();
    autoBackup({ students: ['Amaia'], incidents: [] }, ls);
    const result = restoreAutoBackup(ls);
    if (!result) throw new Error('No se pudo restaurar');
  });
  
  // Test 5: Validación de integridad
  test('Test 5: Validación de integridad', () => {
    const data = { students: ['Amaia', 'Bakartxo'], incidents: [] };
    const errors = validateData(data);
    if (errors.length > 0) throw new Error('Errores encontrados: ' + errors.join(', '));
  });
  
  // Test 6: Sanitización XSS
  test('Test 6: Sanitización XSS', () => {
    const maliciousInput = '<script>alert("xss")</script>';
    const sanitized = sanitizeText(maliciousInput);
    if (sanitized !== '') throw new Error('XSS no fue sanitizado: ' + sanitized);
  });
  
  // Test 7: Inyección de datos maliciosos
  test('Test 7: Inyección de datos maliciosos', () => {
    const ls = createMockLocalStorage();
    const maliciousIncident = {
      date: '2024-01-15',
      student: 'amaia',
      subject: 'matemáticas',
      notes: '<script>document.cookie</script>'
    };
    const result = safeSave(TEST_KEYS.KEY_INCIDENTS, [maliciousIncident], ls);
    const saved = JSON.parse(ls.getItem(TEST_KEYS.KEY_INCIDENTS));
    if (saved[0].notes.includes('<script>')) throw new Error('XSS no fue sanitizado');
  });
  
  console.log(`\n=== Resumen: ${passed} pasaron, ${failed} fallaron ===`);
  return failed === 0;
}

runTests();
