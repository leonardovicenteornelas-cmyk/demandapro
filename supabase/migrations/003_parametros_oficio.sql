-- ============================================
-- DemandaPro — Migration 003
-- Parâmetros do Ofício + Colunas de Snapshot
-- ============================================

-- ============================================
-- 1. TABELA — Parâmetros do Ofício (1 por gabinete)
-- ============================================
CREATE TABLE parametros_oficio (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gabinete_id UUID NOT NULL UNIQUE REFERENCES gabinetes(id) ON DELETE CASCADE,

  -- Destinatários do e-mail
  email_minuta TEXT,                     -- e-mail da assessora que recebe minutas
  emails_copia TEXT[] DEFAULT '{}',      -- cópias adicionais (CC)

  -- Dados do remetente no ofício
  nome_vereador_oficio TEXT,             -- nome como aparece no ofício (pode diferir do cadastro)
  cargo_oficio TEXT DEFAULT 'Vereador',  -- cargo (Vereador, Vereadora, etc.)

  -- Órgãos da prefeitura (lista pré-cadastrada)
  orgaos_prefeitura JSONB DEFAULT '[]',  -- [{nome, sigla, setor}]

  -- Template da minuta
  template_minuta TEXT NOT NULL DEFAULT 'Ofício nº {{numero_demanda}}/2026

Belo Horizonte, {{data}}.

Prezado Secretário,

Com os meus cordiais cumprimentos, solicito especial atenção para equacionarmos uma demanda que foi encaminhada ao nosso gabinete.

{{descricao}}

Solicitante: {{nome_cidadao}}
Endereço: {{endereco}}
Telefone: {{telefone}}

Cumpre salientar que o presente ofício está consubstanciado no dever inerente de fiscalização exercido pelo {{cargo}} no âmbito do Poder Legislativo.

Agradeço antecipadamente, reiterando-lhe protestos de consideração e apreço.

Cordialmente,

{{cargo_upper}} {{nome_vereador_upper}}

Ilmo. Sr.
dd. Secretário(a) — {{orgao}}',

  -- Metadados
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. COLUNAS — Novas colunas na tabela demandas
-- ============================================
ALTER TABLE demandas ADD COLUMN IF NOT EXISTS docx_url TEXT;
ALTER TABLE demandas ADD COLUMN IF NOT EXISTS snapshot_oficio JSONB;

-- ============================================
-- 3. ÍNDICES
-- ============================================
CREATE INDEX idx_parametros_gabinete ON parametros_oficio(gabinete_id);

-- ============================================
-- 4. TRIGGER — updated_at automático
-- ============================================
CREATE TRIGGER tr_parametros_oficio_updated_at
  BEFORE UPDATE ON parametros_oficio
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 5. RLS — Row Level Security
-- ============================================
ALTER TABLE parametros_oficio ENABLE ROW LEVEL SECURITY;

-- Admin Principal e Admin Gestor podem ler os parâmetros do seu gabinete
CREATE POLICY "Parâmetros: leitura por gabinete"
  ON parametros_oficio FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    OR get_user_role() = 'master'
  );

-- Admin Principal pode gerenciar os parâmetros
CREATE POLICY "Parâmetros: admin_principal gerencia"
  ON parametros_oficio FOR ALL
  TO authenticated
  USING (
    (get_user_role() = 'admin_principal' AND gabinete_id = get_user_gabinete_id())
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    (get_user_role() = 'admin_principal' AND gabinete_id = get_user_gabinete_id())
    OR get_user_role() = 'master'
  );

-- Assessores podem ler (precisam para gerar a minuta ao criar demanda)
CREATE POLICY "Parâmetros: assessor pode ler"
  ON parametros_oficio FOR SELECT
  TO authenticated
  USING (
    get_user_role() = 'assessor'
    AND gabinete_id = get_user_gabinete_id()
  );

-- ============================================
-- 6. STORAGE — Bucket para minutas .docx
-- (Executar no painel do Supabase ou via API)
-- ============================================
-- INSERT INTO storage.buckets (id, name, public) VALUES ('docx-minutas', 'docx-minutas', false);
-- CREATE POLICY "DOCX: upload autenticado" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'docx-minutas');
-- CREATE POLICY "DOCX: leitura autenticada" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'docx-minutas');
