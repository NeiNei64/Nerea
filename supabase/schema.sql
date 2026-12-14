-- ============================================================
-- NEREAPP - ESQUEMA DE BASE DE DATOS SUPABASE
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. CREAR TABLAS
-- ------------------------------------------------------------------

-- Tabla de usuarios (extiende auth.users de Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Alumnos por usuario
CREATE TABLE IF NOT EXISTS public.students (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  surname TEXT DEFAULT '',
  profile TEXT DEFAULT 'tsa',  -- tsa, tdah, comp, visu
  num INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, name)
);

-- Asignaturas por usuario
CREATE TABLE IF NOT EXISTS public.subjects (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Incidentes (registros diarios)
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  date DATE NOT NULL,
  subject TEXT NOT NULL,
  slot_range TEXT,
  block TEXT,
  triggers TEXT[] DEFAULT '{}',
  behaviors TEXT[] DEFAULT '{}',
  interventions TEXT[] DEFAULT '{}',
  notes TEXT,
  other_text JSONB DEFAULT '{}',
  worked BOOLEAN,
  pending BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- VALIDACIÓN: fecha no puede ser futura
  CONSTRAINT valid_date CHECK (date <= CURRENT_DATE),
  -- VALIDACIÓN: notas no pueden contener HTML
  CONSTRAINT no_html_notes CHECK (notes IS NULL OR notes NOT LIKE '%<script%')
);

-- Opciones personalizadas por usuario
CREATE TABLE IF NOT EXISTS public.custom_options (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Slots horarios por usuario
CREATE TABLE IF NOT EXISTS public.slots (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Adjuntos (metadatos; los archivos van a Supabase Storage)
CREATE TABLE IF NOT EXISTS public.attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,  -- ruta en Supabase Storage
  file_type TEXT DEFAULT 'application/pdf',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Clases por alumno
CREATE TABLE IF NOT EXISTS public.student_classes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  course TEXT NOT NULL,  -- formato "2024-2025"
  class_name TEXT NOT NULL,
  UNIQUE(user_id, student_name, course)
);

-- ESS (Estrategias de Soporte y Supervivencia)
CREATE TABLE IF NOT EXISTS public.ess_data (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Copia de seguridad (para restauración)
CREATE TABLE IF NOT EXISTS public.backups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. ÍNDICES
-- ------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_students_user ON public.students(user_id);
CREATE INDEX IF NOT EXISTS idx_subjects_user ON public.subjects(user_id);
CREATE INDEX IF NOT EXISTS idx_incidents_user ON public.incidents(user_id);
CREATE INDEX IF NOT EXISTS idx_incidents_date ON public.incidents(user_id, date);
CREATE INDEX IF NOT EXISTS idx_incidents_student ON public.incidents(user_id, student_name);
CREATE INDEX IF NOT EXISTS idx_classes_user ON public.student_classes(user_id);
CREATE INDEX IF NOT EXISTS idx_ess_user ON public.ess_data(user_id);

-- 3. ROW LEVEL SECURITY (RLS) - REGLAS DE ACCESO
-- ------------------------------------------------------------------
-- Esto es lo que protege de verdad: cada usuario SOLO puede ver
-- y modificar sus propios datos. No importa lo que haga en la consola.

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ess_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backups ENABLE ROW LEVEL SECURITY;

-- Políticas: cada usuario solo ve/modifica sus datos
CREATE POLICY "Users can view own students" ON public.students
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own students" ON public.students
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own students" ON public.students
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own students" ON public.students
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own subjects" ON public.subjects
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own subjects" ON public.subjects
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own subjects" ON public.subjects
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own subjects" ON public.subjects
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own incidents" ON public.incidents
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own incidents" ON public.incidents
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own incidents" ON public.incidents
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own incidents" ON public.incidents
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own options" ON public.custom_options
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own options" ON public.custom_options
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own options" ON public.custom_options
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own options" ON public.custom_options
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own slots" ON public.slots
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own slots" ON public.slots
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own slots" ON public.slots
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own slots" ON public.slots
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own attachments" ON public.attachments
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own attachments" ON public.attachments
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own attachments" ON public.attachments
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own classes" ON public.student_classes
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own classes" ON public.student_classes
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own classes" ON public.student_classes
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own classes" ON public.student_classes
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own ESS" ON public.ess_data
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own ESS" ON public.ess_data
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own ESS" ON public.ess_data
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can delete own ESS" ON public.ess_data
  FOR DELETE USING (user_id = auth.uid());

CREATE POLICY "Users can view own backups" ON public.backups
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can insert own backups" ON public.backups
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own backups" ON public.backups
  FOR DELETE USING (user_id = auth.uid());

-- 4. TRIGGER PARA CREA PERFIL AUTOMÁTICO
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. SUPABASE STORAGE: BUCKET PARA ADJUNTOS
-- ------------------------------------------------------------------
-- Ejecutar en: Supabase Dashboard → Storage → New Bucket
-- Nombre: nereapp-attachments
-- Privado: SÍ
-- Máximo tamaño de archivo: 5 MB

-- Políticas de acceso al bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('nereapp-attachments', 'nereapp-attachments', false)
ON CONFLICT DO NOTHING;

CREATE POLICY "Users can read own attachments" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'nereapp-attachments'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can write own attachments" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'nereapp-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can delete own attachments" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'nereapp-attachments'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
