'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  Inbox,
  Clock,
  CheckCircle2,
  AlertCircle,
  MapPin,
  User,
  Search,
  Filter,
  Loader2,
  Calendar,
  FileText,
  Download,
  X,
  ChevronRight,
  Image as ImageIcon,
  Send,
  Phone,
  Briefcase,
  CheckCircle,
  Copy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface DemandaRow {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  descricao: string;
  encaminhado_para: string | null;
  providencias_tomadas: string | null;
  foto_url: string | null;
  pdf_url: string | null;
  docx_url: string | null;
  data_criacao: string;
  categoria: { nome: string; icone: string } | null;
  cidadao: {
    nome: string;
    bairro: string;
    rua: string;
    numero: string | null;
    telefone_celular: string | null;
    email: string | null;
    profissao: string | null;
    indicacao: string | null;
  } | null;
  assessor: { id: string; nome: string } | null;
}

export default function GestaoDemandasPage() {
  const [demandas, setDemandas] = useState<DemandaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'triagem' | 'tramitando' | 'finalizadas'>('triagem');
  
  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAssessor, setFilterAssessor] = useState('');
  const [assessoresList, setAssessoresList] = useState<{ id: string; nome: string }[]>([]);

  // Modais e Estados de Ação
  const [selectedDemanda, setSelectedDemanda] = useState<DemandaRow | null>(null);
  const [showOficioModal, setShowOficioModal] = useState(false);
  const [showFinalizarModal, setShowFinalizarModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  
  // Campos dos Modais
  const [oficioTarget, setOficioTarget] = useState('');
  const [oficioTargetOption, setOficioTargetOption] = useState('');
  const [oficioNum, setOficioNum] = useState('');
  const [oficioObs, setOficioObs] = useState('');
  const [expandMinuta, setExpandMinuta] = useState(false);
  const [finalizarStatus, setFinalizarStatus] = useState<'concluido' | 'arquivado'>('concluido');
  const [finalizarObs, setFinalizarObs] = useState('');

  const [savingAction, setSavingAction] = useState(false);
  const [toast, setToast] = useState('');
  
  // Dados do Gabinete e Parâmetros
  const [gabinete, setGabinete] = useState<any>(null);
  const [parametrosOficio, setParametrosOficio] = useState<any>(null);

  const supabase = useSupabase();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;
      const gid = userData.gabinete_id;

      // Carrega dados do gabinete
      const { data: gabData } = await supabase
        .from('gabinetes')
        .select('*, camara:camaras(cidade)')
        .eq('id', gid)
        .single();
      if (gabData) setGabinete(gabData);

      // Carrega parâmetros do ofício
      const { data: paramData } = await supabase
        .from('parametros_oficio')
        .select('*')
        .eq('gabinete_id', gid)
        .single();
      if (paramData) setParametrosOficio(paramData);

      // Carrega demandas
      const { data } = await supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, descricao, encaminhado_para, providencias_tomadas, foto_url, pdf_url, data_criacao, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro, rua, numero, telefone_celular, email, profissao, indicacao), assessor:usuarios!demandas_assessor_id_fkey(id, nome)'
        )
        .eq('gabinete_id', gid)
        .order('data_criacao', { ascending: false });

      setDemandas((data as unknown as DemandaRow[]) || []);

      // Carrega assessores para o filtro
      const { data: assessData } = await supabase
        .from('usuarios')
        .select('id, nome')
        .eq('gabinete_id', gid)
        .in('role', ['assessor', 'admin_gestor'])
        .eq('ativo', true)
        .order('nome');
      
      if (assessData) setAssessoresList(assessData);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  // ─── Ações de Alteração de Status ──────────────────────────────────────────
  
  // Encaminhar Demanda (Mandar Ofício)
  const handleMandarOficio = async () => {
    if (!selectedDemanda || !oficioTarget.trim()) {
      showToastMsg('Informe o órgão ou destino para onde a demanda será enviada.');
      return;
    }

    setSavingAction(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      // Atualiza demanda
      const { error: updateError } = await supabase
        .from('demandas')
        .update({
          status: 'encaminhado_prefeitura',
          encaminhado_para: oficioTarget.trim(),
        })
        .eq('id', selectedDemanda.id);

      if (updateError) throw updateError;

      // Cria histórico
      const obsFinal = `Ofício: ${oficioNum.trim() || 'Não informado'}\nDestinatário: ${oficioTarget.trim()}\nObs: ${oficioObs.trim() || 'Nenhuma'}`;
      const { error: insertError } = await supabase.from('historico_status').insert({
        demanda_id: selectedDemanda.id,
        status_anterior: selectedDemanda.status,
        status_novo: 'encaminhado_prefeitura',
        alterado_por: user.id,
        observacao: obsFinal,
      });

      if (insertError) throw insertError;

      setShowOficioModal(false);
      setOficioTarget('');
      setOficioNum('');
      setOficioObs('');
      setExpandMinuta(false);
      setSelectedDemanda(null);
      showToastMsg('Demanda encaminhada e Ofício registrado!');
      loadData();
    } catch (err) {
      console.error(err);
      showToastMsg('Erro ao encaminhar demanda.');
    } finally {
      setSavingAction(false);
    }
  };

  const getRenderedMinuta = (demanda: DemandaRow | null, targetOrgao: string) => {
    if (!demanda) return '';

    const defaultTemplate = `Ao Ilmo. Sr.(a) Secretário(a) da {{orgao}},

O Gabinete do {{cargo}} {{nome_vereador}} ({{partido}}), da Câmara Municipal de {{cidade}}, vem por meio deste solicitar providências quanto à seguinte demanda:

Categoria: {{categoria}}
Solicitante: {{nome_cidadao}}
Endereço: {{endereco}}
Telefone: {{telefone}}

Descrição da solicitação:
{{descricao}}

Providências já tomadas:
{{providencias}}

Atenciosamente,
Gabinete do {{cargo}} {{nome_vereador}}
Câmara Municipal de {{cidade}}

Demanda nº {{numero_demanda}} — {{data}}`;

    const template = parametrosOficio?.template_minuta || defaultTemplate;
    const nomeVereador = parametrosOficio?.nome_vereador_oficio || gabinete?.nome_vereador || '';
    const cargo = parametrosOficio?.cargo_oficio || 'Vereador';
    const partido = gabinete ? `${gabinete.partido || ''}${gabinete.numero_partido ? ` - ${gabinete.numero_partido}` : ''}` : '';
    const cidade = gabinete?.camara?.cidade || '';

    // Build endereço completo
    const endParts = [
      demanda.cidadao?.rua,
      demanda.cidadao?.numero,
      demanda.cidadao?.bairro,
    ].filter(Boolean);
    const endereco = endParts.join(', ');

    const telefone = demanda.cidadao?.telefone_celular || '—';

    const formatDateLocal = (dateStr: string) => {
      try {
        const d = new Date(dateStr);
        return d.toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        });
      } catch {
        return dateStr;
      }
    };

    return template
      .replace(/\{\{orgao\}\}/g, targetOrgao || '(Órgão não especificado)')
      .replace(/\{\{setor\}\}/g, '')
      .replace(/\{\{nome_cidadao\}\}/g, demanda.cidadao?.nome || '')
      .replace(/\{\{endereco\}\}/g, endereco)
      .replace(/\{\{telefone\}\}/g, telefone)
      .replace(/\{\{categoria\}\}/g, demanda.categoria?.nome || '')
      .replace(/\{\{descricao\}\}/g, demanda.descricao)
      .replace(/\{\{providencias\}\}/g, demanda.providencias_tomadas || 'Nenhuma até o momento.')
      .replace(/\{\{nome_vereador\}\}/g, nomeVereador)
      .replace(/\{\{nome_vereador_upper\}\}/g, nomeVereador.toUpperCase())
      .replace(/\{\{partido\}\}/g, partido)
      .replace(/\{\{cargo\}\}/g, cargo)
      .replace(/\{\{cargo_upper\}\}/g, cargo.toUpperCase())
      .replace(/\{\{numero_demanda\}\}/g, String(demanda.numero_sequencial).padStart(3, '0'))
      .replace(/\{\{data\}\}/g, formatDateLocal(demanda.data_criacao))
      .replace(/\{\{cidade\}\}/g, cidade);
  };

  // Finalizar/Arquivar Demanda
  const handleFinalizarDemanda = async () => {
    if (!selectedDemanda) return;

    setSavingAction(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      // Atualiza demanda
      const { error: updateError } = await supabase
        .from('demandas')
        .update({
          status: finalizarStatus,
          providencias_tomadas: finalizarObs.trim() || null,
        })
        .eq('id', selectedDemanda.id);

      if (updateError) throw updateError;

      // Cria histórico
      const { error: insertError } = await supabase.from('historico_status').insert({
        demanda_id: selectedDemanda.id,
        status_anterior: selectedDemanda.status,
        status_novo: finalizarStatus,
        alterado_por: user.id,
        observacao: finalizarObs.trim() || 'Finalização de demanda registrada.',
      });

      if (insertError) throw insertError;

      setShowFinalizarModal(false);
      setFinalizarObs('');
      setSelectedDemanda(null);
      showToastMsg(`Demanda ${finalizarStatus === 'concluido' ? 'concluída' : 'arquivada'} com sucesso!`);
      loadData();
    } catch (err) {
      console.error(err);
      showToastMsg('Erro ao finalizar demanda.');
    } finally {
      setSavingAction(false);
    }
  };

  // ─── Filtragem de Demandas na Tela ─────────────────────────────────────────
  const filteredDemandas = demandas.filter(d => {
    // Filtro por busca textual (nº ou texto)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const numMatch = d.numero_sequencial.toString() === searchQuery.trim();
      const textMatch = 
        d.descricao.toLowerCase().includes(q) ||
        (d.cidadao?.nome || '').toLowerCase().includes(q) ||
        (d.cidadao?.bairro || '').toLowerCase().includes(q);
      
      if (!numMatch && !textMatch) return false;
    }

    // Filtro por Assessor
    if (filterAssessor && d.assessor?.id !== filterAssessor) return false;

    // Filtro por Aba/Status
    if (activeTab === 'triagem') {
      return d.status === 'em_aberto';
    } else if (activeTab === 'tramitando') {
      return d.status === 'encaminhado_prefeitura' || d.status === 'em_andamento';
    } else {
      return d.status === 'concluido' || d.status === 'arquivado';
    }
  });

  // Contagem para badges de abas
  const countTriagem = demandas.filter(d => d.status === 'em_aberto').length;
  const countTramitando = demandas.filter(d => d.status === 'encaminhado_prefeitura' || d.status === 'em_andamento').length;
  const countFinalizadas = demandas.filter(d => d.status === 'concluido' || d.status === 'arquivado').length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Gestão de Demandas
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Triagem de solicitações recebidas, encaminhamento e controle de status.
          </p>
        </div>
      </div>

      {/* Filtros e Tabs */}
      <div className="space-y-4">
        {/* Filtros rápidos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fade-in">
          <div className="relative col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
            <input
              type="text"
              placeholder="Buscar por cidadão, bairro, descrição ou nº sequencial..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="dp-input pl-10"
            />
          </div>
          <div>
            <select
              value={filterAssessor}
              onChange={(e) => setFilterAssessor(e.target.value)}
              className="dp-input dp-select"
            >
              <option value="">Todos os assessores</option>
              {assessoresList.map(a => (
                <option key={a.id} value={a.id}>{a.nome}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Abas */}
        <div className="flex border-b border-gray-200" style={{ borderColor: '#E2E8F0' }}>
          <button
            onClick={() => setActiveTab('triagem')}
            className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'triagem'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
            style={activeTab === 'triagem' ? { borderColor: 'var(--gabinete-primary, #1A3C6B)', color: 'var(--gabinete-primary, #1A3C6B)' } : {}}
          >
            <Inbox className="w-4 h-4" />
            Triagem (Novas)
            {countTriagem > 0 && (
              <span className="ml-1 px-2 py-0.5 text-xs font-bold rounded-full bg-blue-100 text-blue-600"
                style={{ background: 'rgba(26,60,107,0.1)', color: 'var(--gabinete-primary, #1A3C6B)' }}>
                {countTriagem}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('tramitando')}
            className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'tramitando'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
            style={activeTab === 'tramitando' ? { borderColor: 'var(--gabinete-primary, #1A3C6B)', color: 'var(--gabinete-primary, #1A3C6B)' } : {}}
          >
            <Clock className="w-4 h-4" />
            Em Tramitação
            {countTramitando > 0 && (
              <span className="ml-1 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-100 text-amber-700">
                {countTramitando}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('finalizadas')}
            className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-all ${
              activeTab === 'finalizadas'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
            style={activeTab === 'finalizadas' ? { borderColor: 'var(--gabinete-primary, #1A3C6B)', color: 'var(--gabinete-primary, #1A3C6B)' } : {}}
          >
            <CheckCircle2 className="w-4 h-4" />
            Finalizadas
            {countFinalizadas > 0 && (
              <span className="ml-1 px-2 py-0.5 text-xs font-bold rounded-full bg-gray-100 text-gray-600">
                {countFinalizadas}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Lista de Demandas */}
      <div className="space-y-4 animate-fade-in-up">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : filteredDemandas.length === 0 ? (
          <div className="dp-card p-12 text-center">
            <Inbox className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm font-medium" style={{ color: '#64748B' }}>
              Nenhuma demanda nesta aba correspondente aos filtros.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredDemandas.map((d) => {
              const statusCfg = DEMANDA_STATUS_CONFIG[d.status];
              return (
                <div
                  key={d.id}
                  className="dp-card p-5 flex flex-col justify-between hover:shadow-md hover:scale-[1.01] transition-all cursor-pointer"
                  onClick={() => { setSelectedDemanda(d); setShowDetailModal(true); }}
                >
                  <div>
                    {/* Header do Card */}
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold" style={{ color: '#94A3B8' }}>
                          #{d.numero_sequencial}
                        </span>
                        <span className="dp-badge" style={{ background: statusCfg.bgColor, color: statusCfg.textColor }}>
                          {statusCfg.label}
                        </span>
                      </div>
                      <span className="text-xs" style={{ color: '#94A3B8' }}>
                        {new Date(d.data_criacao).toLocaleDateString('pt-BR')}
                      </span>
                    </div>

                    {/* Categoria e Bairro */}
                    <h3 className="font-bold text-sm" style={{ color: '#0F172A' }}>
                      {d.categoria?.nome || 'Sem Categoria'}
                    </h3>
                    
                    {d.cidadao && (
                      <p className="text-xs flex items-center gap-1 mt-1" style={{ color: '#475569' }}>
                        <MapPin className="w-3.5 h-3.5" />
                        {d.cidadao.bairro} • {d.cidadao.nome}
                      </p>
                    )}

                    {/* Descrição */}
                    <p className="text-xs mt-3 line-clamp-3 leading-relaxed" style={{ color: '#64748B' }}>
                      {d.descricao}
                    </p>

                    {d.encaminhado_para && (
                      <div className="mt-3 p-2 rounded bg-sky-50 text-[11px] font-semibold text-sky-700 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
                        Órgão: {d.encaminhado_para}
                      </div>
                    )}
                  </div>

                  {/* Ações Rápidas no Card */}
                  <div className="flex items-center justify-between border-t mt-4 pt-4" style={{ borderColor: '#F1F5F9' }}>
                    <span className="text-[11px]" style={{ color: '#94A3B8' }}>
                      Assessor: <strong className="font-semibold">{d.assessor?.nome || 'Não definido'}</strong>
                    </span>
                    
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {d.status === 'em_aberto' && (
                        <button
                          onClick={() => { setSelectedDemanda(d); setOficioTarget(''); setOficioTargetOption(''); setOficioNum(''); setOficioObs(''); setExpandMinuta(false); setShowOficioModal(true); }}
                          className="dp-btn dp-btn-primary dp-btn-sm text-xs py-1"
                        >
                          <Send className="w-3 h-3" /> Mandar Ofício
                        </button>
                      )}

                      {(d.status === 'encaminhado_prefeitura' || d.status === 'em_andamento') && (
                        <>
                          <button
                            onClick={() => { setSelectedDemanda(d); setFinalizarStatus('concluido'); setFinalizarObs(''); setShowFinalizarModal(true); }}
                            className="dp-btn dp-btn-secondary dp-btn-sm text-xs py-1 text-emerald-950"
                            style={{ background: '#D1FAE5', color: '#047857' }}
                          >
                            <CheckCircle2 className="w-3 h-3" /> Concluir
                          </button>
                          <button
                            onClick={() => { setSelectedDemanda(d); setFinalizarStatus('arquivado'); setFinalizarObs(''); setShowFinalizarModal(true); }}
                            className="dp-btn dp-btn-outline dp-btn-sm text-xs py-1"
                            style={{ color: '#EF4444', borderColor: '#FCA5A5' }}
                          >
                            <X className="w-3 h-3" /> Não Concluir
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── MODAL: MANDAR OFÍCIO ────────────────────────────────────────────── */}
      {showOficioModal && selectedDemanda && (
        <>
          <div className="dp-overlay" onClick={() => { setShowOficioModal(false); setExpandMinuta(false); }} />
          <div className="dp-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                Registrar Envio de Ofício
              </h3>
              <button onClick={() => { setShowOficioModal(false); setExpandMinuta(false); }} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="dp-label dp-label-required">Para onde está enviando?</label>
                <select
                  value={oficioTargetOption}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOficioTargetOption(val);
                    if (val !== 'outro') {
                      setOficioTarget(val);
                    } else {
                      setOficioTarget('');
                    }
                  }}
                  className="dp-input"
                  required
                >
                  <option value="">Selecione um órgão...</option>
                  <option value="SUDECAP">SUDECAP</option>
                  <option value="BHTrans">BHTrans</option>
                  <option value="Secretaria Municipal de Saúde">Secretaria Municipal de Saúde</option>
                  <option value="Secretaria Municipal de Educação">Secretaria Municipal de Educação</option>
                  <option value="SLU - Superintendência de Limpeza Urbana">SLU - Limpeza Urbana</option>
                  <option value="CEMIG">CEMIG</option>
                  <option value="COPASA">COPASA</option>
                  <option value="Regional Centro-Sul">Regional Centro-Sul</option>
                  <option value="Regional Barreiro">Regional Barreiro</option>
                  <option value="Regional Pampulha">Regional Pampulha</option>
                  <option value="Regional Venda Nova">Regional Venda Nova</option>
                  <option value="Regional Nordeste">Regional Nordeste</option>
                  <option value="Regional Noroeste">Regional Noroeste</option>
                  <option value="Regional Norte">Regional Norte</option>
                  <option value="Regional Oeste">Regional Oeste</option>
                  <option value="Regional Leste">Regional Leste</option>
                  <option value="Prefeitura Municipal de Belo Horizonte">Prefeitura Municipal</option>
                  <option value="outro">Outro (Digitar...)</option>
                </select>

                {oficioTargetOption === 'outro' && (
                  <input
                    type="text"
                    placeholder="Digite o nome do órgão ou destino..."
                    value={oficioTarget}
                    onChange={(e) => setOficioTarget(e.target.value)}
                    className="dp-input mt-2"
                    required
                  />
                )}
              </div>

              <div>
                <label className="dp-label">Número do Ofício (opcional)</label>
                <input
                  type="text"
                  placeholder="Ex: Ofício 145/2026"
                  value={oficioNum}
                  onChange={(e) => setOficioNum(e.target.value)}
                  className="dp-input"
                />
              </div>

              <div>
                <label className="dp-label">Observações do Envio (opcional)</label>
                <textarea
                  placeholder="Prazo informado, protocolo de recebimento, ponto de contato..."
                  value={oficioObs}
                  onChange={(e) => setOficioObs(e.target.value)}
                  className="dp-input"
                  rows={3}
                />
              </div>

              {/* Expandable Minuta Preview */}
              <div className="border rounded-lg overflow-hidden" style={{ borderColor: '#E2E8F0' }}>
                <button
                  type="button"
                  onClick={() => setExpandMinuta(!expandMinuta)}
                  className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 transition-colors text-xs font-semibold text-gray-700"
                >
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Visualizar Minuta do Ofício
                  </span>
                  {expandMinuta ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                </button>
                
                {expandMinuta && (
                  <div className="p-3 bg-white border-t" style={{ borderColor: '#E2E8F0' }}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] text-gray-400 font-medium">Você pode copiar o texto abaixo para enviar:</span>
                      <button
                        type="button"
                        onClick={() => {
                          const text = getRenderedMinuta(selectedDemanda, oficioTarget);
                          navigator.clipboard.writeText(text);
                          showToastMsg('Minuta copiada para a área de transferência!');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copiar Texto
                      </button>
                    </div>
                    <pre 
                      className="w-full p-2 bg-gray-50 rounded border text-[11px] text-gray-600 font-mono overflow-y-auto whitespace-pre-wrap max-h-48"
                      style={{ borderColor: '#E2E8F0' }}
                    >
                      {getRenderedMinuta(selectedDemanda, oficioTarget)}
                    </pre>
                    {selectedDemanda.docx_url && (
                      <div className="mt-2 pt-2 border-t text-[11px] text-gray-500 flex items-center justify-between" style={{ borderColor: '#F1F5F9' }}>
                        <span>Ou se preferir o arquivo formatado:</span>
                        <a
                          href={selectedDemanda.docx_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" /> Baixar Minuta (.docx)
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowOficioModal(false); setExpandMinuta(false); }}
                  className="dp-btn dp-btn-outline flex-1"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleMandarOficio}
                  className="dp-btn dp-btn-primary flex-1"
                  disabled={savingAction}
                >
                  {savingAction ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirmar Envio
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── MODAL: CONCLUIR / ARQUIVAR ───────────────────────────────────────── */}
      {showFinalizarModal && selectedDemanda && (
        <>
          <div className="dp-overlay" onClick={() => setShowFinalizarModal(false)} />
          <div className="dp-modal">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                Finalizar Demanda #{selectedDemanda.numero_sequencial}
              </h3>
              <button onClick={() => setShowFinalizarModal(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="dp-label">Como deseja finalizar?</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFinalizarStatus('concluido')}
                    className="p-3 rounded-lg border-2 text-center transition-all font-semibold"
                    style={{
                      borderColor: finalizarStatus === 'concluido' ? '#10B981' : '#E2E8F0',
                      background: finalizarStatus === 'concluido' ? '#D1FAE5' : 'white',
                      color: finalizarStatus === 'concluido' ? '#047857' : '#475569',
                    }}
                  >
                    Concluída com Sucesso
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinalizarStatus('arquivado')}
                    className="p-3 rounded-lg border-2 text-center transition-all font-semibold"
                    style={{
                      borderColor: finalizarStatus === 'arquivado' ? '#EF4444' : '#E2E8F0',
                      background: finalizarStatus === 'arquivado' ? '#FEE2E2' : 'white',
                      color: finalizarStatus === 'arquivado' ? '#991B1B' : '#475569',
                    }}
                  >
                    Não Concluída (Arquivar)
                  </button>
                </div>
              </div>

              <div>
                <label className="dp-label">Providências Tomadas / Observações finais</label>
                <textarea
                  placeholder="Descreva o desfecho da demanda, resposta da prefeitura, motivo de cancelamento..."
                  value={finalizarObs}
                  onChange={(e) => setFinalizarObs(e.target.value)}
                  className="dp-input"
                  rows={4}
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFinalizarModal(false)}
                  className="dp-btn dp-btn-outline flex-1"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleFinalizarDemanda}
                  className="dp-btn dp-btn-primary flex-1"
                  style={finalizarStatus === 'concluido' ? { background: '#10B981' } : { background: '#EF4444' }}
                  disabled={savingAction}
                >
                  {savingAction ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirmar Encerramento
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ─── MODAL: DETALHES COMPLETOS DA DEMANDA ───────────────────────────────── */}
      {showDetailModal && selectedDemanda && (
        <>
          <div className="dp-overlay" onClick={() => setShowDetailModal(false)} />
          <div className="dp-modal" style={{ maxWidth: '640px' }}>
            <div className="flex items-center justify-between border-b pb-4 mb-4" style={{ borderColor: '#E2E8F0' }}>
              <div className="flex items-center gap-3">
                <span className="text-lg font-bold" style={{ color: '#0F172A' }}>
                  Demanda #{selectedDemanda.numero_sequencial}
                </span>
                <span
                  className="dp-badge"
                  style={{
                    background: DEMANDA_STATUS_CONFIG[selectedDemanda.status].bgColor,
                    color: DEMANDA_STATUS_CONFIG[selectedDemanda.status].textColor,
                  }}
                >
                  {DEMANDA_STATUS_CONFIG[selectedDemanda.status].label}
                </span>
              </div>
              <button onClick={() => setShowDetailModal(false)} className="p-1 rounded hover:bg-gray-100">
                <X className="w-5 h-5" style={{ color: '#64748B' }} />
              </button>
            </div>

            <div className="space-y-5 text-sm">
              {/* Informações da criação */}
              <div className="grid grid-cols-2 gap-3 text-xs" style={{ color: '#64748B' }}>
                <p><strong>Registrado em:</strong> {new Date(selectedDemanda.data_criacao).toLocaleString('pt-BR')}</p>
                <p><strong>Assessor:</strong> {selectedDemanda.assessor?.nome}</p>
              </div>

              {/* Dados do Cidadão */}
              {selectedDemanda.cidadao && (
                <div className="p-4 rounded-xl border" style={{ borderColor: '#E2E8F0', background: '#F8FAFC' }}>
                  <h4 className="font-bold text-xs uppercase tracking-wider mb-2" style={{ color: '#475569' }}>
                    Dados do Cidadão
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <p><strong>Nome:</strong> {selectedDemanda.cidadao.nome}</p>
                    <p><strong>Bairro:</strong> {selectedDemanda.cidadao.bairro}</p>
                    <p className="sm:col-span-2">
                      <strong>Endereço:</strong> {selectedDemanda.cidadao.rua}
                      {selectedDemanda.cidadao.numero ? `, Nº ${selectedDemanda.cidadao.numero}` : ''}
                    </p>
                    {selectedDemanda.cidadao.telefone_celular && (
                      <p className="flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-gray-400" /> {selectedDemanda.cidadao.telefone_celular}
                      </p>
                    )}
                    {selectedDemanda.cidadao.email && (
                      <p className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-gray-400" /> {selectedDemanda.cidadao.email}
                      </p>
                    )}
                    {selectedDemanda.cidadao.profissao && (
                      <p className="flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5 text-gray-400" /> {selectedDemanda.cidadao.profissao}
                      </p>
                    )}
                    {selectedDemanda.cidadao.indicacao && (
                      <p className="sm:col-span-2"><strong>Indicação:</strong> {selectedDemanda.cidadao.indicacao}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Descrição e categoria */}
              <div>
                <h4 className="font-bold text-xs uppercase tracking-wider mb-1" style={{ color: '#475569' }}>
                  Categoria: <span style={{ color: 'var(--gabinete-primary, #1A3C6B)' }}>{selectedDemanda.categoria?.nome}</span>
                </h4>
                <p className="text-gray-700 whitespace-pre-wrap leading-relaxed mt-2 p-3 rounded-lg border" style={{ borderColor: '#F1F5F9' }}>
                  {selectedDemanda.descricao}
                </p>
              </div>

              {/* Encaminhamentos */}
              {selectedDemanda.encaminhado_para && (
                <div className="p-3 rounded-lg" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
                  <p className="text-xs font-semibold text-sky-700">Encaminhado Para:</p>
                  <p className="text-sm font-bold text-sky-950 mt-0.5">{selectedDemanda.encaminhado_para}</p>
                </div>
              )}

              {/* Providências */}
              {selectedDemanda.providencias_tomadas && (
                <div className="p-3 rounded-lg" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                  <p className="text-xs font-semibold text-emerald-700">Providências Tomadas / Resolução:</p>
                  <p className="text-xs text-emerald-950 mt-1 whitespace-pre-wrap">{selectedDemanda.providencias_tomadas}</p>
                </div>
              )}

              {/* Foto registrada */}
              {selectedDemanda.foto_url && (
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider mb-2" style={{ color: '#475569' }}>
                    Foto Registrada
                  </h4>
                  <img
                    src={selectedDemanda.foto_url}
                    alt="Foto registrada"
                    className="max-h-60 rounded-lg border object-cover mx-auto"
                    style={{ borderColor: '#E2E8F0' }}
                  />
                </div>
              )}

              {/* Links de Documentos */}
              <div className="flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: '#E2E8F0' }}>
                {selectedDemanda.pdf_url && (
                  <a
                    href={selectedDemanda.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-btn dp-btn-outline dp-btn-sm text-xs"
                  >
                    <FileText className="w-3.5 h-3.5" /> Ficha PDF
                  </a>
                )}
                {selectedDemanda.docx_url && (
                  <a
                    href={selectedDemanda.docx_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dp-btn dp-btn-outline dp-btn-sm text-xs"
                  >
                    <Download className="w-3.5 h-3.5" /> Baixar Minuta (.docx)
                  </a>
                )}
                
                <Link
                  href={`/admin/demandas/${selectedDemanda.id}`}
                  className="dp-btn dp-btn-ghost dp-btn-sm text-xs text-blue-600 hover:underline ml-auto"
                >
                  Página de Detalhes Completa →
                </Link>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="dp-toast">
          <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </div>
  );
}
