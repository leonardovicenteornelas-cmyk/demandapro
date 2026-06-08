'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  ArrowLeft,
  Download,
  Clock,
  MapPin,
  User,
  Phone,
  Mail,
  Briefcase,
  Calendar,
  Loader2,
  CheckCircle,
  X,
  FileText,
  Image as ImageIcon,
} from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface DemandaDetail {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  descricao: string;
  encaminhado_para: string | null;
  providencias_tomadas: string | null;
  foto_url: string | null;
  pdf_url: string | null;
  data_criacao: string;
  categoria: { nome: string; icone: string } | null;
  cidadao: {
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
  } | null;
  assessor: { nome: string } | null;
}

interface HistoricoItem {
  id: string;
  status_anterior: string | null;
  status_novo: string;
  observacao: string | null;
  created_at: string;
  usuario: { nome: string } | null;
}

const STATUS_OPTIONS: DemandaStatus[] = [
  'em_aberto',
  'encaminhado_prefeitura',
  'em_andamento',
  'concluido',
  'arquivado',
];

export default function DemandaDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [demanda, setDemanda] = useState<DemandaDetail | null>(null);
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [newStatus, setNewStatus] = useState<DemandaStatus>('em_aberto');
  const [observacao, setObservacao] = useState('');
  const [encaminhadoPara, setEncaminhadoPara] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [toast, setToast] = useState('');

  const supabase = useSupabase();

  const loadData = useCallback(async () => {
    try {
      const { data: d } = await supabase
        .from('demandas')
        .select(
          '*, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(*), assessor:usuarios!demandas_assessor_id_fkey(nome)'
        )
        .eq('id', id)
        .single();

      setDemanda(d as unknown as DemandaDetail);

      const { data: h } = await supabase
        .from('historico_status')
        .select('*, usuario:usuarios!historico_status_alterado_por_fkey(nome)')
        .eq('demanda_id', id)
        .order('created_at', { ascending: false });

      setHistorico((h as unknown as HistoricoItem[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase, id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Whether the new status requires an "encaminhado para" field
  const needsEncaminhamento = ['encaminhado_prefeitura', 'em_andamento'].includes(newStatus);

  const handleStatusChange = async () => {
    if (!demanda) return;

    // Validate encaminhamento
    if (needsEncaminhamento && !encaminhadoPara.trim()) {
      setToast('Informe para onde a demanda está sendo encaminhada.');
      setTimeout(() => setToast(''), 3000);
      return;
    }

    setSavingStatus(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Build update payload
      const updatePayload: Record<string, unknown> = { status: newStatus };
      if (needsEncaminhamento && encaminhadoPara.trim()) {
        updatePayload.encaminhado_para = encaminhadoPara.trim();
      }

      await supabase
        .from('demandas')
        .update(updatePayload)
        .eq('id', demanda.id);

      // Build observation text
      let obsText = observacao.trim() || null;
      if (needsEncaminhamento && encaminhadoPara.trim()) {
        const encText = `Encaminhado para: ${encaminhadoPara.trim()}`;
        obsText = obsText ? `${encText}\n${obsText}` : encText;
      }

      await supabase.from('historico_status').insert({
        demanda_id: demanda.id,
        status_anterior: demanda.status,
        status_novo: newStatus,
        alterado_por: user.id,
        observacao: obsText,
      });

      setShowStatusModal(false);
      setObservacao('');
      setEncaminhadoPara('');
      setToast('Status atualizado!');
      loadData();
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      setToast(`Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`);
    } finally {
      setSavingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  if (!demanda) {
    return (
      <div className="text-center py-20">
        <FileText className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
        <p style={{ color: '#64748B' }}>Demanda não encontrada.</p>
        <Link href="/admin/demandas" className="dp-btn dp-btn-primary dp-btn-sm mt-4 inline-flex">
          Voltar
        </Link>
      </div>
    );
  }

  const statusCfg = DEMANDA_STATUS_CONFIG[demanda.status];
  const c = demanda.cidadao;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div className="flex items-center gap-3">
          <Link href="/admin/demandas" className="p-2 rounded-lg hover:bg-gray-100">
            <ArrowLeft className="w-5 h-5" style={{ color: '#64748B' }} />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>
                Demanda #{demanda.numero_sequencial}
              </h1>
              <span className="dp-badge" style={{ background: statusCfg.bgColor, color: statusCfg.textColor }}>
                {statusCfg.label}
              </span>
            </div>
            <p className="text-sm mt-0.5" style={{ color: '#64748B' }}>
              {demanda.categoria?.nome} • {new Date(demanda.data_criacao).toLocaleString('pt-BR')}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setNewStatus(demanda.status); setEncaminhadoPara(demanda.encaminhado_para || ''); setShowStatusModal(true); }}
            className="dp-btn dp-btn-primary dp-btn-sm"
          >
            Alterar Status
          </button>
          {demanda.pdf_url && (
            <a href={demanda.pdf_url} target="_blank" rel="noopener noreferrer"
              className="dp-btn dp-btn-outline dp-btn-sm">
              <Download className="w-4 h-4" /> PDF
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Dados do Cidadão */}
          <div className="dp-card p-6 animate-fade-in-up">
            <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
              <User className="w-4 h-4" style={{ color: '#64748B' }} />
              Dados do Cidadão
            </h2>
            {c && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Nome</p>
                  <p className="font-medium" style={{ color: '#0F172A' }}>{c.nome}</p>
                </div>
                {c.data_nascimento && (
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Nascimento</p>
                    <p style={{ color: '#475569' }}>
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {new Date(c.data_nascimento).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Endereço</p>
                  <p style={{ color: '#475569' }}>
                    <MapPin className="w-3 h-3 inline mr-1" />
                    {c.rua}{c.numero ? `, ${c.numero}` : ''} — {c.bairro}
                    {c.cep ? ` | CEP: ${c.cep}` : ''} | {c.cidade}/{c.estado}
                  </p>
                </div>
                {c.telefone_celular && (
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Celular</p>
                    <p style={{ color: '#475569' }}><Phone className="w-3 h-3 inline mr-1" />{c.telefone_celular}</p>
                  </div>
                )}
                {c.telefone_comercial && (
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Tel. Comercial</p>
                    <p style={{ color: '#475569' }}><Phone className="w-3 h-3 inline mr-1" />{c.telefone_comercial}</p>
                  </div>
                )}
                {c.email && (
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>E-mail</p>
                    <p style={{ color: '#475569' }}><Mail className="w-3 h-3 inline mr-1" />{c.email}</p>
                  </div>
                )}
                {c.profissao && (
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Profissão</p>
                    <p style={{ color: '#475569' }}><Briefcase className="w-3 h-3 inline mr-1" />{c.profissao}</p>
                  </div>
                )}
                {c.indicacao && (
                  <div className="sm:col-span-2">
                    <p className="text-xs font-medium" style={{ color: '#94A3B8' }}>Indicação</p>
                    <p style={{ color: '#475569' }}>{c.indicacao}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Descrição */}
          <div className="dp-card p-6 animate-fade-in-up stagger-1">
            <h2 className="text-base font-semibold mb-3" style={{ color: '#0F172A' }}>
              Descrição da Solicitação
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#475569' }}>
              {demanda.descricao}
            </p>

            {demanda.encaminhado_para && (
              <div className="mt-4 p-3 rounded-lg" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
                <p className="text-xs font-medium" style={{ color: '#0369A1' }}>Encaminhado para</p>
                <p className="text-sm font-medium" style={{ color: '#0C4A6E' }}>{demanda.encaminhado_para}</p>
              </div>
            )}

            {demanda.providencias_tomadas && (
              <div className="mt-4 p-3 rounded-lg" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                <p className="text-xs font-medium" style={{ color: '#166534' }}>Providências tomadas</p>
                <p className="text-sm whitespace-pre-wrap" style={{ color: '#15803D' }}>
                  {demanda.providencias_tomadas}
                </p>
              </div>
            )}
          </div>

          {/* Foto */}
          {demanda.foto_url && (
            <div className="dp-card p-6 animate-fade-in-up stagger-2">
              <h2 className="text-base font-semibold mb-3 flex items-center gap-2" style={{ color: '#0F172A' }}>
                <ImageIcon className="w-4 h-4" style={{ color: '#64748B' }} />
                Foto Registrada
              </h2>
              <img
                src={demanda.foto_url}
                alt="Foto da demanda"
                className="max-w-full rounded-lg border"
                style={{ borderColor: '#E2E8F0' }}
              />
            </div>
          )}
        </div>

        {/* Sidebar — Histórico */}
        <div className="space-y-6">
          {/* Info */}
          <div className="dp-card p-6 animate-fade-in-up stagger-1">
            <h3 className="text-sm font-semibold mb-3" style={{ color: '#0F172A' }}>Informações</h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Assessor</p>
                <p className="font-medium" style={{ color: '#0F172A' }}>{demanda.assessor?.nome}</p>
              </div>
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Data de criação</p>
                <p style={{ color: '#475569' }}>
                  {new Date(demanda.data_criacao).toLocaleString('pt-BR')}
                </p>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div className="dp-card p-6 animate-fade-in-up stagger-2">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
              <Clock className="w-4 h-4" style={{ color: '#64748B' }} />
              Histórico de Status
            </h3>

            {historico.length === 0 ? (
              <p className="text-xs text-center py-4" style={{ color: '#94A3B8' }}>
                Sem alterações de status.
              </p>
            ) : (
              <div className="space-y-4">
                {historico.map((h) => {
                  const cfg = DEMANDA_STATUS_CONFIG[h.status_novo as DemandaStatus];
                  return (
                    <div key={h.id} className="relative pl-6">
                      <div
                        className="absolute left-0 top-1 w-3 h-3 rounded-full"
                        style={{ background: cfg?.color || '#94A3B8' }}
                      />
                      <div
                        className="absolute left-[5px] top-4 bottom-0 w-0.5"
                        style={{ background: '#E2E8F0' }}
                      />
                      <div>
                        <span className="dp-badge text-[10px]"
                          style={{ background: cfg?.bgColor, color: cfg?.textColor }}>
                          {cfg?.label || h.status_novo}
                        </span>
                        {h.observacao && (
                          <p className="text-xs mt-1" style={{ color: '#475569' }}>
                            {h.observacao}
                          </p>
                        )}
                        <p className="text-[10px] mt-1" style={{ color: '#94A3B8' }}>
                          {h.usuario?.nome} • {new Date(h.created_at).toLocaleString('pt-BR')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status change modal */}
      {showStatusModal && (
        <>
          <div className="dp-overlay" onClick={() => setShowStatusModal(false)} />
          <div className="dp-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                Alterar Status
              </h3>
              <button onClick={() => setShowStatusModal(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="dp-label dp-label-required">Novo status</label>
                <div className="space-y-2">
                  {STATUS_OPTIONS.map((s) => {
                    const cfg = DEMANDA_STATUS_CONFIG[s];
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setNewStatus(s)}
                        className="w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-all"
                        style={{
                          borderColor: newStatus === s ? cfg.color : '#E2E8F0',
                          background: newStatus === s ? cfg.bgColor : 'white',
                        }}
                      >
                        <div className="w-3 h-3 rounded-full" style={{ background: cfg.color }} />
                        <span className="text-sm font-medium" style={{
                          color: newStatus === s ? cfg.textColor : '#475569'
                        }}>
                          {cfg.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Encaminhado para — shown when forwarding */}
              {needsEncaminhamento && (
                <div className="animate-fade-in">
                  <label htmlFor="enc-para" className="dp-label dp-label-required">Encaminhado para</label>
                  <input
                    id="enc-para"
                    type="text"
                    value={encaminhadoPara}
                    onChange={(e) => setEncaminhadoPara(e.target.value)}
                    className="dp-input"
                    placeholder="Ex: SUDECAP, BHTrans, Secretaria de Saúde..."
                    list="enc-sugestoes"
                  />
                  <datalist id="enc-sugestoes">
                    <option value="SUDECAP" />
                    <option value="BHTrans" />
                    <option value="Secretaria Municipal de Saúde" />
                    <option value="Secretaria Municipal de Educação" />
                    <option value="SLU - Superintendência de Limpeza Urbana" />
                    <option value="CEMIG" />
                    <option value="COPASA" />
                    <option value="Regional Barreiro" />
                    <option value="Regional Pampulha" />
                    <option value="Regional Venda Nova" />
                    <option value="Regional Centro-Sul" />
                    <option value="Regional Nordeste" />
                    <option value="Regional Noroeste" />
                    <option value="Regional Norte" />
                    <option value="Regional Oeste" />
                    <option value="Regional Leste" />
                    <option value="Prefeitura Municipal de Belo Horizonte" />
                  </datalist>
                  <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                    {newStatus === 'encaminhado_prefeitura'
                      ? 'Informe o órgão da prefeitura que receberá esta demanda.'
                      : 'Informe o responsável pela execução desta demanda.'}
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="obs-status" className="dp-label">Observação {needsEncaminhamento ? '(opcional)' : '(opcional)'}</label>
                <textarea
                  id="obs-status"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className="dp-input"
                  rows={3}
                  placeholder={needsEncaminhamento
                    ? 'Nº do ofício, prazo, referência...'
                    : 'Adicione uma observação...'}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowStatusModal(false)} className="dp-btn dp-btn-outline flex-1">
                  Cancelar
                </button>
                <button onClick={handleStatusChange} className="dp-btn dp-btn-primary flex-1" disabled={savingStatus}>
                  {savingStatus ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirmar
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </div>
  );
}
