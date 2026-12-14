// ============================================================
// NEREAPP - CAPA DE DATOS (Supabase + caché offline)
// ============================================================
// Reemplaza localStorage con consultas a Supabase
// Cada operación incluye user_id (protegido por RLS)
// Los datos se validan en la base de datos, no solo en el cliente
// ============================================================

import { supabase } from './auth.js';
import { getUserId } from './auth.js';

// --------------------------------------------------------
// ALUMNOS
// --------------------------------------------------------

async function getStudents() {
  const userId = getUserId();
  if (!userId) return [];
  const { data, error } = await supabase
    .from('students')
    .select('*')
    .order('num', { ascending: true });
  if (error) throw new Error('Error cargando alumnos: ' + error.message);
  return data || [];
}

async function createStudent(name, surname, profile, num) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('students')
    .insert({ user_id: userId, name, surname, profile, num })
    .select()
    .single();
  if (error) throw new Error('Error creando alumno: ' + error.message);
  return data;
}

async function updateStudent(id, updates) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('students')
    .update({ ...updates, user_id: userId })
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error('Error actualizando alumno: ' + error.message);
  return data;
}

async function deleteStudent(id) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { error } = await supabase
    .from('students')
    .delete()
    .eq('id', id);
  if (error) throw new Error('Error eliminando alumno: ' + error.message);
}

// --------------------------------------------------------
// INCIDENTES
// --------------------------------------------------------

async function getIncidents(studentName, date) {
  const userId = getUserId();
  if (!userId) return [];
  let query = supabase
    .from('incidents')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: true });
  
  if (studentName) query = query.eq('student_name', studentName);
  if (date) query = query.eq('date', date);
  
  const { data, error } = await query;
  if (error) throw new Error('Error cargando incidentes: ' + error.message);
  return data || [];
}

async function createIncident(incident) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  
  // Validación en el cliente (la base de datos también valida)
  if (!incident.date || !incident.student_name || !incident.subject) {
    throw new Error('Faltan datos críticos en el incidente');
  }
  
  const { data, error } = await supabase
    .from('incidents')
    .insert({
      user_id: userId,
      ...incident
    })
    .select()
    .single();
  if (error) throw new Error('Error creando incidente: ' + error.message);
  return data;
}

async function updateIncident(id, updates) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('incidents')
    .update({ ...updates, user_id: userId })
    .eq('id', id)
    .select()
    .single();
  if (error) throw new Error('Error actualizando incidente: ' + error.message);
  return data;
}

async function deleteIncident(id) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { error } = await supabase
    .from('incidents')
    .delete()
    .eq('id', id);
  if (error) throw new Error('Error eliminando incidente: ' + error.message);
}

// --------------------------------------------------------
// ASIGNATURAS
// --------------------------------------------------------

async function getSubjects() {
  const userId = getUserId();
  if (!userId) return [];
  const { data, error } = await supabase
    .from('subjects')
    .select('*')
    .eq('user_id', userId)
    .order('name');
  if (error) throw new Error('Error cargando asignaturas: ' + error.message);
  return (data || []).map(s => s.name);
}

async function addSubject(name) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('subjects')
    .insert({ user_id: userId, name })
    .select()
    .single();
  if (error) throw new Error('Error añadiendo asignatura: ' + error.message);
  return data;
}

// --------------------------------------------------------
// CLASES
// --------------------------------------------------------

async function getStudentClasses() {
  const userId = getUserId();
  if (!userId) return {};
  const { data, error } = await supabase
    .from('student_classes')
    .select('*')
    .eq('user_id', userId);
  if (error) throw new Error('Error cargando clases: ' + error.message);
  
  const result = {};
  (data || []).forEach(c => {
    if (!result[c.student_name]) result[c.student_name] = {};
    result[c.student_name][c.course] = c.class_name;
  });
  return result;
}

async function setStudentClass(studentName, course, className) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('student_classes')
    .upsert({
      user_id: userId,
      student_name: studentName,
      course,
      class_name: className
    })
    .select()
    .single();
  if (error) throw new Error('Error guardando clase: ' + error.message);
  return data;
}

// --------------------------------------------------------
// ESS
// --------------------------------------------------------

async function getEss(studentName) {
  const userId = getUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('ess_data')
    .select('data')
    .eq('user_id', userId)
    .eq('student_name', studentName)
    .maybeSingle();
  if (error) throw new Error('Error cargando ESS: ' + error.message);
  return data?.data || null;
}

async function saveEss(studentName, data) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { error } = await supabase
    .from('ess_data')
    .upsert({
      user_id: userId,
      student_name: studentName,
      data
    });
  if (error) throw new Error('Error guardando ESS: ' + error.message);
}

// --------------------------------------------------------
// BACKUPS
// --------------------------------------------------------

async function createBackup(snapshot) {
  const userId = getUserId();
  if (!userId) throw new Error('No autenticado');
  const { data, error } = await supabase
    .from('backups')
    .insert({ user_id: userId, snapshot })
    .select()
    .single();
  if (error) throw new Error('Error creando backup: ' + error.message);
  return data;
}

async function getLatestBackup() {
  const userId = getUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('backups')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error('Error cargando backup: ' + error.message);
  return data?.snapshot || null;
}

// --------------------------------------------------------
// EXPORT
// --------------------------------------------------------

export {
  getStudents, createStudent, updateStudent, deleteStudent,
  getIncidents, createIncident, updateIncident, deleteIncident,
  getSubjects, addSubject,
  getStudentClasses, setStudentClass,
  getEss, saveEss,
  createBackup, getLatestBackup
};
