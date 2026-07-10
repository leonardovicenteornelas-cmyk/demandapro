'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  FileText,
  Download,
  Calendar,
  Users,
  BarChart3,
  Filter,
  Loader2,
  CheckCircle2,
  Clock,
  Archive,
  AlertCircle,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────────

interface GabineteInfo {
  nomeVereador: string;
  partido: string;
  corPrimaria: string;
  corSecundaria: string;
}

type LoadState = 'idle' | 'pdf' | 'excel';

const MONTH_NAMES = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];

// ─── Helpers ───────────────────────────────────────────────────────────────────

function buildParams(tipo: string, mes: number, ano: number, inicio: string, fim: string): string {
  if (tipo === 'periodo') {
    return `tipo=periodo&inicio=${inicio}&fim=${fim}`;
  }
  return `tipo=${tipo}&mes=${mes}&ano=${ano}`;
}

function periodoLabel(tipo: string, mes: number, ano: number, inicio: string, fim: string): string {
  if (tipo === 'periodo') return `${inicio} a ${fim}`;
  return `${MONTH_NAMES[mes - 1]}/${ano}`;
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function RelatoriosAdminPage() {
  const supabase = useSupabase();

  const now = new Date();
  const [mes, setMes] = useState(now.getMonth() + 1);
  const [ano, setAno] = useState(now.getFullYear());
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');

  const [gabinete, setGabinete] = useState<GabineteInfo | null>(null);
  const [loading, setLoading] = useState<LoadState>('idle');
  const [error, setError] = useState<string | null>(null);

  // Stats preview
  const [stats, setStats] = useState<{
    total: number; concluidas: number; emAberto: number; emAndamento: number; arquivadas: number;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // Load gabinete info once
  const loadGabinete = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data: ud } = await supabase
      .from('usuarios')
      .select('gabinete_id')
      .eq('id', user.id)
      .single();
    if (!ud?.gabinete_id) return;

    const { data: gab } = await supabase
      .from('gabinetes')
      .select('nome_vereador, partido, cor_primaria, cor_secundaria')
      .eq('id', ud.gabinete_id)
      .single();

    if (gab) {
      setGabinete({
        nomeVereador: gab.nome_vereador,
        partido: gab.partido,
        corPrimaria: gab.cor_primaria || '#1A3C6B',
        corSecundaria: gab.cor_secundaria || '#F5A623',
      });
    }
  }, [supabase]);

  // Load stats preview for selected period
  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: ud } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();
      if (!ud?.gabinete_id) return;

      const firstDay = new Date(ano, mes - 1, 1).toISOString();
      const lastDay = new Date(ano, mes, 0, 23, 59, 59).toISOString();

      const { data } = await supabase
        .from('demandas')
        .select('status')
        .eq('gabinete_id', ud.gabinete_id)
        .gte('data_criacao', firstDay)
        .lte('data_criacao', lastDay);

      const list = data || [];
      setStats({
        total: list.length,
        concluidas: list.filter(d => d.status === 'concluido').length,
        emAberto: list.filter(d => d.status === 'em_aberto').length,
        emAndamento: list.filter(d => ['em_andamento', 'encaminhado_prefeitura'].includes(d.status)).length,
        arquivadas: list.filter(d => d.status === 'arquivado').length,
      });
    } finally {
      setStatsLoading(false);
    }
  }, [supabase, mes, ano]);

  useEffect(() => { loadGabinete(); }, [loadGabinete]);
  useEffect(() => { loadStats(); }, [loadStats]);

  // ── PDF Download ──────────────────────────────────────────────────────────────
  async function handlePDF(tipo: string) {
    setError(null);
    setLoading('pdf');
    try {
      const params = buildParams(tipo, mes, ano, inicio, fim);
      const res = await fetch(`/api/relatorios/pdf?${params}`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Erro ao gerar PDF');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `relatorio-${tipo}-${periodoLabel(tipo, mes, ano, inicio, fim).replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao gerar PDF');
    } finally {
      setLoading('idle');
    }
  }

  // ── Excel Download ────────────────────────────────────────────────────────────
  async function handleExcel(tipo: string) {
    setError(null);
    setLoading('excel');
    try {
      const params = buildParams(tipo, mes, ano, inicio, fim);
      const res = await fetch(`/api/relatorios?${params}`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Erro ao buscar dados');
      }
      const { demandas } = await res.json();

      const { gerarRelatorioExcel } = await import('@/lib/excel/gerar-relatorio-excel');
      await gerarRelatorioExcel({
        demandas,
        periodo: periodoLabel(tipo, mes, ano, inicio, fim),
        nomeVereador: gabinete?.nomeVereador || '',
        partido: gabinete?.partido || '',
        corPrimaria: gabinete?.corPrimaria,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao gerar Excel');
    } finally {
      setLoading('idle');
    }
  }

  // ── Report card config ────────────────────────────────────────────────────────
  const reportTypes = [
    {
      id: 'mensal',
      title: 'Relatório Mensal Geral',
      description: 'Resumo completo do gabinete no mês selecionado',
      icon: Calendar,
      color: '#3B82F6',
      bgColor: '#DBEAFE',
    },
    {
      id: 'assessor',
      title: 'Produtividade por Assessor',
      description: 'Demandas registradas e resolvidas por cada assessor',
      icon: Users,
      color: '#10B981',
      bgColor: '#D1FAE5',
    },
    {
      id: 'categoria',
      title: 'Relatório por Categoria',
      description: 'Distribuição de demandas por tipo de solicitação',
      icon: BarChart3,
      color: '#F59E0B',
      bgColor: '#FEF3C7',
    },
    {
      id: 'periodo',
      title: 'Período Personalizado',
      description: 'Filtrar por data específica e exportar',
      icon: Filter,
      color: '#8B5CF6',
      bgColor: '#EDE9FE',
    },
  ];

  const isLoading = loading !== 'idle';

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          Relatórios
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Gere relatórios em PDF e Excel do gabinete
        </p>
      </div>

      {/* Period selector */}
      <div className="dp-card p-4 animate-fade-in-up">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#64748B' }}>
          Período Padrão (Mês/Ano)
        </h2>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Prev month */}
          <button
            className="dp-btn dp-btn-outline dp-btn-sm"
            onClick={() => {
              if (mes === 1) { setMes(12); setAno(a => a - 1); }
              else setMes(m => m - 1);
            }}
            aria-label="Mês anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Month display */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold" style={{ color: '#0F172A', minWidth: 130, textAlign: 'center' }}>
              {MONTH_NAMES[mes - 1]} / {ano}
            </span>
          </div>

          {/* Next month */}
          <button
            className="dp-btn dp-btn-outline dp-btn-sm"
            onClick={() => {
              if (mes === 12) { setMes(1); setAno(a => a + 1); }
              else setMes(m => m + 1);
            }}
            aria-label="Próximo mês"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Stats preview */}
          {statsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin ml-2" style={{ color: '#94A3B8' }} />
          ) : stats ? (
            <div className="flex items-center gap-3 ml-2 flex-wrap">
              {[
                { label: 'Total', value: stats.total, color: '#0F172A', icon: FileText },
                { label: 'Concluídas', value: stats.concluidas, color: '#10B981', icon: CheckCircle2 },
                { label: 'Andamento', value: stats.emAndamento, color: '#F59E0B', icon: Clock },
                { label: 'Em Aberto', value: stats.emAberto, color: '#6B7280', icon: AlertCircle },
                { label: 'Arquivadas', value: stats.arquivadas, color: '#9CA3AF', icon: Archive },
                {
                  label: 'Resolução',
                  value: stats.total > 0 ? `${Math.round((stats.concluidas / stats.total) * 100)}%` : '0%',
                  color: '#3B82F6',
                  icon: TrendingUp,
                },
              ].map(s => (
                <div key={s.label} className="flex items-center gap-1 text-xs">
                  <s.icon className="w-3 h-3" style={{ color: s.color }} />
                  <span style={{ color: s.color }} className="font-bold">{s.value}</span>
                  <span style={{ color: '#94A3B8' }}>{s.label}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Period Customizado (only shown for periodo type) */}
      <div className="dp-card p-4 animate-fade-in-up stagger-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#64748B' }}>
          Período Personalizado (para exportação específica)
        </h2>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <label className="text-xs" style={{ color: '#64748B' }}>De:</label>
            <input
              type="date"
              value={inicio}
              onChange={e => setInicio(e.target.value)}
              className="dp-input text-xs"
              style={{ width: 140 }}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs" style={{ color: '#64748B' }}>Até:</label>
            <input
              type="date"
              value={fim}
              onChange={e => setFim(e.target.value)}
              className="dp-input text-xs"
              style={{ width: 140 }}
            />
          </div>
          <span className="text-xs" style={{ color: '#94A3B8' }}>
            (usado apenas no card &quot;Período Personalizado&quot;)
          </span>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="dp-card p-4 flex items-center gap-3 animate-fade-in" style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
          <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#EF4444' }} />
          <p className="text-sm" style={{ color: '#B91C1C' }}>{error}</p>
          <button className="ml-auto text-xs" style={{ color: '#94A3B8' }} onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {/* Loading overlay */}
      {isLoading && (
        <div className="dp-card p-4 flex items-center gap-3 animate-fade-in" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
          <Loader2 className="w-5 h-5 animate-spin flex-shrink-0" style={{ color: '#0369A1' }} />
          <p className="text-sm" style={{ color: '#0369A1' }}>
            Gerando {loading === 'pdf' ? 'PDF' : 'Excel'}... Aguarde.
          </p>
        </div>
      )}

      {/* Report cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {reportTypes.map((report, index) => (
          <div
            key={report.title}
            className="dp-card p-6 animate-fade-in-up"
            style={{ animationDelay: `${index * 0.05}s` }}
          >
            <div className="flex items-start gap-4">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: report.bgColor }}
              >
                <report.icon className="w-6 h-6" style={{ color: report.color }} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm" style={{ color: '#0F172A' }}>
                  {report.title}
                </h3>
                <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                  {report.description}
                  {report.id !== 'periodo' && (
                    <span style={{ color: report.color }}>
                      {' '}· {MONTH_NAMES[mes - 1]}/{ano}
                    </span>
                  )}
                </p>
                <div className="flex gap-2 mt-4">
                  <button
                    id={`btn-pdf-${report.id}`}
                    className="dp-btn dp-btn-outline dp-btn-sm text-xs"
                    onClick={() => handlePDF(report.id)}
                    disabled={isLoading || (report.id === 'periodo' && (!inicio || !fim))}
                  >
                    {loading === 'pdf' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <FileText className="w-3 h-3" />
                    )}
                    PDF
                  </button>
                  <button
                    id={`btn-excel-${report.id}`}
                    className="dp-btn dp-btn-outline dp-btn-sm text-xs"
                    onClick={() => handleExcel(report.id)}
                    disabled={isLoading || (report.id === 'periodo' && (!inicio || !fim))}
                  >
                    {loading === 'excel' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    Excel
                  </button>
                </div>
                {report.id === 'periodo' && (!inicio || !fim) && (
                  <p className="text-xs mt-2" style={{ color: '#F59E0B' }}>
                    Preencha as datas acima para habilitar.
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
