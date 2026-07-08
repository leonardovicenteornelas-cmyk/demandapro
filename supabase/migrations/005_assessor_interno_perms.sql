-- ============================================
-- Migration: Permissões do Assessor Parlamentar Interno
-- Permite que assessores com pode_registrar_demandas = true
-- (Assessor Parlamentar Interno / Acesso Ampliado) vejam
-- usuários do gabinete e gerenciem categorias.
-- ============================================

-- 1. Permitir que assessor interno veja usuários do gabinete
CREATE POLICY "Usuarios: assessor interno ve do gabinete"
  ON usuarios FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND EXISTS (
      SELECT 1 FROM usuarios u2
      WHERE u2.id = auth.uid()
        AND u2.pode_registrar_demandas = true
    )
  );

-- 2. Permitir que assessor interno gerencie categorias do gabinete
CREATE POLICY "Categorias: assessor interno gerencia"
  ON categorias_demanda FOR ALL
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND EXISTS (
      SELECT 1 FROM usuarios u2
      WHERE u2.id = auth.uid()
        AND u2.pode_registrar_demandas = true
    )
  )
  WITH CHECK (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND EXISTS (
      SELECT 1 FROM usuarios u2
      WHERE u2.id = auth.uid()
        AND u2.pode_registrar_demandas = true
    )
  );
