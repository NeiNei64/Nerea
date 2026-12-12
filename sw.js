const CACHE_NAME = 'nereapp-cache-v9';

const ASSETS_TO_CACHE = [
  './',
  './manifest.json',
  './icons/favicon-32x32.png',
  './icons/favicon-16x16.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png'
];

// Solo se cachean peticiones HTTP(S) del mismo origen
function isCacheableUrl(input) {
  try {
    const url = new URL(input, self.location.origin);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (e) {
    return false;
  }
}

// Limita el nº de entradas de caché (evita crecer sin fin con archivos adjuntos)
const MAX_CACHE_ENTRIES = 50;

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_CACHE_ENTRIES) {
    const oldest = keys.slice(0, keys.length - MAX_CACHE_ENTRIES);
    await Promise.all(oldest.map((k) => cache.delete(k)));
  }
}

// Quita la marca "redirected" para que se pueda servir desde el SW
async function cleanResponse(response) {
  if (!response.redirected) return response;
  const body = await response.blob();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // Uno a uno: si un archivo falla, no se rompe toda la instalación
      const results = await Promise.all(ASSETS_TO_CACHE.map(async (url) => {
        try {
          const res = await fetch(url, { redirect: 'follow' });
          if (res.ok) await cache.put(url, await cleanResponse(res));
          return { url, ok: res.ok };
        } catch (e) {
          // Ya no se ignoran en silencio: se registra el fallo para diagnóstico
          console.warn('[SW] No se pudo cachear', url, e && e.message ? e.message : e);
          return { url, ok: false };
        }
      }));
      const failed = results.filter((r) => !r.ok).map((r) => r.url);
      if (failed.length) console.warn('[SW] Instalación incompleta, faltan:', failed);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  // No interferimos con extensiones ni esquemas ajenos (chrome-extension:// etc.)
  if (!isCacheableUrl(req.url)) return;

  // Navegaciones: red primero, caché solo si no hay conexión
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(async () => {
        const cached = await caches.match('./');
        return cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      })
    );
    return;
  }

  // Resto: caché primero, luego red
  event.respondWith(
    caches.match(req).then(async (cached) => {
      if (cached) return cached;
      const res = await fetch(req).catch(() => null);
      if (!res) return;
      if (res.ok && res.type === 'basic') {
        const clean = await cleanResponse(res.clone());
        const cache = await caches.open(CACHE_NAME);
        await cache.put(req, clean);
        await trimCache(cache);
      }
      return res;
    })
  );
});
