'use strict';

const DB_NAME = 'coparentalidad';
const DB_VERSION = 1;
const STORES = ['config', 'dias', 'gastos', 'escolar', 'incidencias', 'redes', 'mensajes'];

let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      for (const s of STORES) {
        if (!db.objectStoreNames.contains(s)) {
          db.createObjectStore(s, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}

function _tx(store, mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const os = tx.objectStore(store);
    let result;
    try {
      result = fn(os);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transacción abortada'));
  }));
}

const db = {
  getAll: (store) => _tx(store, 'readonly', (os) => os.getAll()),
  get: (store, id) => _tx(store, 'readonly', (os) => os.get(id)),
  put: (store, obj) => _tx(store, 'readwrite', (os) => os.put(obj)),
  delete: (store, id) => _tx(store, 'readwrite', (os) => os.delete(id)),
  clear: (store) => _tx(store, 'readwrite', (os) => os.clear()),
  clearAll: () => openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    for (const s of STORES) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  })),
  bulkPut: (store, objs) => openDB().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readwrite');
    const os = tx.objectStore(store);
    for (const o of objs) os.put(o);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  })),
};
