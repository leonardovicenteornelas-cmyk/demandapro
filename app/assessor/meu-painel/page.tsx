'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  BarChart3,
  Clock,
  CheckCircle2,
  AlertCircle,
  Archive,
  TrendingUp,
  Filter,
  Search,
  Loader2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  X,
  Building2,
  Users,
  Calendar,
  Tag,
  FileText,
} from 'lucide-react';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface StatBlock {
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  arquivadas: number;
  totalPeriodo: number;
}

interface DemandaItem {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  descricao: string;
  data_criacao: string;
  encaminhado_para: string | null;
  categoria: { nome: string; icone: string } | null;
  cidadao: { nome: string; bairro: string } | null;
}

interface CategoriaCount { nome: string; count: number; }
interface CategoriaItem { id: string; nome: string; }

type DrillCardType = 'em_aberto' | 'em_andamento' | 'concluidas' | 'arquivadas' | 'total_periodo';
type PeriodoKey = 'mes' | 'trimestre' | 'semestre' | 'ano';

const PERIODO_LABELS: Record<PeriodoKey, string> = {
  mes: 'Mês Atual',
  trimestre: 'Trimestre',
  semestre: 'Semestre',
  ano: 'Ano Atual',
};

const PER_PAGE = 15;

// ─── Date helpers ───────────────────────────────────────────────────────────────

function getPeriodoRange(periodo: PeriodoKey): { inicio: string; fim: string } {
  const now = new Date();
  if (periodo === 'mes') {
    return {
      inicio: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
      fim: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString(),
    };
  }
  if (periodo === 'trimestre') {
    const trimStart = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    return {
      inicio: trimStart.toISOString(),
      fim: now.toISOString(),
    };
  }
  if (periodo === 'semestre') {
    const semStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    return {
      inicio: semStart.toISOString(),
      fim: now.toISOString(),
    };
  }
  // ano
  return {
    inicio: new Date(now.getFullYear(), 0, 1).toISOString(),
    fim: new Date(now.getFullYear(), 11, 31, 23, 59, 59).toISOString(),
  };
}

function getPeriodoLabel(periodo: PeriodoKey): string {
  const now = new Date();
  if (periodo === 'mes') {
    return now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }
  if (periodo === 'trimestre') {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const startLabel = start.toLocaleDateString('pt-BR', { month: 'short' });
    const endLabel = now.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
    return `${startLabel} – ${endLabel}`;
  }
  if (periodo === 'semestre') {
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const startLabel = start.toLocaleDateString('pt-BR', { month: 'short' });
    const endLabel = now.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
    return `${startLabel} – ${endLabel}`;
  }
  // ano
  return now.toLocaleDateString('pt-BR', { year: 'numeric' });
}

// ─── Stat aggregator ────────────────────────────────────────────────────────────

function calcStats(
  rows: { status: string; data_criacao: string }[],
  inicio: string,
  fim: string
): StatBlock {
  return {
    emAberto: rows.filter(d => d.status === 'em_aberto').length,
    emAndamento: rows.filter(d => ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)).length,
    concluidas: rows.filter(d => d.status === 'concluido').length,
    arquivadas: rows.filter(d => d.status === 'arquivado').length,
    totalPeriodo: rows.filter(d => d.data_criacao >= inicio && d.data_criacao <= fim).length,
  };
}

// ─── Segment Tab ───────────────────────────────────────────────────────────────

function PeriodoTab({
  value,
  current,
  onChange,
}: {
  value: PeriodoKey;
  current: PeriodoKey;
  onChange: (v: PeriodoKey) => void;
}) {
  const active = value === current;
  return (
    <button
      onClick={() => onChange(value)}
      className="px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200"
      style={{
        background: active ? 'var(--gabinete-primary, #1A3C6B)' : 'transparent',
        color: active ? '#FFFFFF' : '#64748B',
        boxShadow: active ? '0 1px 4px rgba(0,0,0,0.15)' : 'none',
      }}
    >
      {PERIODO_LABELS[value]}
    </button>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function MeuPainelPage() {
  const supabase = useSupabase();

  const [userId, setUserId] = useState<string | null>(null);
  const [gabineteId, setGabineteId] = useState<string | null>(null);
  const [nomeAssessor, setNomeAssessor] = useState('');
  const [isInterno, setIsInterno] = useState(false);
  const [loading, setLoading] = useState(true);

  // Periodo selector
  const [periodo, setPeriodo] = useState<PeriodoKey>('mes');

  // All-time raw data for current user
  const [minhasRaw, setMinhasRaw] = useState<{ status: string; data_criacao: string }[]>([]);
  // All-time raw data for gabinete (fetched via API to bypass RLS)
  const [gabRaw, setGabRaw] = useState<{ status: string; data_criacao: string }[]>([]);
  const [gabLoading, setGabLoading] = useState(false);
  const [gabError, setGabError] = useState(false);

  const [porCategoria, setPorCategoria] = useState<CategoriaCount[]>([]);

  const [activeCard, setActiveCard] = useState<DrillCardType | null>(null);
  const [drillData, setDrillData] = useState<DemandaItem[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);

  const [historico, setHistorico] = useState<DemandaItem[]>([]);
  const [histLoading, setHistLoading] = useState(false);
  const [histTotal, setHistTotal] = useState(0);
  const [histPage, setHistPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const [filterStatus, setFilterStatus] = useState('');
  const [filterCategoria, setFilterCategoria] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [categorias, setCategorias] = useState<CategoriaItem[]>([]);

  // ── Load stats ──────────────────────────────────────────────────────────────

  const loadStats = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('nome, gabinete_id, pode_registrar_demandas')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;

      setUserId(user.id);
      setGabineteId(userData.gabinete_id);
      setNomeAssessor(userData.nome);
      setIsInterno(userData.pode_registrar_demandas ?? false);

      // Minhas demandas — RLS permite ver as próprias
      const { data: minhas } = await supabase
        .from('demandas')
        .select('status, data_criacao')
        .eq('assessor_id', user.id);

      setMinhasRaw(minhas || []);

      // Por categoria (minhas)
      const { data: comCat } = await supabase
        .from('demandas')
        .select('categoria:categorias_demanda(nome)')
        .eq('assessor_id', user.id);

      const catMap: Record<string, number> = {};
      (comCat || []).forEach((d: Record<string, unknown>) => {
        const cat = d.categoria as { nome: string } | null;
        const nome = cat?.nome || 'Sem categoria';
        catMap[nome] = (catMap[nome] || 0) + 1;
      });
      setPorCategoria(
        Object.entries(catMap)
          .map(([nome, count]) => ({ nome, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 8)
      );

      // Categorias do gabinete (para filtro)
      const { data: cats } = await supabase
        .from('categorias_demanda')
        .select('id, nome')
        .eq('gabinete_id', userData.gabinete_id)
        .eq('ativo', true)
        .order('nome');
      setCategorias((cats as CategoriaItem[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadStats(); }, [loadStats]);

  // ── Load gabinete consolidado via API ──────────────────────────────────────
  // RLS pode bloquear assessores de ver demandas de outros assessores.
  // Usamos a rota /api/relatorios que tem autenticação própria.

  const loadGabineteConsolidado = useCallback(async () => {
    if (!gabineteId) return;
    setGabLoading(true);
    setGabError(false);
    try {
      // Busca todos os status do gabinete via API — sem filtro de data para ter o total geral
      const res = await fetch(`/api/relatorios?mes=1&ano=2000`);
      if (!res.ok) throw new Error('API error');
      // A API já filtra pelo gabinete do usuário logado
      // Vamos buscar sem filtro de data para pegar tudo
      const res2 = await fetch(`/api/painel-gabinete`);
      if (res2.ok) {
        const json = await res2.json();
        setGabRaw(json.rows || []);
      } else {
        // Fallback: tentar via supabase direto (pode ser bloqueado por RLS)
        const { data } = await supabase
          .from('demandas')
          .select('status, data_criacao')
          .eq('gabinete_id', gabineteId);
        if (data) {
          setGabRaw(data);
        } else {
          setGabError(true);
        }
      }
    } catch {
      // Fallback final: tentar via supabase direto
      if (gabineteId) {
        const { data } = await supabase
          .from('demandas')
          .select('status, data_criacao')
          .eq('gabinete_id', gabineteId);
        if (data && data.length > 0) {
          setGabRaw(data);
        } else {
          setGabError(true);
        }
      }
    } finally {
      setGabLoading(false);
    }
  }, [gabineteId, supabase]);

  useEffect(() => {
    if (gabineteId) loadGabineteConsolidado();
  }, [loadGabineteConsolidado, gabineteId]);

  // ── Historico paginado ──────────────────────────────────────────────────────

  const loadHistorico = useCallback(async () => {
    if (!userId) return;
    setHistLoading(true);
    try {
      let query = supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, descricao, data_criacao, encaminhado_para, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro)',
          { count: 'exact' }
        )
        .eq('assessor_id', userId)
        .order('data_criacao', { ascending: false });

      if (filterStatus) query = query.eq('status', filterStatus as DemandaStatus);
      if (filterCategoria) query = query.eq('categoria_id', filterCategoria);
      if (filterDateStart) query = query.gte('data_criacao', filterDateStart);
      if (filterDateEnd) query = query.lte('data_criacao', `${filterDateEnd}T23:59:59`);

      const from = (histPage - 1) * PER_PAGE;
      query = query.range(from, from + PER_PAGE - 1);

      const { data, count } = await query;
      let filtered = (data as unknown as DemandaItem[]) || [];
      if (filterSearch) {
        const term = filterSearch.toLowerCase();
        filtered = filtered.filter(
          d =>
            d.cidadao?.nome.toLowerCase().includes(term) ||
            d.cidadao?.bairro.toLowerCase().includes(term) ||
            d.descricao.toLowerCase().includes(term) ||
            d.numero_sequencial.toString().includes(term) ||
            d.categoria?.nome.toLowerCase().includes(term)
        );
      }
      setHistorico(filtered);
      setHistTotal(count || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setHistLoading(false);
    }
  }, [supabase, userId, histPage, filterStatus, filterCategoria, filterDateStart, filterDateEnd, filterSearch]);

  useEffect(() => {
    if (userId) loadHistorico();
  }, [loadHistorico, userId]);

  // ── Drill-down ao clicar no card ────────────────────────────────────────────

  const handleCardClick = useCallback(async (cardType: DrillCardType) => {
    if (activeCard === cardType) {
      setActiveCard(null);
      setDrillData([]);
      return;
    }
    if (!userId) return;
    setActiveCard(cardType);
    setDrillLoading(true);
    try {
      const { inicio } = getPeriodoRange(periodo);
      let query = supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, descricao, data_criacao, encaminhado_para, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro)'
        )
        .eq('assessor_id', userId)
        .order('data_criacao', { ascending: false })
        .limit(10);

      if (cardType === 'em_aberto') query = query.eq('status', 'em_aberto');
      else if (cardType === 'em_andamento') query = query.in('status', ['encaminhado_prefeitura', 'em_andamento']);
      else if (cardType === 'concluidas') query = query.eq('status', 'concluido');
      else if (cardType === 'arquivadas') query = query.eq('status', 'arquivado');
      else if (cardType === 'total_periodo') query = query.gte('data_criacao', inicio);

      const { data } = await query;
      setDrillData((data as unknown as DemandaItem[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setDrillLoading(false);
    }
  }, [activeCard, userId, supabase, periodo]);

  // Close drill when period changes
  useEffect(() => {
    setActiveCard(null);
    setDrillData([]);
  }, [periodo]);

  // ── Derived stats ───────────────────────────────────────────────────────────

  const { inicio, fim } = getPeriodoRange(periodo);
  const minhasStat = calcStats(minhasRaw, inicio, fim);
  const gabStat = calcStats(gabRaw, inicio, fim);

  const maxCat = Math.max(...porCategoria.map(c => c.count), 1);
  const firstName = nomeAssessor.split(' ')[0] || 'Assessor';
  const totalHistPages = Math.ceil(histTotal / PER_PAGE);

  const statCards: {
    label: string; value: number; icon: typeof AlertCircle;
    color: string; bgColor: string; type: DrillCardType; desc: string;
  }[] = [
    { label: 'Em Aberto', value: minhasStat.emAberto, icon: AlertCircle, color: '#6B7280', bgColor: '#F3F4F6', type: 'em_aberto', desc: 'Aguardando ação' },
    { label: 'Em Andamento', value: minhasStat.emAndamento, icon: Clock, color: '#F59E0B', bgColor: '#FEF3C7', type: 'em_andamento', desc: 'Encaminhadas / em curso' },
    { label: 'Concluídas', value: minhasStat.concluidas, icon: CheckCircle2, color: '#10B981', bgColor: '#D1FAE5', type: 'concluidas', desc: 'Com resolução' },
    { label: 'Arquivadas', value: minhasStat.arquivadas, icon: Archive, color: '#9CA3AF', bgColor: '#F9FAFB', type: 'arquivadas', desc: 'Sem solução / encerradas' },
    {
      label: `Total — ${PERIODO_LABELS[periodo]}`,
      value: minhasStat.totalPeriodo,
      icon: TrendingUp,
      color: '#3B82F6',
      bgColor: '#DBEAFE',
      type: 'total_periodo',
      desc: getPeriodoLabel(periodo),
    },
  ];

  const getDrillTitle = (t: DrillCardType) => {
    const map: Record<DrillCardType, string> = {
      em_aberto: 'Minhas Demandas Em Aberto',
      em_andamento: 'Minhas Demandas Em Andamento',
      concluidas: 'Minhas Demandas Concluídas',
      arquivadas: 'Minhas Demandas Arquivadas / Sem Solução',
      total_periodo: `Minhas Demandas — ${PERIODO_LABELS[periodo]}`,
    };
    return map[t];
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-6">
      {/* Header */}
      <div className="animate-fade-in pt-2">
        <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: '#94A3B8' }}>
          {isInterno ? 'Assessor Interno' : 'Assessor de Campo'}
        </p>
        <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>
          Meu Painel, {firstName}
        </h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Acompanhe seus números, histórico e o consolidado do gabinete
        </p>
      </div>

      {/* ─── Período selector ──────────────────────────────────────────────── */}
      <div className="animate-fade-in-up">
        <div className="dp-card p-1.5 inline-flex gap-1 rounded-xl flex-wrap" style={{ background: '#F1F5F9' }}>
          <PeriodoTab value="mes" current={periodo} onChange={setPeriodo} />
          <PeriodoTab value="trimestre" current={periodo} onChange={setPeriodo} />
          <PeriodoTab value="semestre" current={periodo} onChange={setPeriodo} />
          <PeriodoTab value="ano" current={periodo} onChange={setPeriodo} />
        </div>
        <p className="text-xs mt-2 ml-1" style={{ color: '#94A3B8' }}>
          Período: <span style={{ color: '#475569', fontWeight: 600 }}>{getPeriodoLabel(periodo)}</span>
        </p>
      </div>

      {/* ─── Meus Números ──────────────────────────────────────────────────── */}
      <section className="animate-fade-in-up stagger-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
          <TrendingUp className="w-3.5 h-3.5" />Meus Números — {PERIODO_LABELS[periodo]}
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {statCards.map((stat, idx) => (
            <button
              key={stat.type}
              onClick={() => handleCardClick(stat.type)}
              className={`dp-card p-4 text-left transition-all duration-200 cursor-pointer ${idx === 4 ? 'col-span-2' : ''}`}
              style={
                activeCard === stat.type
                  ? { boxShadow: `0 4px 20px ${stat.color}30`, border: `2px solid ${stat.color}`, transform: 'scale(1.02)' }
                  : {}
              }
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-medium" style={{ color: '#64748B' }}>{stat.label}</span>
                  <p className="text-2xl font-bold mt-1" style={{ color: '#0F172A' }}>{stat.value}</p>
                  <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{stat.desc}</p>
                </div>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: stat.bgColor }}>
                  <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Drill-down panel */}
        {activeCard && (
          <div className="dp-card overflow-hidden mt-4 animate-fade-in" style={{ borderLeft: `4px solid ${statCards.find(s => s.type === activeCard)?.color || '#1A3C6B'}` }}>
            <div className="flex items-center justify-between p-3 border-b" style={{ borderColor: '#E2E8F0' }}>
              <h3 className="text-sm font-semibold" style={{ color: '#0F172A' }}>{getDrillTitle(activeCard)}</h3>
              <button onClick={() => { setActiveCard(null); setDrillData([]); }} className="p-1 rounded hover:bg-gray-100" style={{ color: '#94A3B8' }}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2">
              {drillLoading ? (
                <div className="p-6 text-center"><Loader2 className="w-5 h-5 mx-auto animate-spin" style={{ color: '#94A3B8' }} /></div>
              ) : drillData.length === 0 ? (
                <div className="p-6 text-center"><p className="text-sm" style={{ color: '#94A3B8' }}>Nenhuma demanda neste período.</p></div>
              ) : (
                <div className="divide-y" style={{ borderColor: '#F1F5F9' }}>
                  {drillData.map(d => {
                    const cfg = DEMANDA_STATUS_CONFIG[d.status];
                    return (
                      <div key={d.id} className="flex items-start gap-3 px-2 py-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: cfg.bgColor }}>
                          <span className="text-xs font-bold" style={{ color: cfg.textColor }}>#{d.numero_sequencial}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate" style={{ color: '#0F172A' }}>{d.categoria?.nome || 'Sem categoria'}</p>
                          {d.cidadao && (
                            <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: '#94A3B8' }}>
                              <MapPin className="w-3 h-3" />{d.cidadao.bairro} - {d.cidadao.nome}
                            </p>
                          )}
                          <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{new Date(d.data_criacao).toLocaleDateString('pt-BR')}</p>
                          {d.encaminhado_para && (<p className="text-xs mt-0.5 font-medium" style={{ color: '#0284C7' }}>→ {d.encaminhado_para}</p>)}
                        </div>
                        <span className="dp-badge flex-shrink-0" style={{ background: cfg.bgColor, color: cfg.textColor }}>{cfg.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ─── Minhas Demandas por Categoria ─────────────────────────────────── */}
      {porCategoria.length > 0 && (
        <section className="animate-fade-in-up stagger-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
            <BarChart3 className="w-3.5 h-3.5" />Minhas Demandas por Categoria
          </h2>
          <div className="dp-card p-4 space-y-3">
            {porCategoria.map(cat => (
              <div key={cat.nome}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="truncate font-medium" style={{ color: '#475569' }}>{cat.nome}</span>
                  <span className="font-bold ml-2 flex-shrink-0" style={{ color: '#0F172A' }}>{cat.count}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(cat.count / maxCat) * 100}%`, background: 'linear-gradient(90deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))' }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ─── Consolidado do Gabinete ────────────────────────────────────────── */}
      <section className="animate-fade-in-up stagger-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
          <Building2 className="w-3.5 h-3.5" />Consolidado do Gabinete — {PERIODO_LABELS[periodo]}
        </h2>

        {gabLoading ? (
          <div className="dp-card p-8 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#94A3B8' }} />
            <span className="text-sm" style={{ color: '#94A3B8' }}>Carregando consolidado...</span>
          </div>
        ) : gabError ? (
          <div className="dp-card p-6 text-center" style={{ background: '#FFF7ED', border: '1px solid #FED7AA' }}>
            <AlertCircle className="w-6 h-6 mx-auto mb-2" style={{ color: '#F59E0B' }} />
            <p className="text-sm font-medium" style={{ color: '#92400E' }}>Consolidado indisponível</p>
            <p className="text-xs mt-1" style={{ color: '#A16207' }}>
              Seu perfil pode não ter permissão para ver dados gerais do gabinete.
            </p>
            <button
              className="dp-btn dp-btn-outline dp-btn-sm mt-3 text-xs"
              onClick={loadGabineteConsolidado}
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <div className="dp-card p-4" style={{ background: 'linear-gradient(135deg, #F8FAFC, #F0F9FF)', border: '1px solid #BFDBFE' }}>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#DBEAFE' }}>
                <Users className="w-4 h-4" style={{ color: '#3B82F6' }} />
              </div>
              <div>
                <p className="text-xs font-semibold" style={{ color: '#1D4ED8' }}>Visão geral — todos os assessores</p>
                <p className="text-xs" style={{ color: '#64748B' }}>
                  Números consolidados · {getPeriodoLabel(periodo)}
                  {gabRaw.length === 0 && ' · nenhum registro no período'}
                </p>
              </div>
            </div>

            {gabRaw.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-sm" style={{ color: '#94A3B8' }}>Nenhuma demanda registrada no período.</p>
              </div>
            ) : (
              <>
                {/* Totais gerais do gabinete (all-time) */}
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#64748B' }}>
                  Total acumulado do gabinete
                </p>
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {[
                    { label: 'Total', value: gabRaw.length, color: '#0F172A' },
                    { label: 'Em Aberto', value: gabRaw.filter(d => d.status === 'em_aberto').length, color: '#6B7280' },
                    { label: 'Concluídas', value: gabRaw.filter(d => d.status === 'concluido').length, color: '#10B981' },
                  ].map(item => (
                    <div key={item.label} className="text-center p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.7)' }}>
                      <p className="text-xl font-bold" style={{ color: item.color }}>{item.value}</p>
                      <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{item.label}</p>
                    </div>
                  ))}
                </div>

                {/* Período selecionado */}
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#64748B' }}>
                  {PERIODO_LABELS[periodo]} · {getPeriodoLabel(periodo)}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Registradas', value: gabStat.totalPeriodo, color: '#3B82F6' },
                    { label: 'Andamento', value: gabStat.emAndamento, color: '#F59E0B' },
                    { label: 'Concluídas', value: gabStat.concluidas, color: '#10B981' },
                    { label: 'Em Aberto', value: gabStat.emAberto, color: '#6B7280' },
                    { label: 'Arquivadas', value: gabStat.arquivadas, color: '#9CA3AF' },
                    {
                      label: 'Taxa Res.',
                      value: gabStat.totalPeriodo > 0
                        ? Math.round((gabStat.concluidas / gabStat.totalPeriodo) * 100)
                        : 0,
                      color: '#8B5CF6',
                      suffix: '%',
                    },
                  ].map(item => (
                    <div key={item.label} className="text-center p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.85)' }}>
                      <p className="text-xl font-bold" style={{ color: item.color }}>
                        {item.value}{'suffix' in item ? item.suffix : ''}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{item.label}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* ─── Meu Histórico Completo ─────────────────────────────────────────── */}
      <section className="animate-fade-in-up stagger-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748B' }}>Meu Histórico Completo</h2>
          <button onClick={() => setShowFilters(!showFilters)} className={`dp-btn dp-btn-sm ${showFilters ? 'dp-btn-primary' : 'dp-btn-outline'}`} style={{ fontSize: '11px' }}>
            <Filter className="w-3.5 h-3.5" />Filtros
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
          <input type="text" placeholder="Buscar por cidadão, bairro, categoria ou número..." value={filterSearch} onChange={e => { setFilterSearch(e.target.value); setHistPage(1); }} className="dp-input pl-10 text-sm" />
        </div>

        {showFilters && (
          <div className="dp-card p-4 space-y-3 mb-3 animate-fade-in">
            <div>
              <label className="dp-label flex items-center gap-1.5"><Tag className="w-3 h-3" />Status</label>
              <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setHistPage(1); }} className="dp-input dp-select">
                <option value="">Todos os status</option>
                <option value="em_aberto">Em Aberto</option>
                <option value="encaminhado_prefeitura">Encaminhado à Prefeitura</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluido">Concluído</option>
                <option value="arquivado">Arquivado / Sem Solução</option>
              </select>
            </div>
            {categorias.length > 0 && (
              <div>
                <label className="dp-label flex items-center gap-1.5"><BarChart3 className="w-3 h-3" />Categoria</label>
                <select value={filterCategoria} onChange={e => { setFilterCategoria(e.target.value); setHistPage(1); }} className="dp-input dp-select">
                  <option value="">Todas as categorias</option>
                  {categorias.map(c => (<option key={c.id} value={c.id}>{c.nome}</option>))}
                </select>
              </div>
            )}
            <div>
              <label className="dp-label flex items-center gap-1.5"><Calendar className="w-3 h-3" />Período</label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <input type="date" value={filterDateStart} onChange={e => { setFilterDateStart(e.target.value); setHistPage(1); }} className="dp-input text-sm" />
                  <span className="text-xs mt-0.5 block" style={{ color: '#94A3B8' }}>Data início</span>
                </div>
                <div>
                  <input type="date" value={filterDateEnd} onChange={e => { setFilterDateEnd(e.target.value); setHistPage(1); }} className="dp-input text-sm" />
                  <span className="text-xs mt-0.5 block" style={{ color: '#94A3B8' }}>Data fim</span>
                </div>
              </div>
            </div>
            {(filterStatus || filterCategoria || filterDateStart || filterDateEnd || filterSearch) && (
              <button onClick={() => { setFilterStatus(''); setFilterCategoria(''); setFilterDateStart(''); setFilterDateEnd(''); setFilterSearch(''); setHistPage(1); }} className="text-xs flex items-center gap-1.5" style={{ color: '#EF4444' }}>
                <X className="w-3 h-3" />Limpar filtros
              </button>
            )}
          </div>
        )}

        <div className="dp-card overflow-hidden">
          {histLoading ? (
            <div className="p-10 text-center"><Loader2 className="w-6 h-6 mx-auto animate-spin" style={{ color: '#94A3B8' }} /></div>
          ) : historico.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
              <p className="text-sm" style={{ color: '#64748B' }}>Nenhuma demanda encontrada.</p>
            </div>
          ) : (
            <>
              <div className="divide-y" style={{ borderColor: '#F1F5F9' }}>
                {historico.map((d, idx) => {
                  const cfg = DEMANDA_STATUS_CONFIG[d.status];
                  return (
                    <div key={d.id} className="flex items-start gap-3 p-3 animate-fade-in" style={{ animationDelay: `${idx * 0.03}s` }}>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 font-bold text-xs" style={{ background: cfg.bgColor, color: cfg.textColor }}>
                        #{d.numero_sequencial}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium" style={{ color: '#0F172A' }}>{d.categoria?.nome || 'Sem categoria'}</p>
                          <span className="dp-badge" style={{ background: cfg.bgColor, color: cfg.textColor, fontSize: '10px' }}>{cfg.label}</span>
                        </div>
                        {d.cidadao && (
                          <p className="text-xs flex items-center gap-1 mt-1" style={{ color: '#94A3B8' }}>
                            <MapPin className="w-3 h-3 flex-shrink-0" />{d.cidadao.bairro} - {d.cidadao.nome}
                          </p>
                        )}
                        <p className="text-xs mt-0.5 line-clamp-1" style={{ color: '#94A3B8' }}>{d.descricao}</p>
                        {d.encaminhado_para && (
                          <p className="text-xs mt-1 font-semibold flex items-center gap-1" style={{ color: '#0284C7' }}>
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 flex-shrink-0" />{d.encaminhado_para}
                          </p>
                        )}
                      </div>
                      <span className="text-xs flex-shrink-0" style={{ color: '#CBD5E1' }}>{new Date(d.data_criacao).toLocaleDateString('pt-BR')}</span>
                    </div>
                  );
                })}
              </div>
              {totalHistPages > 1 && (
                <div className="flex items-center justify-between px-3 py-3 border-t" style={{ borderColor: '#F1F5F9' }}>
                  <span className="text-xs" style={{ color: '#94A3B8' }}>{histTotal} demandas - Pág. {histPage}/{totalHistPages}</span>
                  <div className="flex gap-2">
                    <button onClick={() => setHistPage(Math.max(1, histPage - 1))} disabled={histPage === 1} className="dp-btn dp-btn-outline dp-btn-sm"><ChevronLeft className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setHistPage(Math.min(totalHistPages, histPage + 1))} disabled={histPage === totalHistPages} className="dp-btn dp-btn-outline dp-btn-sm"><ChevronRight className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}