// ============================================================
// NEREAPP - CACHÉ OFFLINE (IndexedDB)
// ============================================================
// Permite que la PWA funcione sin conexión
// Sincroniza con Supabase cuando hay red
// ============================================================

const DB_NAME = 'nereapp_offline';
const DB_VERSION = 1;
const STORES = ['students', 'incidents', 'subjects', 'student_classes', 'ess_data', 'backups'];

let db = null;

// Inicializar IndexedDB
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      STORES.forEach(store => {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id', autoIncrement: true });
        }
      });
    };
    
    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
    
    req.onerror = (e) => reject(e.target.error);
  });
}

// Guardar en caché offline
async function cacheData(store, data) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const storeRef = tx.objectStore(store);
    const req = storeRef.put(data);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Cargar desde caché offline
async function loadCache(store, filterFn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const storeRef = tx.objectStore(store);
    const req = storeRef.getAll();
    req.onsuccess = () => {
      let items = req.result || [];
      if (filterFn) items = items.filter(filterFn);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

// Limpiar caché (tras sincronizar)
async function clearCache(store) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const storeRef = tx.objectStore(store);
    const req = storeRef.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Verificar si hay conexión
function isOnline() {
  return navigator.onLine;
}

// Sincronizar: subir cambios locales a Supabase cuando hay red
async function syncToCloud() {
  if (!isOnline()) return false;
  
  const { supabase } = await import('./auth.js');
  const { getUserId } = await import('./auth.js');
  const userId = getUserId();
  if (!userId || !supabase) return false;
  
  // Subir incidentes nuevos
  const localIncidents = await loadCache('incidents');
  for (const inc of localIncidents) {
    await supabase.from('incidents').insert({
      user_id: userId,
      ...inc
    });
  }
  
  if (localIncidents.length > 0) {
    await clearCache('incidents');
  }
  
  console.log('[Sync] Sincronizado:', localIncidents.length, 'incidentes');
  return true;
}

// Cargar datos: de Supabase si hay red, de caché si no
async function loadWithFallback(store, cloudFn) {
  if (isOnline()) {
    try {
      return await cloudFn();
    } catch (e) {
      console.warn('[Offline] Falló la carga de Supabase, usando caché:', e.message);
    }
  }
  return loadCache(store);
}

export { openDB, cacheData, loadCache, clearCache, isOnline, syncToCloud, loadWithFallback };
