// Shared types for the DemandaPro application

// ============================================
// Enums
// ============================================

export type UserRole = 'master' | 'admin_principal' | 'admin_gestor' | 'assessor';

export type DemandaStatus =
  | 'em_aberto'
  | 'encaminhado_prefeitura'
  | 'em_andamento'
  | 'concluido'
  | 'arquivado';

export type SolicitacaoStatus =
  | 'aguardando_triagem'
  | 'aceita'
  | 'em_andamento'
  | 'concluida'
  | 'arquivada';

// ============================================
// Database Models
// ============================================

export interface Camara {
  id: string;
  nome: string;
  cidade: string;
  estado: string;
  ativo: boolean;
  created_at: string;
}

export interface Gabinete {
  id: string;
  nome_vereador: string;
  partido: string;
  numero_partido: string;
  foto_vereador_url: string | null;
  logo_url: string | null;
  cor_primaria: string;
  cor_secundaria: string;
  email_gabinete: string;
  ativo: boolean;
  camara_id: string;
  created_at: string;
  updated_at: string;
  // Relations
  camara?: Camara;
}

export interface Usuario {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  role: UserRole;
  gabinete_id: string | null;
  pode_registrar_demandas: boolean;
  /** Array de perfis ativos: 'master' | 'chefe' | 'assessor_int' | 'assessor_ext' */
  perfis: string[];
  ativo: boolean;
  ultimo_login: string | null;
  created_at: string;
  // Relations
  gabinete?: Gabinete;
}

export interface CategoriaDemanda {
  id: string;
  nome: string;
  descricao: string | null;
  icone: string;
  is_padrao: boolean;
  gabinete_id: string | null;
  ativo: boolean;
  created_at: string;
}

export interface Cidadao {
  id: string;
  gabinete_id: string;
  nome: string;
  data_nascimento: string | null;
  rua: string;
  numero: string | null;
  bairro: string;
  cep: string | null;
  cidade: string;
  estado: string;
  telefone_comercial: string | null;
  telefone_celular: string | null;
  email: string | null;
  profissao: string | null;
  indicacao: string | null;
  created_at: string;
  updated_at: string;
}

export interface Demanda {
  id: string;
  numero_sequencial: number;
  gabinete_id: string;
  assessor_id: string;
  cidadao_id: string;
  categoria_id: string;
  encaminhado_para: string | null;
  descricao: string;
  providencias_tomadas: string | null;
  foto_url: string | null;
  status: DemandaStatus;
  pdf_url: string | null;
  docx_url: string | null;
  snapshot_oficio: SnapshotOficio | null;
  data_criacao: string;
  updated_at: string;
  // Relations
  assessor?: Usuario;
  cidadao?: Cidadao;
  categoria?: CategoriaDemanda;
  gabinete?: Gabinete;
  historico?: HistoricoStatus[];
}

// ============================================
// Parâmetros do Ofício
// ============================================

export interface OrgaoPrefeitura {
  nome: string;    // Ex: "Superintendência de Desenvolvimento da Capital"
  sigla: string;   // Ex: "SUDECAP"
  setor?: string;  // Ex: "Diretoria de Manutenção"
}

export interface ParametrosOficio {
  id: string;
  gabinete_id: string;
  email_minuta: string | null;
  emails_copia: string[];
  nome_vereador_oficio: string | null;
  cargo_oficio: string;
  orgaos_prefeitura: OrgaoPrefeitura[];
  template_minuta: string;
  created_at: string;
  updated_at: string;
}

// Snapshot gravado em cada demanda (imutável após criação)
export interface SnapshotOficio {
  template_usado: string;
  nome_vereador: string;
  cargo: string;
  partido: string;
  orgao_destinatario: string;
  email_enviado_para: string;
  data_geracao: string;
}

export interface HistoricoStatus {
  id: string;
  demanda_id: string;
  status_anterior: string | null;
  status_novo: string;
  alterado_por: string;
  observacao: string | null;
  created_at: string;
  // Relations
  usuario?: Usuario;
}

export interface SolicitacaoCidadao {
  id: string;
  protocolo: string;
  gabinete_id: string;
  nome_cidadao: string;
  telefone: string | null;
  email: string | null;
  endereco: string;
  descricao: string;
  foto_url: string | null;
  quer_notificacao: boolean;
  status: SolicitacaoStatus;
  demanda_id: string | null;
  avaliado_por: string | null;
  observacao_admin: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// UI / Helper Types
// ============================================

export interface StatusConfig {
  label: string;
  color: string;
  bgColor: string;
  textColor: string;
}

export const DEMANDA_STATUS_CONFIG: Record<DemandaStatus, StatusConfig> = {
  em_aberto: {
    label: 'Em Aberto',
    color: '#6B7280',
    bgColor: '#F3F4F6',
    textColor: '#4B5563',
  },
  encaminhado_prefeitura: {
    label: 'Encaminhado à Prefeitura',
    color: '#3B82F6',
    bgColor: '#DBEAFE',
    textColor: '#1D4ED8',
  },
  em_andamento: {
    label: 'Em Andamento',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    textColor: '#B45309',
  },
  concluido: {
    label: 'Concluído',
    color: '#10B981',
    bgColor: '#D1FAE5',
    textColor: '#047857',
  },
  arquivado: {
    label: 'Arquivado',
    color: '#9CA3AF',
    bgColor: '#F3F4F6',
    textColor: '#9CA3AF',
  },
};

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  master: 'Master',
  admin_principal: 'Admin Principal',
  admin_gestor: 'Admin Gestor',
  assessor: 'Assessor',
};
