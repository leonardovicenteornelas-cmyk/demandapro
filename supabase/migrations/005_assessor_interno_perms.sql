-- ============================================
-- Migration: Permissões do Assessor Parlamentar Interno
-- Permite que assessores com pode_registrar_demandas = true
-- (Assessor Parlamentar Interno / Acesso Ampliado) vejam
-- usuários do gabinete e gerenciem categorias.
-- ============================================

-- 1. Função auxiliar com SECURITY DEFINER para evitar RLS recursivo
CREATE OR REPLACE FUNCTION check_user_pode_registrar_demandas()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM usuarios
    WHERE id = auth.uid()
      AND pode_registrar_demandas = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Permitir que assessor interno veja usuários do gabinete
CREATE POLICY "Usuarios: assessor interno ve do gabinete"
  ON usuarios FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND check_user_pode_registrar_demandas()
  );

-- 3. Permitir que assessor interno gerencie categorias do gabinete
CREATE POLICY "Categorias: assessor interno gerencia"
  ON categorias_demanda FOR ALL
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND check_user_pode_registrar_demandas()
  )
  WITH CHECK (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
    AND check_user_pode_registrar_demandas()
  );

