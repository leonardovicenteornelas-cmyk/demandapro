-- ============================================
-- Migration: Status de Cadastro (Aprovação de Assessores)
-- Adiciona campo status_cadastro para controlar
-- o fluxo de aprovação de novos assessores.
-- Aprovação pode ser feita pelo Chefe de Gabinete (admin_principal).
-- ============================================

-- 1. Adicionar coluna status_cadastro
ALTER TABLE usuarios
ADD COLUMN IF NOT EXISTS status_cadastro TEXT NOT NULL DEFAULT 'ativo'
CHECK (status_cadastro IN ('pendente', 'ativo', 'inativo'));

-- 2. Usuários existentes ativos continuam ativos
UPDATE usuarios SET status_cadastro = 'ativo' WHERE ativo = true AND status_cadastro = 'ativo';
UPDATE usuarios SET status_cadastro = 'inativo' WHERE ativo = false AND status_cadastro = 'ativo';

-- 3. Adicionar campo pode_registrar_demandas em assessores internos (se não existir)
-- Assessor interno = assessor com pode_registrar_demandas = true
-- Já existe na migration 002, só documentando a semântica:
-- role = 'assessor' + pode_registrar_demandas = false → Assessor externo (vai direto para /assessor)
-- role = 'assessor' + pode_registrar_demandas = true  → Assessor interno (vê 2 opções de perfil)
-- role = 'admin_principal'                            → Chefe de Gabinete (vê 3 opções de perfil)
-- role = 'admin_gestor'                               → Gestor (vê 2 opções: interno + gestor)
-- role = 'master'                                     → Master (vai direto para /master/painel)

COMMENT ON COLUMN usuarios.status_cadastro IS 
  'Controla o fluxo de aprovação: pendente = aguardando aprovação do chefe de gabinete; ativo = acesso liberado; inativo = acesso bloqueado';
