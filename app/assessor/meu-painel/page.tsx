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

interface MinhasStat {
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  arquivadas: number;
  totalMes: number;
}

interface GabineteConsolidado {
  total: number;
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  arquivadas: number;
  totalMes: number;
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

interface CategoriaCount {
  nome: string;
  count: number;
}

interface CategoriaItem {
  id: string;
  nome: string;
}

type DrillCardType = 'em_aberto' | 'em_andamento' | 'concluidas' | 'arquivadas' | 'total_mes';

const PER_PAGE = 15;

export default function MeuPainelPage() {
  const supabase = useSupabase();

  const [userId, setUserId] = useState<string | null>(null);
  const [nomeAssessor, setNomeAssessor] = useState('');
  const [isInterno, setIsInterno] = useState(false);
  const [loading, setLoading] = useState(true);

  const [minhasStat, setMinhasStat] = useState<MinhasStat>({
    emAberto: 0, emAndamento: 0, concluidas: 0, arquivadas: 0, totalMes: 0,
  });
  const [gabConsolidado, setGabConsolidado] = useState<GabineteConsolidado>({
    total: 0, emAberto: 0, emAndamento: 0, concluidas: 0, arquivadas: 0, totalMes: 0,
  });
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
      setNomeAssessor(userData.nome);
      setIsInterno(userData.pode_registrar_demandas ?? false);
      const gid = userData.gabinete_id;

      const now = new Date();
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const { data: minhas } = await supabase
        .from('demandas')
        .select('status, data_criacao')
        .eq('assessor_id', user.id);

      const md = minhas || [];
      setMinhasStat({
        emAberto: md.filter(d => d.status === 'em_aberto').length,
        emAndamento: md.filter(d => ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)).length,
        concluidas: md.filter(d => d.status === 'concluido').length,
        arquivadas: md.filter(d => d.status === 'arquivado').length,
        totalMes: md.filter(d => d.data_criacao >= firstOfMonth).length,
      });

      const { data: todas } = await supabase
        .from('demandas')
        .select('status, data_criacao')
        .eq('gabinete_id', gid);

      const td = todas || [];
      setGabConsolidado({
        total: td.length,
        emAberto: td.filter(d => d.status === 'em_aberto').length,
        emAndamento: td.filter(d => ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)).length,
        concluidas: td.filter(d => d.status === 'concluido').length,
        arquivadas: td.filter(d => d.status === 'arquivado').length,
        totalMes: td.filter(d => d.data_criacao >= firstOfMonth).length,
      });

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

      const { data: cats } = await supabase
        .from('categorias_demanda')
        .select('id, nome')
        .eq('gabinete_id', gid)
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
      let query = supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, descricao, data_criacao, encaminhado_para, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro)'
        )
        .eq('assessor_id', userId)
        .order('data_criacao', { ascending: false })
        .limit(10);

      if (cardType === 'em_aberto') {
        query = query.eq('status', 'em_aberto');
      } else if (cardType === 'em_andamento') {
        query = query.in('status', ['encaminhado_prefeitura', 'em_andamento']);
      } else if (cardType === 'concluidas') {
        query = query.eq('status', 'concluido');
      } else if (cardType === 'arquivadas') {
        query = query.eq('status', 'arquivado');
      } else if (cardType === 'total_mes') {
        const now = new Date();
        const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        query = query.gte('data_criacao', firstOfMonth);
      }

      const { data } = await query;
      setDrillData((data as unknown as DemandaItem[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setDrillLoading(false);
    }
  }, [activeCard, userId, supabase]);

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

  const totalHistPages = Math.ceil(histTotal / PER_PAGE);
  const maxCat = Math.max(...porCategoria.map(c => c.count), 1);
  const firstName = nomeAssessor.split(' ')[0] || 'Assessor';

  const statCards: {
    label: string; value: number; icon: typeof AlertCircle;
    color: string; bgColor: string; type: DrillCardType; desc: string;
  }[] = [
    { label: 'Em Aberto', value: minhasStat.emAberto, icon: AlertCircle, color: '#6B7280', bgColor: '#F3F4F6', type: 'em_aberto', desc: 'Aguardando acao' },
    { label: 'Em Andamento', value: minhasStat.emAndamento, icon: Clock, color: '#F59E0B', bgColor: '#FEF3C7', type: 'em_andamento', desc: 'Encaminhadas / em curso' },
    { label: 'Concluidas', value: minhasStat.concluidas, icon: CheckCircle2, color: '#10B981', bgColor: '#D1FAE5', type: 'concluidas', desc: 'Com resolucao' },
    { label: 'Arquivadas', value: minhasStat.arquivadas, icon: Archive, color: '#9CA3AF', bgColor: '#F9FAFB', type: 'arquivadas', desc: 'Sem solucao / encerradas' },
    { label: 'Total do Mes', value: minhasStat.totalMes, icon: TrendingUp, color: '#3B82F6', bgColor: '#DBEAFE', type: 'total_mes', desc: 'Registradas este mes' },
  ];

  const getDrillTitle = (t: DrillCardType) => {
    const map: Record<DrillCardType, string> = {
      em_aberto: 'Minhas Demandas Em Aberto',
      em_andamento: 'Minhas Demandas Em Andamento',
      concluidas: 'Minhas Demandas Concluidas',
      arquivadas: 'Minhas Demandas Arquivadas / Sem Solucao',
      total_mes: 'Minhas Demandas do Mes',
    };
    return map[t];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-6">
      <div className="animate-fade-in pt-2">
        <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: '#94A3B8' }}>
          {isInterno ? 'Assessor Interno' : 'Assessor de Campo'}
        </p>
        <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>
          Meu Painel, {firstName}
        </h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Acompanhe seus numeros, historico e o consolidado do gabinete
        </p>
      </div>

      <section className="animate-fade-in-up">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#64748B' }}>
          Meus Numeros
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
                <div className="p-6 text-center"><p className="text-sm" style={{ color: '#94A3B8' }}>Nenhuma demanda aqui.</p></div>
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
                          {d.encaminhado_para && (<p className="text-xs mt-0.5 font-medium" style={{ color: '#0284C7' }}>to {d.encaminhado_para}</p>)}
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

      <section className="animate-fade-in-up stagger-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
          <Building2 className="w-3.5 h-3.5" />Consolidado do Gabinete
        </h2>
        <div className="dp-card p-4" style={{ background: 'linear-gradient(135deg, #F8FAFC, #F0F9FF)', border: '1px solid #BFDBFE' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#DBEAFE' }}>
              <Users className="w-4 h-4" style={{ color: '#3B82F6' }} />
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: '#1D4ED8' }}>Visao geral - todos os assessores</p>
              <p className="text-xs" style={{ color: '#64748B' }}>Numeros consolidados sem detalhes individuais</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Total', value: gabConsolidado.total, color: '#0F172A' },
              { label: 'Em Aberto', value: gabConsolidado.emAberto, color: '#6B7280' },
              { label: 'Andamento', value: gabConsolidado.emAndamento, color: '#F59E0B' },
              { label: 'Concluidas', value: gabConsolidado.concluidas, color: '#10B981' },
              { label: 'Arquivadas', value: gabConsolidado.arquivadas, color: '#9CA3AF' },
              { label: 'Mes Atual', value: gabConsolidado.totalMes, color: '#3B82F6' },
            ].map(item => (
              <div key={item.label} className="text-center p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.7)' }}>
                <p className="text-xl font-bold" style={{ color: item.color }}>{item.value}</p>
                <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="animate-fade-in-up stagger-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748B' }}>Meu Historico Completo</h2>
          <button onClick={() => setShowFilters(!showFilters)} className={`dp-btn dp-btn-sm ${showFilters ? 'dp-btn-primary' : 'dp-btn-outline'}`} style={{ fontSize: '11px' }}>
            <Filter className="w-3.5 h-3.5" />Filtros
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
          <input type="text" placeholder="Buscar por cidadao, bairro, categoria ou numero..." value={filterSearch} onChange={e => { setFilterSearch(e.target.value); setHistPage(1); }} className="dp-input pl-10 text-sm" />
        </div>

        {showFilters && (
          <div className="dp-card p-4 space-y-3 mb-3 animate-fade-in">
            <div>
              <label className="dp-label flex items-center gap-1.5"><Tag className="w-3 h-3" />Status</label>
              <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setHistPage(1); }} className="dp-input dp-select">
                <option value="">Todos os status</option>
                <option value="em_aberto">Em Aberto</option>
                <option value="encaminhado_prefeitura">Encaminhado a Prefeitura</option>
                <option value="em_andamento">Em Andamento</option>
                <option value="concluido">Concluido</option>
                <option value="arquivado">Arquivado / Sem Solucao</option>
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
              <label className="dp-label flex items-center gap-1.5"><Calendar className="w-3 h-3" />Periodo</label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <input type="date" value={filterDateStart} onChange={e => { setFilterDateStart(e.target.value); setHistPage(1); }} className="dp-input text-sm" />
                  <span className="text-xs mt-0.5 block" style={{ color: '#94A3B8' }}>Data inicio</span>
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
                  <span className="text-xs" style={{ color: '#94A3B8' }}>{histTotal} demandas - Pag. {histPage}/{totalHistPages}</span>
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