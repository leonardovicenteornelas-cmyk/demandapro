-- ============================================
-- DemandaPro — Migration 013
-- Permissões de UPDATE para Assessor Interno nas tabelas demandas e cidadaos
-- Execute no Supabase SQL Editor
-- ============================================

-- 1. Reforçar a policy de UPDATE na tabela demandas
DROP POLICY IF EXISTS "Demandas: update por admin ou assessor interno" ON demandas;

CREATE POLICY "Demandas: update por admin ou assessor interno"
  ON demandas FOR UPDATE
  TO authenticated
  USING (
    -- Admin principal e admin gestor
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Assessor interno (pode_registrar_demandas = true)
    OR (gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas() = true)
    -- Master
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    -- Admin principal e admin gestor
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Assessor interno (pode_registrar_demandas = true)
    OR (gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas() = true)
    -- Master
    OR get_user_role() = 'master'
  );

-- 2. Adicionar policy de UPDATE na tabela cidadaos
DROP POLICY IF EXISTS "Cidadãos: update por assessor interno" ON cidadaos;

CREATE POLICY "Cidadãos: update por assessor interno"
  ON cidadaos FOR UPDATE
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND check_user_pode_registrar_demandas() = true
  )
  WITH CHECK (
    gabinete_id = get_user_gabinete_id()
    AND check_user_pode_registrar_demandas() = true
  );
