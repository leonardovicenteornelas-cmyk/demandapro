-- ============================================
-- DemandaPro — Migration 010
-- Correção da política de SELECT na tabela usuarios
-- Permite que admins (admin_principal, admin_gestor)
-- visualizem todos os usuários ativos do gabinete
-- ============================================

DROP POLICY IF EXISTS "Usuários: admin vê do gabinete" ON usuarios;
DROP POLICY IF EXISTS "Usuarios: assessor interno ve do gabinete" ON usuarios;

CREATE POLICY "Usuários: leitura do gabinete por papel"
  ON usuarios FOR SELECT
  TO authenticated
  USING (
    -- Master vê tudo
    get_user_role() = 'master'
    -- Admins (admin_principal, admin_gestor) veem todos do mesmo gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND get_user_role() IN ('admin_principal', 'admin_gestor')
    )
    -- Assessor parlamentar interno (pode_registrar_demandas = true) vê todos do mesmo gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND check_user_pode_registrar_demandas() = true
    )
    -- Qualquer usuário autenticado pode ver seu próprio perfil
    OR id = auth.uid()
  );
