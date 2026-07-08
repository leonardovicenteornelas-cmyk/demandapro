'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  BarChart3,
  Users,
  Loader2,
  ChevronRight,
  X,
  MapPin,
  Calendar,
  Award,
} from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface DashboardStats {
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  totalMes: number;
}

interface DemandaRecente {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  data_criacao: string;
  descricao: string;
  categoria: { nome: string } | null;
  cidadao: { nome: string; bairro: string } | null;
  assessor: { nome: string } | null;
}

interface CategoriaCount {
  nome: string;
  count: number;
}

interface AssessorProductivity {
  id: string;
  nome: string;
  role: string;
  total: number;
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  arquivadas: number;
  taxaConclusao: number;
}

type StatCardType = 'em_aberto' | 'em_andamento' | 'concluidas' | 'total_mes';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    emAberto: 0,
    emAndamento: 0,
    concluidas: 0,
    totalMes: 0,
  });
  const [recentes, setRecentes] = useState<DemandaRecente[]>([]);
  const [porCategoria, setPorCategoria] = useState<CategoriaCount[]>([]);
  const [assessorProd, setAssessorProd] = useState<AssessorProductivity[]>([]);
  const [userRole, setUserRole] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Drill-down state
  const [activeCard, setActiveCard] = useState<StatCardType | null>(null);
  const [drillDownData, setDrillDownData] = useState<DemandaRecente[]>([]);
  const [drillDownLoading, setDrillDownLoading] = useState(false);
  const [gabineteId, setGabineteId] = useState<string | null>(null);

  const supabase = useSupabase();

  const loadDashboard = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id, role')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;
      const gid = userData.gabinete_id;
      setGabineteId(gid);
      setUserRole(userData.role);

      // Busca usuários do gabinete para produtividade
      const { data: cabinetUsers } = await supabase
        .from('usuarios')
        .select('id, nome, role')
        .eq('gabinete_id', gid)
        .eq('ativo', true);

      // Query única: busca demandas com categoria e assessor_id (para stats + gráfico + produtividade)
      const { data: allDemandas } = await supabase
        .from('demandas')
        .select('status, data_criacao, assessor_id, categoria:categorias_demanda(nome)')
        .eq('gabinete_id', gid);

      const now = new Date();
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const ds = allDemandas || [];
      setStats({
        emAberto: ds.filter((d) => d.status === 'em_aberto').length,
        emAndamento: ds.filter((d) =>
          ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)
        ).length,
        concluidas: ds.filter((d) => d.status === 'concluido').length,
        totalMes: ds.filter((d) => d.data_criacao >= firstOfMonth).length,
      });

      // Calcula produtividade por assessor
      const usersList = cabinetUsers || [];
      const productivity: AssessorProductivity[] = usersList
        .filter(u => u.role === 'assessor' || u.role === 'admin_gestor')
        .map(u => {
          const uDemands = ds.filter(d => d.assessor_id === u.id);
          const total = uDemands.length;
          const emAberto = uDemands.filter(d => d.status === 'em_aberto').length;
          const emAndamento = uDemands.filter(d => ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)).length;
          const concluidas = uDemands.filter(d => d.status === 'concluido').length;
          const arquivadas = uDemands.filter(d => d.status === 'arquivado').length;
          const taxaConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;
          return {
            id: u.id,
            nome: u.nome,
            role: u.role,
            total,
            emAberto,
            emAndamento,
            concluidas,
            arquivadas,
            taxaConclusao,
          };
        })
        .sort((a, b) => b.total - a.total);

      setAssessorProd(productivity);

      // Recent demands
      const { data: recentData } = await supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, data_criacao, descricao, categoria:categorias_demanda(nome), cidadao:cidadaos(nome, bairro), assessor:usuarios!demandas_assessor_id_fkey(nome)'
        )
        .eq('gabinete_id', gid)
        .order('data_criacao', { ascending: false })
        .limit(5);

      setRecentes((recentData as unknown as DemandaRecente[]) || []);

      // Contagem por categoria (usando dados já carregados)
      const catMap: Record<string, number> = {};
      ds.forEach((d: Record<string, unknown>) => {
        const cat = d.categoria as { nome: string } | null;
        const catName = cat?.nome || 'Sem categoria';
        catMap[catName] = (catMap[catName] || 0) + 1;
      });

      const catArr = Object.entries(catMap)
        .map(([nome, count]) => ({ nome, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

      setPorCategoria(catArr);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Load drill-down data when a card is clicked
  const handleCardClick = useCallback(async (cardType: StatCardType) => {
    if (activeCard === cardType) {
      setActiveCard(null);
      setDrillDownData([]);
      return;
    }

    setActiveCard(cardType);
    setDrillDownLoading(true);

    try {
      if (!gabineteId) return;

      let query = supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, data_criacao, descricao, categoria:categorias_demanda(nome), cidadao:cidadaos(nome, bairro), assessor:usuarios!demandas_assessor_id_fkey(nome)'
        )
        .eq('gabinete_id', gabineteId)
        .order('data_criacao', { ascending: false })
        .limit(8);

      if (cardType === 'em_aberto') {
        query = query.eq('status', 'em_aberto');
      } else if (cardType === 'em_andamento') {
        query = query.in('status', ['encaminhado_prefeitura', 'em_andamento']);
      } else if (cardType === 'concluidas') {
        query = query.eq('status', 'concluido');
      } else if (cardType === 'total_mes') {
        const now = new Date();
        const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        query = query.gte('data_criacao', firstOfMonth);
      }

      const { data } = await query;
      setDrillDownData((data as unknown as DemandaRecente[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setDrillDownLoading(false);
    }
  }, [activeCard, gabineteId, supabase]);

  // Build filter URL for "Ver todas"
  const getDrillDownFilterUrl = (cardType: StatCardType) => {
    switch (cardType) {
      case 'em_aberto':
        return '/admin/demandas?status=em_aberto';
      case 'em_andamento':
        return '/admin/demandas?status=em_andamento';
      case 'concluidas':
        return '/admin/demandas?status=concluido';
      case 'total_mes':
        return '/admin/demandas';
      default:
        return '/admin/demandas';
    }
  };

  const getDrillDownTitle = (cardType: StatCardType) => {
    switch (cardType) {
      case 'em_aberto': return 'Demandas Em Aberto';
      case 'em_andamento': return 'Demandas Em Andamento';
      case 'concluidas': return 'Demandas Concluídas';
      case 'total_mes': return 'Demandas do Mês';
    }
  };

  const statCards: { label: string; value: number; icon: typeof AlertCircle; color: string; bgColor: string; type: StatCardType }[] = [
    {
      label: 'Em Aberto',
      value: stats.emAberto,
      icon: AlertCircle,
      color: '#6B7280',
      bgColor: '#F3F4F6',
      type: 'em_aberto',
    },
    {
      label: 'Em Andamento',
      value: stats.emAndamento,
      icon: Clock,
      color: '#F59E0B',
      bgColor: '#FEF3C7',
      type: 'em_andamento',
    },
    {
      label: 'Concluídas',
      value: stats.concluidas,
      icon: CheckCircle2,
      color: '#10B981',
      bgColor: '#D1FAE5',
      type: 'concluidas',
    },
    {
      label: 'Total do Mês',
      value: stats.totalMes,
      icon: TrendingUp,
      color: '#3B82F6',
      bgColor: '#DBEAFE',
      type: 'total_mes',
    },
  ];

  const maxCatCount = Math.max(...porCategoria.map((c) => c.count), 1);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          Dashboard
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Visão geral das demandas do gabinete
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <button
            key={stat.label}
            onClick={() => handleCardClick(stat.type)}
            className={`dp-stat-card animate-fade-in-up text-left transition-all duration-200 ${
              activeCard === stat.type
                ? 'ring-2 shadow-lg scale-[1.02]'
                : 'hover:shadow-md hover:scale-[1.01]'
            }`}
            style={
              {
                '--stat-color': stat.color,
                animationDelay: `${index * 0.05}s`,
                ringColor: stat.color,
                cursor: 'pointer',
                ...(activeCard === stat.type
                  ? { boxShadow: `0 4px 20px ${stat.color}30`, borderColor: stat.color }
                  : {}),
              } as React.CSSProperties
            }
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium" style={{ color: '#64748B' }}>
                {stat.label}
              </span>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: stat.bgColor }}
              >
                <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
              </div>
            </div>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-bold" style={{ color: '#0F172A' }}>
                {stat.value}
              </span>
              <ChevronRight
                className={`w-4 h-4 transition-transform duration-200 ${
                  activeCard === stat.type ? 'rotate-90' : ''
                }`}
                style={{ color: '#94A3B8' }}
              />
            </div>
          </button>
        ))}
      </div>

      {/* Drill-down Panel */}
      {activeCard && (
        <div
          className="dp-card overflow-hidden animate-fade-in-up"
          style={{
            borderLeft: `4px solid ${statCards.find(s => s.type === activeCard)?.color || '#1A3C6B'}`,
          }}
        >
          <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: '#E2E8F0' }}>
            <h3 className="text-sm font-semibold flex items-center gap-2" style={{ color: '#0F172A' }}>
              <FileText className="w-4 h-4" style={{ color: statCards.find(s => s.type === activeCard)?.color }} />
              {getDrillDownTitle(activeCard)}
            </h3>
            <div className="flex items-center gap-2">
              <Link
                href={getDrillDownFilterUrl(activeCard)}
                className="dp-btn dp-btn-ghost dp-btn-sm"
                style={{ color: '#3B82F6', fontSize: '12px' }}
              >
                Ver todas →
              </Link>
              <button
                onClick={() => { setActiveCard(null); setDrillDownData([]); }}
                className="p-1 rounded-lg hover:bg-gray-100 transition-colors"
                style={{ color: '#94A3B8' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-2">
            {drillDownLoading ? (
              <div className="p-6 text-center">
                <Loader2 className="w-5 h-5 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
              </div>
            ) : drillDownData.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm" style={{ color: '#94A3B8' }}>Nenhuma demanda nesta categoria.</p>
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: '#F1F5F9' }}>
                {drillDownData.map((d) => {
                  const cfg = DEMANDA_STATUS_CONFIG[d.status];
                  return (
                    <Link
                      key={d.id}
                      href={`/admin/demandas/${d.id}`}
                      className="flex items-center gap-3 px-3 py-3 rounded-lg transition-colors hover:bg-gray-50 group"
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: cfg.bgColor }}
                      >
                        <span className="text-xs font-bold" style={{ color: cfg.textColor }}>
                          #{d.numero_sequencial}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate" style={{ color: '#0F172A' }}>
                          {d.categoria?.nome || 'Sem categoria'}
                        </p>
                        <div className="flex items-center gap-3 mt-0.5">
                          {d.cidadao && (
                            <span className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                              <MapPin className="w-3 h-3" />
                              {d.cidadao.bairro}
                            </span>
                          )}
                          {d.assessor && (
                            <span className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                              <Users className="w-3 h-3" />
                              {d.assessor.nome}
                            </span>
                          )}
                          <span className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                            <Calendar className="w-3 h-3" />
                            {new Date(d.data_criacao).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                        <p className="text-xs mt-1 truncate" style={{ color: '#64748B' }}>
                          {d.descricao}
                        </p>
                      </div>
                      <ChevronRight
                        className="w-4 h-4 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                        style={{ color: '#94A3B8' }}
                      />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart — Demandas por Categoria */}
        <div className="dp-card p-6 animate-fade-in-up stagger-2">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <BarChart3 className="w-4 h-4" style={{ color: '#64748B' }} />
            Por Categoria
          </h2>

          {porCategoria.length === 0 ? (
            <div className="text-center py-8">
              <BarChart3 className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
              <p className="text-sm" style={{ color: '#94A3B8' }}>Sem dados ainda</p>
            </div>
          ) : (
            <div className="space-y-3">
              {porCategoria.map((cat) => (
                <div key={cat.nome}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="truncate" style={{ color: '#475569' }}>
                      {cat.nome}
                    </span>
                    <span className="font-semibold" style={{ color: '#0F172A' }}>
                      {cat.count}
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full overflow-hidden"
                    style={{ background: '#F1F5F9' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${(cat.count / maxCatCount) * 100}%`,
                        background:
                          'linear-gradient(90deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent demands */}
        <div className="dp-card p-6 animate-fade-in-up stagger-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: '#0F172A' }}>
              <FileText className="w-4 h-4" style={{ color: '#64748B' }} />
              Últimas Demandas
            </h2>
            <Link href="/admin/demandas" className="dp-btn dp-btn-ghost dp-btn-sm">
              Ver todas
            </Link>
          </div>

          {recentes.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
              <p className="text-sm" style={{ color: '#94A3B8' }}>
                Nenhuma demanda registrada
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentes.map((d) => {
                const cfg = DEMANDA_STATUS_CONFIG[d.status];
                return (
                  <Link
                    key={d.id}
                    href={`/admin/demandas/${d.id}`}
                    className="flex items-center gap-3 p-3 rounded-lg transition-colors hover:bg-gray-50"
                  >
                    <div
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ background: cfg.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-mono font-semibold"
                          style={{ color: '#94A3B8' }}
                        >
                          #{d.numero_sequencial}
                        </span>
                        <span className="text-sm font-medium truncate" style={{ color: '#0F172A' }}>
                          {d.categoria?.nome}
                        </span>
                      </div>
                      <p className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                        <Users className="w-3 h-3" />
                        {d.assessor?.nome} — {d.cidadao?.bairro}
                      </p>
                    </div>
                    <span
                      className="dp-badge flex-shrink-0"
                      style={{ background: cfg.bgColor, color: cfg.textColor }}
                    >
                      {cfg.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Seção de Produtividade dos Assessores */}
      {(userRole === 'admin_principal' || userRole === 'admin_gestor') && (
        <div className="dp-card p-6 animate-fade-in-up stagger-4">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-base font-semibold flex items-center gap-2" style={{ color: '#0F172A' }}>
              <Award className="w-5 h-5 text-amber-500" />
              Produtividade dos Assessores
            </h2>
            <span className="text-xs" style={{ color: '#64748B' }}>
              Ordenado por total de demandas
            </span>
          </div>

          {assessorProd.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
              <p className="text-sm" style={{ color: '#94A3B8' }}>Nenhum assessor ativo no gabinete.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {assessorProd.map((ap, index) => {
                // Estilos para posições de destaque no ranking
                let rankBadgeBg = 'rgba(148, 163, 184, 0.1)';
                let rankBadgeColor = '#64748B';
                if (index === 0) {
                  rankBadgeBg = '#FEF3C7'; // Ouro
                  rankBadgeColor = '#D97706';
                } else if (index === 1) {
                  rankBadgeBg = '#F1F5F9'; // Prata
                  rankBadgeColor = '#475569';
                } else if (index === 2) {
                  rankBadgeBg = '#FFEDD5'; // Bronze
                  rankBadgeColor = '#EA580C';
                }

                return (
                  <div
                    key={ap.id}
                    className="p-4 rounded-xl border relative overflow-hidden transition-all hover:shadow-md hover:scale-[1.01]"
                    style={{ borderColor: '#E2E8F0', background: 'white' }}
                  >
                    {/* Medalha / Posição do Ranking */}
                    <div
                      className="absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                      style={{ background: rankBadgeBg, color: rankBadgeColor }}
                    >
                      #{index + 1}
                    </div>

                    <div className="pr-8">
                      <p className="font-semibold text-sm truncate" style={{ color: '#0F172A' }}>
                        {ap.nome}
                      </p>
                      <p className="text-xs capitalize" style={{ color: '#94A3B8' }}>
                        {ap.role === 'admin_gestor' ? 'Administrador Interno' : 'Assessor'}
                      </p>
                    </div>

                    {/* Resumo de Contadores */}
                    <div className="grid grid-cols-3 gap-2 my-4 text-center">
                      <div className="p-2 rounded-lg" style={{ background: '#F8FAFC' }}>
                        <p className="text-[10px] font-medium" style={{ color: '#64748B' }}>Total</p>
                        <p className="text-sm font-bold" style={{ color: '#0F172A' }}>{ap.total}</p>
                      </div>
                      <div className="p-2 rounded-lg" style={{ background: '#DBEAFE' }}>
                        <p className="text-[10px] font-medium" style={{ color: '#1D4ED8' }}>Andamento</p>
                        <p className="text-sm font-bold" style={{ color: '#1D4ED8' }}>{ap.emAndamento}</p>
                      </div>
                      <div className="p-2 rounded-lg" style={{ background: '#D1FAE5' }}>
                        <p className="text-[10px] font-medium" style={{ color: '#047857' }}>Concluídas</p>
                        <p className="text-sm font-bold" style={{ color: '#047857' }}>{ap.concluidas}</p>
                      </div>
                    </div>

                    {/* Taxa de Conclusão */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span style={{ color: '#64748B' }}>Taxa de Conclusão</span>
                        <span className="font-semibold" style={{ color: '#0F172A' }}>{ap.taxaConclusao}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${ap.taxaConclusao}%`,
                            background: ap.taxaConclusao > 50 ? '#10B981' : '#F59E0B',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
