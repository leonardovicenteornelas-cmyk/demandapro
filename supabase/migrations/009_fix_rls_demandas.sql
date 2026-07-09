-- ============================================
-- DemandaPro — Migration 009
-- Correções de sessão de teste
-- Execute no Supabase SQL Editor
-- ============================================

-- ============================================
-- 1. VERIFICAR FUNÇÕES RLS EXISTENTES
-- (para confirmar que estão aplicadas)
-- ============================================
SELECT proname, prosrc 
FROM pg_proc 
WHERE proname IN ('get_user_role', 'get_user_gabinete_id', 'check_user_pode_registrar_demandas')
ORDER BY proname;

-- ============================================
-- 2. RECRIAR FUNÇÃO get_user_role (caso esteja com bug)
-- Adiciona suporte ao admin_gestor explicitamente
-- ============================================
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM usuarios WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- 3. RECRIAR FUNÇÃO get_user_gabinete_id (segura)
-- ============================================
CREATE OR REPLACE FUNCTION get_user_gabinete_id()
RETURNS UUID AS $$
  SELECT gabinete_id FROM usuarios WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- 4. RECRIAR FUNÇÃO check_user_pode_registrar_demandas
-- ============================================
CREATE OR REPLACE FUNCTION check_user_pode_registrar_demandas()
RETURNS BOOLEAN AS $$
  SELECT COALESCE(pode_registrar_demandas, false) FROM usuarios WHERE id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- 5. REFORÇAR POLICY DE LEITURA DE DEMANDAS
-- Remove e recria de forma explícita para admin_gestor
-- ============================================
DROP POLICY IF EXISTS "Demandas: leitura total por gabinete/assessor" ON demandas;
DROP POLICY IF EXISTS "Demandas: assessor vê as próprias" ON demandas;

CREATE POLICY "Demandas: controle de acesso por papel"
  ON demandas FOR SELECT
  TO authenticated
  USING (
    -- Master vê tudo
    get_user_role() = 'master'
    -- Admin (chefe de gabinete / assessor interno) vê todas do gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND get_user_role() IN ('admin_principal', 'admin_gestor')
    )
    -- Assessor interno (pode_registrar_demandas = true) vê todas do gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND check_user_pode_registrar_demandas() = true
    )
    -- Assessor de campo vê apenas as suas próprias demandas
    OR (
      assessor_id = auth.uid()
      AND get_user_role() = 'assessor'
    )
  );

-- ============================================
-- 6. VERIFICAR RESULTADO
-- Mostra as políticas atuais na tabela demandas
-- ============================================
SELECT policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'demandas'
ORDER BY policyname;
