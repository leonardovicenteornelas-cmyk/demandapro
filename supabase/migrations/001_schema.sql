-- ============================================
-- DemandaPro — Script SQL Completo
-- Versão 1.0 | Supabase (PostgreSQL)
-- ============================================

-- ============================================
-- 1. EXTENSIONS
-- ============================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 2. ENUMS
-- ============================================
CREATE TYPE user_role AS ENUM ('master', 'admin_principal', 'admin_gestor', 'assessor');
CREATE TYPE demanda_status AS ENUM ('em_aberto', 'encaminhado_prefeitura', 'em_andamento', 'concluido', 'arquivado');
CREATE TYPE solicitacao_status AS ENUM ('aguardando_triagem', 'aceita', 'em_andamento', 'concluida', 'arquivada');

-- ============================================
-- 3. TABELAS
-- ============================================

-- Câmaras Municipais
CREATE TABLE camaras (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nome TEXT NOT NULL,
  cidade TEXT NOT NULL,
  estado TEXT NOT NULL,
  ativo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Gabinetes de Vereadores
CREATE TABLE gabinetes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nome_vereador TEXT NOT NULL,
  partido TEXT,
  numero_partido TEXT,
  foto_vereador_url TEXT,
  logo_url TEXT,
  cor_primaria TEXT DEFAULT '#1A3C6B',
  cor_secundaria TEXT DEFAULT '#F5A623',
  email_gabinete TEXT,
  ativo BOOLEAN DEFAULT TRUE,
  camara_id UUID NOT NULL REFERENCES camaras(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Usuários do Sistema
CREATE TABLE usuarios (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  cpf TEXT UNIQUE NOT NULL,
  email TEXT,
  role user_role NOT NULL DEFAULT 'assessor',
  gabinete_id UUID REFERENCES gabinetes(id) ON DELETE SET NULL,
  ativo BOOLEAN DEFAULT TRUE,
  ultimo_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categorias de Demanda
CREATE TABLE categorias_demanda (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nome TEXT NOT NULL,
  descricao TEXT,
  icone TEXT DEFAULT 'circle',
  is_padrao BOOLEAN DEFAULT FALSE,
  gabinete_id UUID REFERENCES gabinetes(id) ON DELETE CASCADE,
  ativo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Cidadãos (CRM)
CREATE TABLE cidadaos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  gabinete_id UUID NOT NULL REFERENCES gabinetes(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  data_nascimento DATE,
  rua TEXT,
  numero TEXT,
  bairro TEXT,
  cep TEXT,
  cidade TEXT,
  estado TEXT,
  telefone_comercial TEXT,
  telefone_celular TEXT,
  email TEXT,
  profissao TEXT,
  indicacao TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demandas Parlamentares
CREATE TABLE demandas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  numero_sequencial INTEGER NOT NULL,
  gabinete_id UUID NOT NULL REFERENCES gabinetes(id) ON DELETE CASCADE,
  assessor_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  cidadao_id UUID NOT NULL REFERENCES cidadaos(id) ON DELETE RESTRICT,
  categoria_id UUID NOT NULL REFERENCES categorias_demanda(id) ON DELETE RESTRICT,
  encaminhado_para TEXT,
  descricao TEXT NOT NULL,
  providencias_tomadas TEXT,
  foto_url TEXT,
  status demanda_status DEFAULT 'em_aberto',
  pdf_url TEXT,
  data_criacao TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(gabinete_id, numero_sequencial)
);

-- Histórico de Status das Demandas
CREATE TABLE historico_status (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  demanda_id UUID NOT NULL REFERENCES demandas(id) ON DELETE CASCADE,
  status_anterior TEXT,
  status_novo TEXT NOT NULL,
  alterado_por UUID NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Solicitações de Cidadãos (Portal Público)
CREATE TABLE solicitacoes_cidadaos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  protocolo TEXT UNIQUE NOT NULL,
  gabinete_id UUID NOT NULL REFERENCES gabinetes(id) ON DELETE CASCADE,
  nome_cidadao TEXT NOT NULL,
  telefone TEXT,
  email TEXT,
  endereco TEXT NOT NULL,
  descricao TEXT NOT NULL,
  foto_url TEXT,
  quer_notificacao BOOLEAN DEFAULT FALSE,
  status solicitacao_status DEFAULT 'aguardando_triagem',
  demanda_id UUID REFERENCES demandas(id) ON DELETE SET NULL,
  avaliado_por UUID REFERENCES usuarios(id) ON DELETE SET NULL,
  observacao_admin TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. ÍNDICES
-- ============================================
CREATE INDEX idx_gabinetes_camara ON gabinetes(camara_id);
CREATE INDEX idx_gabinetes_ativo ON gabinetes(ativo);
CREATE INDEX idx_usuarios_gabinete ON usuarios(gabinete_id);
CREATE INDEX idx_usuarios_cpf ON usuarios(cpf);
CREATE INDEX idx_usuarios_role ON usuarios(role);
CREATE INDEX idx_categorias_gabinete ON categorias_demanda(gabinete_id);
CREATE INDEX idx_categorias_padrao ON categorias_demanda(is_padrao);
CREATE INDEX idx_cidadaos_gabinete ON cidadaos(gabinete_id);
CREATE INDEX idx_cidadaos_nome ON cidadaos(nome);
CREATE INDEX idx_cidadaos_bairro ON cidadaos(bairro);
CREATE INDEX idx_demandas_gabinete ON demandas(gabinete_id);
CREATE INDEX idx_demandas_assessor ON demandas(assessor_id);
CREATE INDEX idx_demandas_cidadao ON demandas(cidadao_id);
CREATE INDEX idx_demandas_categoria ON demandas(categoria_id);
CREATE INDEX idx_demandas_status ON demandas(status);
CREATE INDEX idx_demandas_data ON demandas(data_criacao);
CREATE INDEX idx_demandas_sequencial ON demandas(gabinete_id, numero_sequencial);
CREATE INDEX idx_historico_demanda ON historico_status(demanda_id);
CREATE INDEX idx_solicitacoes_gabinete ON solicitacoes_cidadaos(gabinete_id);
CREATE INDEX idx_solicitacoes_protocolo ON solicitacoes_cidadaos(protocolo);
CREATE INDEX idx_solicitacoes_status ON solicitacoes_cidadaos(status);

-- ============================================
-- 5. TRIGGERS — updated_at automático
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_gabinetes_updated_at
  BEFORE UPDATE ON gabinetes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_cidadaos_updated_at
  BEFORE UPDATE ON cidadaos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_demandas_updated_at
  BEFORE UPDATE ON demandas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER tr_solicitacoes_updated_at
  BEFORE UPDATE ON solicitacoes_cidadaos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 6. FUNÇÃO — Número sequencial por gabinete
-- ============================================
CREATE OR REPLACE FUNCTION get_next_demanda_number(p_gabinete_id UUID)
RETURNS INTEGER AS $$
DECLARE
  next_number INTEGER;
BEGIN
  SELECT COALESCE(MAX(numero_sequencial), 0) + 1
  INTO next_number
  FROM demandas
  WHERE gabinete_id = p_gabinete_id;
  
  RETURN next_number;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 7. FUNÇÃO — Gerar protocolo
-- ============================================
CREATE OR REPLACE FUNCTION generate_protocolo(p_gabinete_id UUID)
RETURNS TEXT AS $$
DECLARE
  sigla TEXT;
  ano TEXT;
  seq INTEGER;
  protocolo TEXT;
BEGIN
  SELECT UPPER(SUBSTRING(c.cidade, 1, 2))
  INTO sigla
  FROM gabinetes g
  JOIN camaras c ON g.camara_id = c.id
  WHERE g.id = p_gabinete_id;

  ano := EXTRACT(YEAR FROM NOW())::TEXT;

  SELECT COALESCE(MAX(
    CAST(SUBSTRING(s.protocolo FROM '[0-9]+$') AS INTEGER)
  ), 0) + 1
  INTO seq
  FROM solicitacoes_cidadaos s
  WHERE s.gabinete_id = p_gabinete_id
    AND s.protocolo LIKE sigla || '-' || ano || '-%';

  protocolo := sigla || '-' || ano || '-' || LPAD(seq::TEXT, 5, '0');
  RETURN protocolo;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE camaras ENABLE ROW LEVEL SECURITY;
ALTER TABLE gabinetes ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias_demanda ENABLE ROW LEVEL SECURITY;
ALTER TABLE cidadaos ENABLE ROW LEVEL SECURITY;
ALTER TABLE demandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE historico_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitacoes_cidadaos ENABLE ROW LEVEL SECURITY;

-- Helper: verificar role do usuário
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
BEGIN
  RETURN (
    SELECT role FROM usuarios WHERE id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper: obter gabinete_id do usuário
CREATE OR REPLACE FUNCTION get_user_gabinete_id()
RETURNS UUID AS $$
BEGIN
  RETURN (
    SELECT gabinete_id FROM usuarios WHERE id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- === CAMARAS ===
CREATE POLICY "Câmaras: leitura para todos autenticados"
  ON camaras FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Câmaras: master pode tudo"
  ON camaras FOR ALL
  TO authenticated
  USING (get_user_role() = 'master')
  WITH CHECK (get_user_role() = 'master');

-- === GABINETES ===
CREATE POLICY "Gabinetes: leitura para usuários do gabinete"
  ON gabinetes FOR SELECT
  TO authenticated
  USING (
    get_user_role() = 'master'
    OR id = get_user_gabinete_id()
  );

CREATE POLICY "Gabinetes: master pode tudo"
  ON gabinetes FOR ALL
  TO authenticated
  USING (get_user_role() = 'master')
  WITH CHECK (get_user_role() = 'master');

CREATE POLICY "Gabinetes: admin_principal pode atualizar"
  ON gabinetes FOR UPDATE
  TO authenticated
  USING (
    get_user_role() = 'admin_principal'
    AND id = get_user_gabinete_id()
  )
  WITH CHECK (
    get_user_role() = 'admin_principal'
    AND id = get_user_gabinete_id()
  );

-- Gabinetes: leitura pública (para portal de transparência)
CREATE POLICY "Gabinetes: leitura pública"
  ON gabinetes FOR SELECT
  TO anon
  USING (ativo = true);

-- === USUARIOS ===
CREATE POLICY "Usuários: master vê todos"
  ON usuarios FOR SELECT
  TO authenticated
  USING (get_user_role() = 'master');

CREATE POLICY "Usuários: admin vê do gabinete"
  ON usuarios FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    AND get_user_role() IN ('admin_principal', 'admin_gestor')
  );

CREATE POLICY "Usuários: vê próprio perfil"
  ON usuarios FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "Usuários: master pode tudo"
  ON usuarios FOR ALL
  TO authenticated
  USING (get_user_role() = 'master')
  WITH CHECK (get_user_role() = 'master');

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

-- === CATEGORIAS ===
CREATE POLICY "Categorias: leitura autenticados"
  ON categorias_demanda FOR SELECT
  TO authenticated
  USING (
    is_padrao = true
    OR gabinete_id = get_user_gabinete_id()
    OR get_user_role() = 'master'
  );

CREATE POLICY "Categorias: admin_principal gerencia"
  ON categorias_demanda FOR ALL
  TO authenticated
  USING (
    (get_user_role() = 'admin_principal' AND gabinete_id = get_user_gabinete_id())
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    (get_user_role() = 'admin_principal' AND gabinete_id = get_user_gabinete_id())
    OR get_user_role() = 'master'
  );

-- Categorias: leitura pública para portal
CREATE POLICY "Categorias: leitura pública"
  ON categorias_demanda FOR SELECT
  TO anon
  USING (is_padrao = true AND ativo = true);

-- === CIDADÃOS ===
CREATE POLICY "Cidadãos: acesso por gabinete"
  ON cidadaos FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    OR get_user_role() = 'master'
  );

CREATE POLICY "Cidadãos: assessor pode criar"
  ON cidadaos FOR INSERT
  TO authenticated
  WITH CHECK (
    gabinete_id = get_user_gabinete_id()
  );

CREATE POLICY "Cidadãos: admin pode gerenciar"
  ON cidadaos FOR ALL
  TO authenticated
  USING (
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  );

-- === DEMANDAS ===
CREATE POLICY "Demandas: assessor vê as próprias"
  ON demandas FOR SELECT
  TO authenticated
  USING (
    (assessor_id = auth.uid() AND get_user_role() = 'assessor')
    OR (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  );

CREATE POLICY "Demandas: assessor pode criar"
  ON demandas FOR INSERT
  TO authenticated
  WITH CHECK (
    assessor_id = auth.uid()
    AND gabinete_id = get_user_gabinete_id()
  );

CREATE POLICY "Demandas: admin pode atualizar"
  ON demandas FOR UPDATE
  TO authenticated
  USING (
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  )
  WITH CHECK (
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  );

-- Demandas: dados agregados públicos (para transparência)
CREATE POLICY "Demandas: leitura pública agregada"
  ON demandas FOR SELECT
  TO anon
  USING (true);

-- === HISTÓRICO STATUS ===
CREATE POLICY "Histórico: leitura por gabinete"
  ON historico_status FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM demandas d
      WHERE d.id = historico_status.demanda_id
      AND (
        (d.gabinete_id = get_user_gabinete_id())
        OR get_user_role() = 'master'
      )
    )
  );

CREATE POLICY "Histórico: admin pode criar"
  ON historico_status FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM demandas d
      WHERE d.id = historico_status.demanda_id
      AND (
        (d.gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
        OR get_user_role() = 'master'
      )
    )
  );

-- === SOLICITAÇÕES CIDADÃOS ===
CREATE POLICY "Solicitações: admin vê do gabinete"
  ON solicitacoes_cidadaos FOR SELECT
  TO authenticated
  USING (
    gabinete_id = get_user_gabinete_id()
    OR get_user_role() = 'master'
  );

CREATE POLICY "Solicitações: público pode criar"
  ON solicitacoes_cidadaos FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Solicitações: admin pode atualizar"
  ON solicitacoes_cidadaos FOR UPDATE
  TO authenticated
  USING (
    (gabinete_id = get_user_gabinete_id() AND get_user_role() IN ('admin_principal', 'admin_gestor'))
    OR get_user_role() = 'master'
  );

-- Solicitações: consulta pública por protocolo
CREATE POLICY "Solicitações: consulta pública por protocolo"
  ON solicitacoes_cidadaos FOR SELECT
  TO anon
  USING (true);

-- ============================================
-- 9. SEED — Categorias Padrão
-- ============================================
INSERT INTO categorias_demanda (nome, descricao, icone, is_padrao, ativo) VALUES
  ('Tapa-buraco / Pavimentação', 'Reparos em vias públicas e pavimentação', 'construction', true, true),
  ('Poda de árvore', 'Solicitação de poda ou remoção de árvores', 'tree-pine', true, true),
  ('Iluminação pública', 'Problemas com postes e iluminação de ruas', 'lamp', true, true),
  ('Limpeza urbana / Coleta de lixo', 'Limpeza de vias e coleta de resíduos', 'trash-2', true, true),
  ('Esgoto e drenagem', 'Problemas com esgoto, bueiros e drenagem', 'droplets', true, true),
  ('Calçada danificada', 'Reparos em calçadas e passeios públicos', 'alert-triangle', true, true),
  ('Sinalização de trânsito', 'Placas, semáforos e faixas de pedestres', 'triangle-alert', true, true),
  ('Manutenção de parques e praças', 'Conservação de áreas de lazer públicas', 'trees', true, true),
  ('Saúde (UBS, encaminhamentos)', 'Demandas relacionadas a saúde pública', 'heart-pulse', true, true),
  ('Educação (escolas, creches)', 'Demandas relacionadas a educação', 'graduation-cap', true, true),
  ('Segurança pública', 'Policiamento, iluminação de segurança', 'shield', true, true),
  ('Transporte público', 'Ônibus, linhas, horários e pontos de parada', 'bus', true, true),
  ('Meio ambiente', 'Preservação ambiental, poluição, nascentes', 'leaf', true, true),
  ('Assistência social', 'Programas sociais, CRAS, atendimento comunitário', 'users', true, true),
  ('Habitação', 'Moradia, regularização fundiária, programas habitacionais', 'home', true, true);

-- ============================================
-- 10. STORAGE BUCKETS (executar no painel do Supabase ou via API)
-- Nota: Esses comandos devem ser executados separadamente
-- ============================================

-- INSERT INTO storage.buckets (id, name, public) VALUES ('fotos-demandas', 'fotos-demandas', true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('logos-gabinetes', 'logos-gabinetes', true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('fotos-vereadores', 'fotos-vereadores', true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('pdfs-demandas', 'pdfs-demandas', false);

-- Storage policies (executar após criar os buckets):
-- CREATE POLICY "Fotos demandas: upload autenticado" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'fotos-demandas');
-- CREATE POLICY "Fotos demandas: leitura pública" ON storage.objects FOR SELECT TO public USING (bucket_id = 'fotos-demandas');
-- CREATE POLICY "Logos: upload por admin" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'logos-gabinetes');
-- CREATE POLICY "Logos: leitura pública" ON storage.objects FOR SELECT TO public USING (bucket_id = 'logos-gabinetes');
-- CREATE POLICY "Fotos vereadores: upload por admin" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'fotos-vereadores');
-- CREATE POLICY "Fotos vereadores: leitura pública" ON storage.objects FOR SELECT TO public USING (bucket_id = 'fotos-vereadores');
-- CREATE POLICY "PDFs: upload autenticado" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'pdfs-demandas');
-- CREATE POLICY "PDFs: leitura autenticada" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'pdfs-demandas');
