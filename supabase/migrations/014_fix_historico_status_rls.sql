-- ============================================
-- DemandaPro — Migration 014
-- Permissões de INSERT em historico_status para Assessor Interno
-- Execute no Supabase SQL Editor
-- ============================================

DROP POLICY IF EXISTS "Histórico: insert por assessor interno" ON historico_status;

CREATE POLICY "Histórico: insert por assessor interno"
  ON historico_status FOR INSERT
  TO authenticated
  WITH CHECK (
    check_user_pode_registrar_demandas() = true
    AND EXISTS (
      SELECT 1 FROM demandas d
      WHERE d.id = historico_status.demanda_id
      AND d.gabinete_id = get_user_gabinete_id()
    )
  );
