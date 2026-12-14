// ============================================================
// NEREAPP - CONFIGURACIÓN DE ENTORNO
// ============================================================
// IMPORTANTE: Las claves NO van en el código.
// Se leen de variables de entorno o de un archivo .env.local
//
// Para desarrollo local:
//   1. Copia .env.example → .env.local
//   2. Rellena tus valores
//   3. Añade .env.local al .gitignore
//
// Para producción (Cloudflare Pages):
//   1. Ve a: Cloudflare Dashboard → Pages → Tu proyecto → Settings → Environment variables
//   2. Añade: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
//   3. NO subas nunca la clave de service_role (es secreta del servidor)
// ============================================================

// Clave pública (anon) - SE PUEDE exponer en el frontend
// Solo permite operaciones protegidas por RLS
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Clave secreta (service_role) - NUNCA en el frontend
// Solo en el backend o en funciones de servidor
// const SUPABASE_SERVICE_ROLE_KEY = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

// Validar que la configuración existe
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn(
    '[NereApp] Supabase no configurado. Usa el modo local (localStorage) ' +
    'o define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
  );
}

export { SUPABASE_URL, SUPABASE_ANON_KEY };
