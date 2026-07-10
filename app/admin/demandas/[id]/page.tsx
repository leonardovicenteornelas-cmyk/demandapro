'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { updateDemandaAndCidadao } from '@/lib/actions';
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
  Copy,
  ChevronDown,
  ChevronUp,
  Edit,
  Save,
  CheckCircle2,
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
  docx_url: string | null;
  snapshot_oficio: any;
  data_criacao: string;
  categoria_id: string;
  cidadao_id: string | null;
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
  const router = useRouter();
  const id = params.id as string;

  const [demanda, setDemanda] = useState<DemandaDetail | null>(null);
  const [historico, setHistorico] = useState<HistoricoItem[]>([]);
  const [categorias, setCategorias] = useState<{ id: string; nome: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [newStatus, setNewStatus] = useState<DemandaStatus>('em_aberto');
  const [observacao, setObservacao] = useState('');
  const [encaminhadoPara, setEncaminhadoPara] = useState('');
  const [encaminhadoOption, setEncaminhadoOption] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [toast, setToast] = useState('');

  // Edit Mode states
  const [isEditing, setIsEditing] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);

  // Editable fields for citizen
  const [editNome, setEditNome] = useState('');
  const [editDataNascimento, setEditDataNascimento] = useState('');
  const [editRua, setEditRua] = useState('');
  const [editNumero, setEditNumero] = useState('');
  const [editBairro, setEditBairro] = useState('');
  const [editCep, setEditCep] = useState('');
  const [editCidade, setEditCidade] = useState('');
  const [editEstado, setEditEstado] = useState('');
  const [editTelCelular, setEditTelCelular] = useState('');
  const [editTelComercial, setEditTelComercial] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editProfissao, setEditProfissao] = useState('');
  const [editIndicacao, setEditIndicacao] = useState('');

  // Editable fields for demand
  const [editDescricao, setEditDescricao] = useState('');
  const [editProvidencias, setEditProvidencias] = useState('');
  const [editCategoriaId, setEditCategoriaId] = useState('');

  // Gabinete e Parâmetros
  const [gabinete, setGabinete] = useState<any>(null);
  const [parametrosOficio, setParametrosOficio] = useState<any>(null);
  const [minutaText, setMinutaText] = useState('');
  const [showMinutaSection, setShowMinutaSection] = useState(false);
  const [savingMinuta, setSavingMinuta] = useState(false);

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

      if (!d) return;
      setDemanda(d as unknown as DemandaDetail);

      // Initialize edit fields
      setEditNome(d.cidadao?.nome || '');
      setEditDataNascimento(d.cidadao?.data_nascimento || '');
      setEditRua(d.cidadao?.rua || '');
      setEditNumero(d.cidadao?.numero || '');
      setEditBairro(d.cidadao?.bairro || '');
      setEditCep(d.cidadao?.cep || '');
      setEditCidade(d.cidadao?.cidade || '');
      setEditEstado(d.cidadao?.estado || 'MG');
      setEditTelCelular(d.cidadao?.telefone_celular || '');
      setEditTelComercial(d.cidadao?.telefone_comercial || '');
      setEditEmail(d.cidadao?.email || '');
      setEditProfissao(d.cidadao?.profissao || '');
      setEditIndicacao(d.cidadao?.indicacao || '');
      setEditDescricao(d.descricao || '');
      setEditProvidencias(d.providencias_tomadas || '');
      setEditCategoriaId(d.categoria_id || '');

      const { data: h } = await supabase
        .from('historico_status')
        .select('*, usuario:usuarios!historico_status_alterado_por_fkey(nome)')
        .eq('demanda_id', id)
        .order('created_at', { ascending: false });

      setHistorico((h as unknown as HistoricoItem[]) || []);

      // Carrega informações do gabinete e parâmetros do ofício
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: userData } = await supabase
          .from('usuarios')
          .select('gabinete_id')
          .eq('id', user.id)
          .single();

        if (userData?.gabinete_id) {
          const gid = userData.gabinete_id;

          // Carrega categorias do gabinete para a edição
          const { data: cats } = await supabase
            .from('categorias_demanda')
            .select('id, nome')
            .eq('gabinete_id', gid)
            .eq('ativo', true)
            .order('nome');
          setCategorias(cats || []);

          const { data: gabData } = await supabase
            .from('gabinetes')
            .select('*, camara:camaras(cidade)')
            .eq('id', gid)
            .single();
          if (gabData) {
            setGabinete(gabData);
          }

          const { data: paramData } = await supabase
            .from('parametros_oficio')
            .select('*')
            .eq('gabinete_id', gid)
            .single();
          if (paramData) {
            setParametrosOficio(paramData);
          }
        }
      }

      // Se já houver minuta customizada na demanda, exibe a seção correspondente
      const customMinuta = d.snapshot_oficio?.minuta_customizada;
      if (customMinuta) {
        setMinutaText(customMinuta);
        setShowMinutaSection(true);
      } else {
        setMinutaText('');
        setShowMinutaSection(false);
      }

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

      const { error: updateError } = await supabase
        .from('demandas')
        .update(updatePayload)
        .eq('id', demanda.id);

      if (updateError) throw updateError;

      // Build observation text
      let obsText = observacao.trim() || null;
      if (needsEncaminhamento && encaminhadoPara.trim()) {
        const encText = `Encaminhado para: ${encaminhadoPara.trim()}`;
        obsText = obsText ? `${encText}\n${obsText}` : encText;
      }

      const { error: insertError } = await supabase.from('historico_status').insert({
        demanda_id: demanda.id,
        status_anterior: demanda.status,
        status_novo: newStatus,
        alterado_por: user.id,
        observacao: obsText,
      });

      if (insertError) throw insertError;

      setShowStatusModal(false);
      setObservacao('');
      setEncaminhadoPara('');
      setToast('Status atualizado com sucesso!');
      loadData();
      setTimeout(() => setToast(''), 3000);
    } catch (err: any) {
      const errMsg = err?.message || (typeof err === 'string' ? err : 'Desconhecido');
      setToast(`Erro: ${errMsg}`);
      setTimeout(() => setToast(''), 4000);
    } finally {
      setSavingStatus(false);
    }
  };

  const getRenderedMinuta = (dem: DemandaDetail | null, targetOrgao: string) => {
    if (!dem) return '';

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
      dem.cidadao?.rua,
      dem.cidadao?.numero,
      dem.cidadao?.bairro,
    ].filter(Boolean);
    const endereco = endParts.join(', ');

    const telefone = dem.cidadao?.telefone_celular || '—';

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
      .replace(/\{\{nome_cidadao\}\}/g, dem.cidadao?.nome || '')
      .replace(/\{\{endereco\}\}/g, endereco)
      .replace(/\{\{telefone\}\}/g, telefone)
      .replace(/\{\{categoria\}\}/g, dem.categoria?.nome || '')
      .replace(/\{\{descricao\}\}/g, dem.descricao)
      .replace(/\{\{providencias\}\}/g, dem.providencias_tomadas || 'Nenhuma até o momento.')
      .replace(/\{\{nome_vereador\}\}/g, nomeVereador)
      .replace(/\{\{nome_vereador_upper\}\}/g, nomeVereador.toUpperCase())
      .replace(/\{\{partido\}\}/g, partido)
      .replace(/\{\{cargo\}\}/g, cargo)
      .replace(/\{\{cargo_upper\}\}/g, cargo.toUpperCase())
      .replace(/\{\{numero_demanda\}\}/g, String(dem.numero_sequencial).padStart(3, '0'))
      .replace(/\{\{data\}\}/g, formatDateLocal(dem.data_criacao))
      .replace(/\{\{cidade\}\}/g, cidade);
  };

  const handleGenerateMinuta = () => {
    if (!demanda) return;
    const text = getRenderedMinuta(demanda, demanda.encaminhado_para || '');
    setMinutaText(text);
    setShowMinutaSection(true);
  };

  const handleSaveMinuta = async () => {
    if (!demanda) return;
    setSavingMinuta(true);
    try {
      const currentSnapshot = demanda.snapshot_oficio || {};
      const updatedSnapshot = {
        ...currentSnapshot,
        minuta_customizada: minutaText,
      };

      const { error } = await supabase
        .from('demandas')
        .update({ snapshot_oficio: updatedSnapshot })
        .eq('id', demanda.id);

      if (error) throw error;

      // update local state
      setDemanda({
        ...demanda,
        snapshot_oficio: updatedSnapshot
      });

      setToast('Minuta salva com sucesso!');
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      console.error(err);
      setToast('Erro ao salvar minuta.');
      setTimeout(() => setToast(''), 3000);
    } finally {
      setSavingMinuta(false);
    }
  };

  const handleRestoreOriginal = async () => {
    if (!demanda) return;
    if (!confirm('Deseja descartar suas alterações e restaurar o texto original da minuta?')) return;

    setSavingMinuta(true);
    try {
      const currentSnapshot = demanda.snapshot_oficio || {};
      const { minuta_customizada, ...restSnapshot } = currentSnapshot;

      const { error } = await supabase
        .from('demandas')
        .update({ snapshot_oficio: Object.keys(restSnapshot).length > 0 ? restSnapshot : null })
        .eq('id', demanda.id);

      if (error) throw error;

      // update local state
      setDemanda({
        ...demanda,
        snapshot_oficio: Object.keys(restSnapshot).length > 0 ? restSnapshot : null
      });

      const originalText = getRenderedMinuta(demanda, demanda.encaminhado_para || '');
      setMinutaText(originalText);
      setToast('Minuta original restaurada!');
      setTimeout(() => setToast(''), 3000);
    } catch (err) {
      console.error(err);
      setToast('Erro ao restaurar minuta.');
      setTimeout(() => setToast(''), 3000);
    } finally {
      setSavingMinuta(false);
    }
  };

  const handleSaveInfo = async () => {
    if (!demanda) return;
    if (!editNome.trim()) {
      setToast('O nome do cidadão é obrigatório.');
      setTimeout(() => setToast(''), 3000);
      return;
    }
    if (!editRua.trim() || !editBairro.trim()) {
      setToast('Rua e Bairro do cidadão são obrigatórios.');
      setTimeout(() => setToast(''), 3000);
      return;
    }
    if (!editDescricao.trim()) {
      setToast('A descrição da demanda é obrigatória.');
      setTimeout(() => setToast(''), 3000);
      return;
    }

    setSavingInfo(true);
    try {
      const result = await updateDemandaAndCidadao({
        demandaId: demanda.id,
        cidadaoId: demanda.cidadao_id,
        demandaData: {
          descricao: editDescricao,
          categoria_id: editCategoriaId,
          providencias_tomadas: editProvidencias || null,
        },
        cidadaoData: {
          nome: editNome,
          data_nascimento: editDataNascimento || null,
          rua: editRua,
          numero: editNumero || null,
          bairro: editBairro,
          cep: editCep || null,
          cidade: editCidade,
          estado: editEstado,
          telefone_celular: editTelCelular || null,
          telefone_comercial: editTelComercial || null,
          email: editEmail || null,
          profissao: editProfissao || null,
          indicacao: editIndicacao || null,
        }
      });

      if (!result.success) {
        throw new Error(result.error || 'Erro ao salvar informações.');
      }

      setToast('Informações atualizadas com sucesso!');
      setIsEditing(false);
      loadData();
      setTimeout(() => setToast(''), 3000);
    } catch (err: any) {
      const errMsg = err?.message || (typeof err === 'string' ? err : 'Desconhecido');
      setToast(`Erro: ${errMsg}`);
      setTimeout(() => setToast(''), 4000);
    } finally {
      setSavingInfo(false);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (typeof window !== 'undefined' && window.history.length > 1) {
                router.back();
              } else {
                router.push('/admin/demandas');
              }
            }}
            className="flex items-center gap-1.5 p-2 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors cursor-pointer"
            title="Voltar para a página anterior"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm font-semibold">Voltar</span>
          </button>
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
          {isEditing ? (
            <>
              <button
                onClick={() => setIsEditing(false)}
                className="dp-btn dp-btn-outline dp-btn-sm"
                disabled={savingInfo}
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveInfo}
                className="dp-btn dp-btn-primary dp-btn-sm flex items-center gap-1"
                disabled={savingInfo}
              >
                {savingInfo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Salvar Alterações
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="dp-btn dp-btn-outline dp-btn-sm flex items-center gap-1.5"
              >
                <Edit className="w-4 h-4" /> Editar Informações
              </button>
              <button
                onClick={() => {
                  setNewStatus(demanda.status);
                  const encVal = demanda.encaminhado_para || '';
                  setEncaminhadoPara(encVal);
                  const standardOptions = [
                    'SUDECAP',
                    'BHTrans',
                    'Secretaria Municipal de Saúde',
                    'Secretaria Municipal de Educação',
                    'SLU - Superintendência de Limpeza Urbana',
                    'CEMIG',
                    'COPASA',
                    'Regional Barreiro',
                    'Regional Pampulha',
                    'Regional Venda Nova',
                    'Regional Centro-Sul',
                    'Regional Nordeste',
                    'Regional Noroeste',
                    'Regional Norte',
                    'Regional Oeste',
                    'Regional Leste',
                    'Prefeitura Municipal de Belo Horizonte'
                  ];
                  if (!encVal) {
                    setEncaminhadoOption('');
                  } else if (standardOptions.includes(encVal)) {
                    setEncaminhadoOption(encVal);
                  } else {
                    setEncaminhadoOption('outro');
                  }
                  setShowStatusModal(true);
                }}
                className="dp-btn dp-btn-primary dp-btn-sm"
              >
                Alterar Status
              </button>
            </>
          )}
          {demanda.pdf_url && (
            <a
              href={demanda.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="dp-btn dp-btn-outline dp-btn-sm flex items-center gap-1"
            >
              <Download className="w-4 h-4" /> PDF
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content — Demand Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Card: Descrição da Solicitação */}
          <div className="dp-card p-6 animate-fade-in-up">
            <div className="flex items-center justify-between mb-4 pb-2 border-b" style={{ borderColor: '#F1F5F9' }}>
              <h2 className="text-base font-semibold" style={{ color: '#0F172A' }}>
                Descrição da Solicitação
              </h2>
              {isEditing && (
                <div className="w-1/3">
                  <label className="text-xs text-gray-400 block mb-1">Categoria</label>
                  <select
                    value={editCategoriaId}
                    onChange={(e) => setEditCategoriaId(e.target.value)}
                    className="dp-input text-xs py-1"
                  >
                    <option value="">Selecione...</option>
                    {categorias.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {isEditing ? (
              <textarea
                value={editDescricao}
                onChange={(e) => setEditDescricao(e.target.value)}
                rows={5}
                className="dp-input w-full"
                placeholder="Descreva o problema ou solicitação..."
              />
            ) : (
              <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: '#475569' }}>
                {demanda.descricao}
              </p>
            )}

            {demanda.encaminhado_para && !isEditing && (
              <div className="mt-4 p-3 rounded-lg" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
                <p className="text-xs font-medium" style={{ color: '#0369A1' }}>Encaminhado para</p>
                <p className="text-sm font-medium" style={{ color: '#0C4A6E' }}>{demanda.encaminhado_para}</p>
              </div>
            )}

            <div className="mt-5">
              <h3 className="text-xs font-bold uppercase tracking-wider mb-2 text-gray-500">Providências Tomadas</h3>
              {isEditing ? (
                <textarea
                  value={editProvidencias}
                  onChange={(e) => setEditProvidencias(e.target.value)}
                  rows={3}
                  className="dp-input w-full text-xs"
                  placeholder="Providências já tomadas ou em curso..."
                />
              ) : demanda.providencias_tomadas ? (
                <div className="p-3 rounded-lg" style={{ background: '#F0FDF4', border: '1px solid #BBF7D0' }}>
                  <p className="text-sm whitespace-pre-wrap text-emerald-800">
                    {demanda.providencias_tomadas}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic">Nenhuma providência registrada até o momento.</p>
              )}
            </div>
          </div>

          {/* Card: Foto */}
          {demanda.foto_url && (
            <div className="dp-card p-6 animate-fade-in-up stagger-1">
              <h2 className="text-base font-semibold mb-3 flex items-center gap-2" style={{ color: '#0F172A' }}>
                <ImageIcon className="w-4 h-4" style={{ color: '#64748B' }} />
                Foto Registrada
              </h2>
              <img
                src={demanda.foto_url}
                alt="Foto da demanda"
                className="max-w-full rounded-lg border object-contain max-h-[380px] mx-auto"
                style={{ borderColor: '#E2E8F0' }}
              />
            </div>
          )}

          {/* Card: Timeline / Historico */}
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
                        <span
                          className="dp-badge text-[10px]"
                          style={{ background: cfg?.bgColor, color: cfg?.textColor }}
                        >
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

        {/* Sidebar — Citizen info & Metadata */}
        <div className="space-y-6">
          {/* Card: Dados do Cidadão */}
          <div className="dp-card p-6 animate-fade-in-up">
            <h2 className="text-base font-semibold mb-4 flex items-center gap-2 border-b pb-2" style={{ color: '#0F172A', borderColor: '#F1F5F9' }}>
              <User className="w-4 h-4" style={{ color: '#64748B' }} />
              Dados do Cidadão
            </h2>

            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-medium text-gray-400">Nome Completo</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                  />
                ) : (
                  <p className="font-semibold text-gray-900 mt-0.5">{demanda.cidadao?.nome || '—'}</p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">Data de Nascimento</p>
                {isEditing ? (
                  <input
                    type="date"
                    value={editDataNascimento}
                    onChange={(e) => setEditDataNascimento(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                  />
                ) : demanda.cidadao?.data_nascimento ? (
                  <p className="text-gray-700 flex items-center gap-1.5 mt-0.5">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    {new Date(demanda.cidadao.data_nascimento).toLocaleDateString('pt-BR')}
                  </p>
                ) : (
                  <p className="text-gray-400 mt-0.5">—</p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">Celular</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editTelCelular}
                    onChange={(e) => setEditTelCelular(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                    placeholder="(00) 00000-0000"
                  />
                ) : (
                  <p className="text-gray-700 flex items-center gap-1.5 mt-0.5">
                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                    {demanda.cidadao?.telefone_celular || '—'}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">Tel. Comercial</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editTelComercial}
                    onChange={(e) => setEditTelComercial(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                    placeholder="(00) 0000-0000"
                  />
                ) : (
                  <p className="text-gray-700 flex items-center gap-1.5 mt-0.5">
                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                    {demanda.cidadao?.telefone_comercial || '—'}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">E-mail</p>
                {isEditing ? (
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                    placeholder="email@exemplo.com"
                  />
                ) : (
                  <p className="text-gray-700 flex items-center gap-1.5 mt-0.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                    {demanda.cidadao?.email || '—'}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">Profissão</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editProfissao}
                    onChange={(e) => setEditProfissao(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                  />
                ) : (
                  <p className="text-gray-700 flex items-center gap-1.5 mt-0.5">
                    <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                    {demanda.cidadao?.profissao || '—'}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-gray-400">Indicação</p>
                {isEditing ? (
                  <input
                    type="text"
                    value={editIndicacao}
                    onChange={(e) => setEditIndicacao(e.target.value)}
                    className="dp-input mt-1 py-1 px-2 text-sm"
                    placeholder="Quem indicou..."
                  />
                ) : (
                  <p className="text-gray-700 mt-0.5 font-medium">{demanda.cidadao?.indicacao || '—'}</p>
                )}
              </div>

              <div className="border-t pt-2 mt-2" style={{ borderColor: '#F1F5F9' }}>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Endereço do Cidadão</p>

                <div className="grid grid-cols-3 gap-2 mb-2">
                  <div className="col-span-2">
                    <p className="text-[10px] font-medium text-gray-400">CEP</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editCep}
                        onChange={(e) => setEditCep(e.target.value)}
                        className="dp-input mt-0.5 py-1 px-2 text-xs"
                        placeholder="00000-000"
                      />
                    ) : (
                      <p className="text-xs text-gray-700">{demanda.cidadao?.cep || '—'}</p>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-400">Estado</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editEstado}
                        onChange={(e) => setEditEstado(e.target.value)}
                        className="dp-input mt-0.5 py-1 px-2 text-xs"
                        maxLength={2}
                      />
                    ) : (
                      <p className="text-xs text-gray-700">{demanda.cidadao?.estado || '—'}</p>
                    )}
                  </div>
                </div>

                <div className="mb-2">
                  <p className="text-[10px] font-medium text-gray-400">Rua / Logradouro</p>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editRua}
                      onChange={(e) => setEditRua(e.target.value)}
                      className="dp-input mt-0.5 py-1 px-2 text-xs"
                    />
                  ) : (
                    <p className="text-xs text-gray-700 font-semibold">{demanda.cidadao?.rua || '—'}</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[10px] font-medium text-gray-400">Número</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editNumero}
                        onChange={(e) => setEditNumero(e.target.value)}
                        className="dp-input mt-0.5 py-1 px-2 text-xs"
                      />
                    ) : (
                      <p className="text-xs text-gray-700">{demanda.cidadao?.numero || 'S/N'}</p>
                    )}
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] font-medium text-gray-400">Bairro</p>
                    {isEditing ? (
                      <input
                        type="text"
                        value={editBairro}
                        onChange={(e) => setEditBairro(e.target.value)}
                        className="dp-input mt-0.5 py-1 px-2 text-xs"
                      />
                    ) : (
                      <p className="text-xs text-gray-700">{demanda.cidadao?.bairro || '—'}</p>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <p className="text-[10px] font-medium text-gray-400">Cidade</p>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editCidade}
                      onChange={(e) => setEditCidade(e.target.value)}
                      className="dp-input mt-0.5 py-1 px-2 text-xs"
                    />
                  ) : (
                    <p className="text-xs text-gray-700">{demanda.cidadao?.cidade || '—'}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card: Metadados do Registro */}
          <div className="dp-card p-6 animate-fade-in-up stagger-1">
            <h3 className="text-sm font-semibold mb-3" style={{ color: '#0F172A' }}>Informações de Origem</h3>
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-gray-400">Assessor Responsável</p>
                <p className="font-medium mt-0.5" style={{ color: '#0F172A' }}>{demanda.assessor?.nome || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Data e Hora de Abertura</p>
                <p style={{ color: '#475569' }} className="flex items-center gap-1.5 mt-0.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  {new Date(demanda.data_criacao).toLocaleString('pt-BR')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* --- SEÇÃO: MINUTA DO OFÍCIO (Abaixo, no rodapé da página) --- */}
      <div className="animate-fade-in-up stagger-3 pt-4">
        {showMinutaSection ? (
          <div className="dp-card p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-2 border-b" style={{ borderColor: '#F1F5F9' }}>
              <div>
                <h2 className="text-base font-bold flex items-center gap-2" style={{ color: '#0F172A' }}>
                  <FileText className="w-5 h-5 text-blue-600" />
                  Minuta do Ofício
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Gerada com base nas informações validadas do cidadão e solicitação.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <Link
                  href="/admin/configuracoes"
                  className="text-xs font-semibold text-gray-500 hover:text-gray-700 hover:underline"
                >
                  Configurar Padrão
                </Link>
                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={handleRestoreOriginal}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-700 hover:underline"
                  disabled={savingMinuta || isEditing}
                >
                  Restaurar Original
                </button>
                <span className="text-gray-300">|</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(minutaText);
                    setToast('Minuta copiada para a área de transferência!');
                    setTimeout(() => setToast(''), 3000);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 hover:underline"
                >
                  <Copy className="w-3.5 h-3.5" /> Copiar Texto
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-gray-400 font-medium block mb-1">
                  Texto da Minuta (Edite diretamente abaixo se necessário e clique em salvar):
                </label>
                <textarea
                  value={minutaText}
                  onChange={(e) => setMinutaText(e.target.value)}
                  rows={16}
                  disabled={isEditing}
                  className="w-full p-4 bg-gray-50 rounded-xl border text-xs text-gray-700 font-mono focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all leading-relaxed whitespace-pre-wrap disabled:opacity-75"
                  style={{ borderColor: '#E2E8F0', minHeight: '360px' }}
                />
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-2">
                <span className="text-[11px] text-gray-400">
                  {demanda.snapshot_oficio?.minuta_customizada ? (
                    <span className="text-amber-600 font-medium">⚠️ Esta demanda possui alterações personalizadas salvas.</span>
                  ) : (
                    <span>Texto padrão gerado a partir das configurações do gabinete.</span>
                  )}
                </span>

                <div className="flex gap-3 w-full sm:w-auto">
                  {demanda.docx_url && (
                    <a
                      href={demanda.docx_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dp-btn dp-btn-outline dp-btn-sm text-xs w-full sm:w-auto text-center"
                    >
                      <Download className="w-3.5 h-3.5" /> Baixar DOCX Original
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveMinuta}
                    disabled={savingMinuta || isEditing}
                    className="dp-btn dp-btn-primary dp-btn-sm text-xs font-bold px-4 w-full sm:w-auto"
                  >
                    {savingMinuta ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    Salvar Alterações na Minuta
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="dp-card p-8 text-center">
            <FileText className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <h3 className="text-base font-bold text-gray-800">Minuta do Ofício</h3>
            <p className="text-sm text-gray-500 mt-1 max-w-md mx-auto">
              Após validar e editar os dados do cidadão e da solicitação nos campos acima, você pode gerar a minuta padrão do ofício do gabinete.
            </p>
            <div className="mt-5">
              {isEditing ? (
                <p className="text-xs text-amber-600 font-semibold">
                  Salve as alterações cadastrais antes de gerar a minuta oficial.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleGenerateMinuta}
                  className="dp-btn dp-btn-primary inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" /> Criar Minuta Padrão
                </button>
              )}
            </div>
          </div>
        )}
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
                        <span
                          className="text-sm font-medium"
                          style={{ color: newStatus === s ? cfg.textColor : '#475569' }}
                        >
                          {cfg.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Encaminhado para — shown when forwarding */}
              {needsEncaminhamento && (
                <div className="animate-fade-in space-y-2">
                  <label htmlFor="enc-select" className="dp-label dp-label-required">Encaminhado para</label>
                  <select
                    id="enc-select"
                    value={encaminhadoOption}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEncaminhadoOption(val);
                      if (val !== 'outro') {
                        setEncaminhadoPara(val);
                      } else {
                        setEncaminhadoPara('');
                      }
                    }}
                    className="dp-input"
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

                  {encaminhadoOption === 'outro' && (
                    <input
                      type="text"
                      value={encaminhadoPara}
                      onChange={(e) => setEncaminhadoPara(e.target.value)}
                      className="dp-input mt-2"
                      placeholder="Digite o nome do órgão ou destino..."
                      required
                    />
                  )}
                  
                  <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                    {newStatus === 'encaminhado_prefeitura'
                      ? 'Informe o órgão da prefeitura que receberá esta demanda.'
                      : 'Informe o responsável pela execução desta demanda.'}
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="obs-status" className="dp-label">Observação (opcional)</label>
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
