-- ============================================
-- DemandaPro — Migration 011
-- Correção de políticas RLS para:
--   1. Chefe de Gabinete (admin_principal) editar/desativar assessores
--   2. Chefe de Gabinete e Assessor Interno editarem categorias
-- ============================================

-- ─────────────────────────────────────────────────────────────────
-- PARTE 1: USUARIOS — UPDATE pelo Chefe de Gabinete
-- A policy "Usuários: admin_principal gerencia assessores" cobre ALL,
-- mas falha silenciosamente porque o UPDATE não altera status_cadastro.
-- Recriamos explicitamente com uma policy de UPDATE separada e limpa.
-- ─────────────────────────────────────────────────────────────────

-- Remove policies conflitantes / duplicadas de usuarios
DROP POLICY IF EXISTS "Usuários: admin_principal gerencia assessores" ON usuarios;

-- Policy: admin_principal pode fazer tudo (INSERT, UPDATE, DELETE) em usuários do mesmo gabinete
CREATE POLICY "Usuários: admin_principal gerencia assessores"
  ON usuarios FOR ALL
  TO authenticated
  USING (
    get_user_role() = 'admin_principal'
    AND gabinete_id = get_user_gabinete_id()
  )
  WITH CHECK (
    get_user_role() = 'admin_principal'
    AND gabinete_id = get_user_gabinete_id()
  );

-- Policy separada de UPDATE para garantir que funcione sem conflito
-- (Supabase às vezes precisa de política explícita de UPDATE)
DROP POLICY IF EXISTS "Usuários: admin_principal pode atualizar" ON usuarios;

CREATE POLICY "Usuários: admin_principal pode atualizar"
  ON usuarios FOR UPDATE
  TO authenticated
  USING (
    get_user_role() = 'admin_principal'
    AND gabinete_id = get_user_gabinete_id()
  )
  WITH CHECK (
    get_user_role() = 'admin_principal'
    AND gabinete_id = get_user_gabinete_id()
  );

-- ─────────────────────────────────────────────────────────────────
-- PARTE 2: CATEGORIAS — admin_principal e assessor interno
-- Recria policies de categorias para cobrir todos os casos
-- ─────────────────────────────────────────────────────────────────

-- Remove policies antigas de categorias
DROP POLICY IF EXISTS "Categorias: admin_principal gerencia" ON categorias_demanda;
DROP POLICY IF EXISTS "Categorias: assessor interno gerencia" ON categorias_demanda;

-- Nova policy unificada: admin_principal E assessor interno podem gerenciar
CREATE POLICY "Categorias: admin e assessor interno gerenciam"
  ON categorias_demanda FOR ALL
  TO authenticated
  USING (
    -- Master pode tudo
    get_user_role() = 'master'
    -- Chefe de Gabinete (admin_principal) gerencia categorias do próprio gabinete
    OR (
      get_user_role() = 'admin_principal'
      AND (gabinete_id = get_user_gabinete_id() OR gabinete_id IS NULL)
    )
    -- Assessor Parlamentar Interno (pode_registrar_demandas) gerencia do próprio gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND check_user_pode_registrar_demandas() = true
    )
  )
  WITH CHECK (
    -- Master pode tudo
    get_user_role() = 'master'
    -- Chefe de Gabinete insere/edita no próprio gabinete
    OR (
      get_user_role() = 'admin_principal'
      AND gabinete_id = get_user_gabinete_id()
    )
    -- Assessor Interno insere/edita no próprio gabinete
    OR (
      gabinete_id = get_user_gabinete_id()
      AND check_user_pode_registrar_demandas() = true
    )
  );

-- Garante que policy de leitura continua correta
DROP POLICY IF EXISTS "Categorias: leitura autenticados" ON categorias_demanda;

CREATE POLICY "Categorias: leitura autenticados"
  ON categorias_demanda FOR SELECT
  TO authenticated
  USING (
    is_padrao = true
    OR gabinete_id = get_user_gabinete_id()
    OR get_user_role() = 'master'
  );
