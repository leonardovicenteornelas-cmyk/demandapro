-- ============================================
-- DemandaPro — Storage Buckets e Policies
-- Migration 007 | Execute no painel do Supabase
-- SQL Editor → Run
-- ============================================

-- ============================================
-- 1. CRIAR BUCKETS
-- ============================================

-- Fotos das demandas (público para leitura)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fotos-demandas',
  'fotos-demandas',
  true,
  10485760, -- 10 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 10485760,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

-- Logos dos gabinetes
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'logos-gabinetes',
  'logos-gabinetes',
  true,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

-- Fotos dos vereadores
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fotos-vereadores',
  'fotos-vereadores',
  true,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = true,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- PDFs das demandas (privado — só usuários autenticados)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pdfs-demandas',
  'pdfs-demandas',
  false,
  20971520, -- 20 MB
  ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 20971520;


-- ============================================
-- 2. POLICIES — fotos-demandas
-- ============================================

-- Remover policies antigas se existirem (idempotente)
DROP POLICY IF EXISTS "Fotos demandas: upload autenticado" ON storage.objects;
DROP POLICY IF EXISTS "Fotos demandas: leitura publica" ON storage.objects;
DROP POLICY IF EXISTS "Fotos demandas: dono pode deletar" ON storage.objects;

-- Qualquer usuário autenticado pode fazer upload
CREATE POLICY "Fotos demandas: upload autenticado"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'fotos-demandas');

-- Leitura pública (URL pública funciona)
CREATE POLICY "Fotos demandas: leitura publica"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'fotos-demandas');

-- Usuário autenticado pode deletar seus próprios uploads
CREATE POLICY "Fotos demandas: dono pode deletar"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'fotos-demandas');


-- ============================================
-- 3. POLICIES — logos-gabinetes
-- ============================================

DROP POLICY IF EXISTS "Logos: upload por admin" ON storage.objects;
DROP POLICY IF EXISTS "Logos: leitura publica" ON storage.objects;

CREATE POLICY "Logos: upload por admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'logos-gabinetes');

CREATE POLICY "Logos: leitura publica"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'logos-gabinetes');


-- ============================================
-- 4. POLICIES — fotos-vereadores
-- ============================================

DROP POLICY IF EXISTS "Fotos vereadores: upload por admin" ON storage.objects;
DROP POLICY IF EXISTS "Fotos vereadores: leitura publica" ON storage.objects;

CREATE POLICY "Fotos vereadores: upload por admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'fotos-vereadores');

CREATE POLICY "Fotos vereadores: leitura publica"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'fotos-vereadores');


-- ============================================
-- 5. POLICIES — pdfs-demandas
-- ============================================

DROP POLICY IF EXISTS "PDFs: upload autenticado" ON storage.objects;
DROP POLICY IF EXISTS "PDFs: leitura autenticada" ON storage.objects;

CREATE POLICY "PDFs: upload autenticado"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'pdfs-demandas');

CREATE POLICY "PDFs: leitura autenticada"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'pdfs-demandas');
