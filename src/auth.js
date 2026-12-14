// ============================================================
// NEREAPP - CAPA DE AUTENTICACIÓN
// ============================================================
// Usa Supabase Auth para login/registro/logout
// Cada usuario solo ve sus propios datos (protegido por RLS)
// ============================================================

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

let supabase = null;
let currentUser = null;

// Inicializar cliente Supabase
function init() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.warn('[Auth] Supabase no configurado. Modo local.');
    return false;
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
    }
  });

  // Escuchar cambios de sesión
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
      currentUser = session.user;
      console.log('[Auth] Usuario autenticado:', currentUser.email);
    } else if (event === 'SIGNED_OUT') {
      currentUser = null;
      console.log('[Auth] Usuario desautenticado');
    }
  });

  return true;
}

// Obtener usuario actual
function getUser() {
  return currentUser;
}

// Verificar si hay sesión activa
async function getSession() {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    currentUser = session.user;
  }
  return session;
}

// Registrar nuevo usuario
async function signUp(email, password, fullName) {
  if (!supabase) throw new Error('Supabase no configurado');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName }
    }
  });
  if (error) throw new Error(error.message);
  return data;
}

// Iniciar sesión
async function signIn(email, password) {
  if (!supabase) throw new Error('Supabase no configurado');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  currentUser = data.user;
  return data;
}

// Cerrar sesión
async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
  currentUser = null;
}

// Obtener el ID del usuario actual
function getUserId() {
  return currentUser?.id || null;
}

// Verificar si el usuario está autenticado
function isAuthenticated() {
  return currentUser !== null;
}

export { init, getUser, getSession, signUp, signIn, signOut, getUserId, isAuthenticated, supabase };
