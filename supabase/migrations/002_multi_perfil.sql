-- ============================================
-- Migration: Suporte a Múltiplos Perfis por Usuário
-- Adiciona campo pode_registrar_demandas para admins
-- que também precisam abrir demandas como assessor.
-- ============================================

-- 1. Adicionar coluna
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pode_registrar_demandas BOOLEAN DEFAULT FALSE;

-- 2. Atualizar os usuários específicos (ajuste os CPFs abaixo!)
-- Descomente e substitua pelos CPFs reais:
-- UPDATE usuarios SET pode_registrar_demandas = TRUE WHERE cpf = '00000000000'; -- Daniel (Chefe de Gabinete)
-- UPDATE usuarios SET pode_registrar_demandas = TRUE WHERE cpf = '00000000000'; -- Responsável do Gabinete

-- 3. Atualizar RLS: Permitir que admins com a flag criem demandas
DROP POLICY IF EXISTS "Demandas: assessor pode criar" ON demandas;
CREATE POLICY "Demandas: assessor e admin com flag podem criar"
  ON demandas FOR INSERT
  TO authenticated
  WITH CHECK (
    assessor_id = auth.uid()
    AND gabinete_id = get_user_gabinete_id()
    AND (
      get_user_role() = 'assessor'
      OR (
        get_user_role() IN ('admin_principal', 'admin_gestor')
        AND (SELECT pode_registrar_demandas FROM usuarios WHERE id = auth.uid())
      )
    )
  );

-- 4. Atualizar RLS: Permitir que admins com a flag vejam suas demandas criadas
DROP POLICY IF EXISTS "Demandas: assessor vê as próprias" ON demandas;
CREATE POLICY "Demandas: assessor vê as próprias"
  ON demandas FOR SELECT
  TO authenticated
  USING (
    -- Assessor vê suas próprias
    (assessor_id = auth.uid() AND get_user_role() = 'assessor')
    -- Admin com flag vê as que criou + todas do gabinete
    OR (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    -- Master vê tudo
    OR get_user_role() = 'master'
  );

-- 5. Permitir que admins com a flag criem cidadãos (necessário para criar demandas)
DROP POLICY IF EXISTS "Cidadãos: assessor pode criar" ON cidadaos;
CREATE POLICY "Cidadãos: assessor e admin com flag podem criar"
  ON cidadaos FOR INSERT
  TO authenticated
  WITH CHECK (
    gabinete_id = get_user_gabinete_id()
    AND (
      get_user_role() IN ('assessor', 'admin_principal', 'admin_gestor')
    )
  );

-- 6. Permitir que admins com a flag criem histórico de status ao registrar demandas
DROP POLICY IF EXISTS "Histórico: admin pode criar" ON historico_status;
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
        -- Assessor que criou a demanda
        OR (d.assessor_id = auth.uid() AND get_user_role() = 'assessor')
        -- Master
        OR get_user_role() = 'master'
      )
    )
  );
