-- ============================================
-- Migration: Permissões de Leitura e Edição para Assessor Interno
-- Atualiza as políticas de RLS das tabelas demandas e historico_status
-- para que assessores com pode_registrar_demandas = true consigam gerenciar
-- todas as demandas de seu gabinete.
-- ============================================

-- 1. Atualizar políticas de SELECT na tabela demandas
DROP POLICY IF EXISTS "Demandas: assessor vê as próprias" ON demandas;
CREATE POLICY "Demandas: leitura total por gabinete/assessor"
  ON demandas FOR SELECT
  TO authenticated
  USING (
    -- Assessor de campo vê apenas as próprias demandas registradas
    (assessor_id = auth.uid() AND get_user_role() = 'assessor' AND NOT check_user_pode_registrar_demandas())
    -- Assessor interno (pode_registrar_demandas = true) vê todas do gabinete
    OR (gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas())
    -- Admin principal e admin gestor veem todas do gabinete
    OR (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Master vê tudo
    OR get_user_role() = 'master'
  );

-- 2. Atualizar políticas de UPDATE na tabela demandas
DROP POLICY IF EXISTS "Demandas: admin pode atualizar" ON demandas;
CREATE POLICY "Demandas: update por admin ou assessor interno"
  ON demandas FOR UPDATE
  TO authenticated
  USING (
    -- Admin principal e admin gestor
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Assessor interno
    OR (gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas())
    -- Master
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    -- Admin principal e admin gestor
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Assessor interno
    OR (gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas())
    -- Master
    OR get_user_role() = 'master'
  );

-- 3. Atualizar políticas de INSERT na tabela historico_status
DROP POLICY IF EXISTS "Histórico: admin e assessor podem criar" ON historico_status;
CREATE POLICY "Histórico: admin e assessor podem criar"
  ON historico_status FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM demandas d
      WHERE d.id = historico_status.demanda_id
      AND (
        -- Admin do gabinete
        (d.gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
        -- Assessor interno do gabinete
        OR (d.gabinete_id = get_user_gabinete_id() AND check_user_pode_registrar_demandas())
        -- Assessor que criou a demanda (assessor de campo)
        OR (d.assessor_id = auth.uid() AND get_user_role() = 'assessor')
        -- Master
        OR get_user_role() = 'master'
      )
    )
  );
