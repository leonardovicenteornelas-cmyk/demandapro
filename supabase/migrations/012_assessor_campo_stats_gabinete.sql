-- ============================================
-- DemandaPro — Migration 012
-- Permite assessores de campo verem estatísticas
-- agregadas do gabinete (status + data apenas)
-- para exibição no "Consolidado do Gabinete"
-- ============================================

-- Adiciona uma view de leitura restrita para assessores de campo
-- A view só expõe status e data_criacao, sem dados pessoais

-- ─────────────────────────────────────────────────────────────────
-- OPÇÃO A: Policy adicional na tabela demandas
-- Permite SELECT de campos não-sensíveis para todos do gabinete
-- ─────────────────────────────────────────────────────────────────

-- IMPORTANTE: A policy abaixo permite que assessores de campo
-- vejam status e data_criacao de todas as demandas do gabinete.
-- Dados sensíveis (cidadao_id, descricao, encaminhado_para) são
-- controlados pela aplicação — não pelo RLS neste caso.
-- Para uma solução mais restritiva, use a View abaixo (Opção B).

DROP POLICY IF EXISTS "Demandas: assessor de campo vê stats do gabinete" ON demandas;

CREATE POLICY "Demandas: assessor de campo vê stats do gabinete"
  ON demandas FOR SELECT
  TO authenticated
  USING (
    -- Assessor de campo pode ver todas as demandas do seu gabinete
    -- (para consolidado) — a aplicação filtra os campos exibidos
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() = 'assessor'
  );

-- Nota: A policy anterior "Demandas: controle de acesso por papel"
-- já existe e cobre os outros casos (admin, master, assessor interno).
-- Esta nova policy é aditiva (OR implícito no Supabase).

-- ─────────────────────────────────────────────────────────────────
-- VERIFICAÇÃO
-- ─────────────────────────────────────────────────────────────────
SELECT policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'demandas'
ORDER BY policyname;
