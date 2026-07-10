'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  FileText,
  BarChart3,
  TrendingUp,
  CheckCircle2,
  Clock,
  Archive,
  AlertCircle,
  Loader2,
  Calendar,
  Download,
  Users,
} from 'lucide-react';
import { type DemandaStatus } from '@/lib/types';

type ExportState = 'idle' | 'pdf' | 'excel';

interface AssessorStat {
  id: string;
  nome: string;
  total: number;
  emAberto: number;
  emAndamento: number;
  concluidas: number;
  arquivadas: number;
}

interface CategoriaCount {
  nome: string;
  count: number;
}

interface MonthlyCount {
  mes: string;
  count: number;
}

export default function RelatoriosAssessorPage() {
  const supabase = useSupabase();
  const [userId, setUserId] = useState<string | null>(null);
  const [isInterno, setIsInterno] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exportState, setExportState] = useState<ExportState>('idle');
  const [exportError, setExportError] = useState<string | null>(null);

  // Meus dados
  const [minhasStats, setMinhasStats] = useState({
    total: 0, emAberto: 0, emAndamento: 0, concluidas: 0, arquivadas: 0,
  });
  const [minhaPorCategoria, setMinhaPorCategoria] = useState<CategoriaCount[]>([]);
  const [minhaMensal, setMinhaMensal] = useState<MonthlyCount[]>([]);

  // Outros assessores (so numeros, sem detalhes)
  const [outrosAssessores, setOutrosAssessores] = useState<AssessorStat[]>([]);

  const loadData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id, pode_registrar_demandas')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;
      setUserId(user.id);
      setIsInterno(userData.pode_registrar_demandas ?? false);

      const gid = userData.gabinete_id;

      // Minhas demandas
      const { data: minhas } = await supabase
        .from('demandas')
        .select('status, data_criacao, categoria:categorias_demanda(nome)')
        .eq('assessor_id', user.id);

      const md = minhas || [];
      setMinhasStats({
        total: md.length,
        emAberto: md.filter(d => d.status === 'em_aberto').length,
        emAndamento: md.filter(d => ['encaminhado_prefeitura', 'em_andamento'].includes(d.status)).length,
        concluidas: md.filter(d => d.status === 'concluido').length,
        arquivadas: md.filter(d => d.status === 'arquivado').length,
      });

      // Por categoria
      const catMap: Record<string, number> = {};
      md.forEach((d: Record<string, unknown>) => {
        const cat = d.categoria as { nome: string } | null;
        const nome = cat?.nome || 'Sem categoria';
        catMap[nome] = (catMap[nome] || 0) + 1;
      });
      setMinhaPorCategoria(
        Object.entries(catMap).map(([nome, count]) => ({ nome, count }))
          .sort((a, b) => b.count - a.count).slice(0, 8)
      );

      // Mensal (ultimos 6 meses)
      const monthly: Record<string, number> = {};
      for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthly[key] = 0;
      }
      md.forEach(d => {
        const key = d.data_criacao.substring(0, 7);
        if (key in monthly) monthly[key]++;
      });
      setMinhaMensal(
        Object.entries(monthly).map(([mes, count]) => ({
          mes: new Date(mes + '-01').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
          count,
        }))
      );

      // Outros assessores do gabinete (so numeros)
      const { data: todasDemandas } = await supabase
        .from('demandas')
        .select('assessor_id, status, assessor:usuarios!demandas_assessor_id_fkey(nome)')
        .eq('gabinete_id', gid);

      const byAssessor: Record<string, AssessorStat> = {};
      (todasDemandas || []).forEach((d: Record<string, unknown>) => {
        const aid = d.assessor_id as string;
        if (aid === user.id) return; // pula o proprio
        const assessorObj = d.assessor as { nome: string } | null;
        if (!byAssessor[aid]) {
          byAssessor[aid] = {
            id: aid,
            nome: assessorObj?.nome || 'Assessor',
            total: 0, emAberto: 0, emAndamento: 0, concluidas: 0, arquivadas: 0,
          };
        }
        byAssessor[aid].total++;
        const status = d.status as DemandaStatus;
        if (status === 'em_aberto') byAssessor[aid].emAberto++;
        else if (['encaminhado_prefeitura', 'em_andamento'].includes(status)) byAssessor[aid].emAndamento++;
        else if (status === 'concluido') byAssessor[aid].concluidas++;
        else if (status === 'arquivado') byAssessor[aid].arquivadas++;
      });

      setOutrosAssessores(
        Object.values(byAssessor).sort((a, b) => b.total - a.total)
      );
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Export handlers ──────────────────────────────────────────────────────────
  async function handlePDF() {
    setExportError(null);
    setExportState('pdf');
    try {
      const now = new Date();
      const mes = now.getMonth() + 1;
      const ano = now.getFullYear();
      const res = await fetch(`/api/relatorios/pdf?tipo=mensal&mes=${mes}&ano=${ano}`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Erro ao gerar PDF');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `meu-relatorio-${mes}-${ano}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Erro ao gerar PDF');
    } finally {
      setExportState('idle');
    }
  }

  async function handleExcel() {
    setExportError(null);
    setExportState('excel');
    try {
      const now = new Date();
      const mes = now.getMonth() + 1;
      const ano = now.getFullYear();
      // Pass assessor_id to filter only my demands
      const assessorParam = userId ? `&assessorId=${userId}` : '';
      const res = await fetch(`/api/relatorios?mes=${mes}&ano=${ano}${assessorParam}`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Erro ao buscar dados');
      }
      const { demandas } = await res.json();
      const { gerarRelatorioExcel } = await import('@/lib/excel/gerar-relatorio-excel');
      await gerarRelatorioExcel({
        demandas,
        periodo: now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
        nomeVereador: 'Meu Gabinete',
        partido: '',
      });
    } catch (e) {
      setExportError(e instanceof Error ? e.message : 'Erro ao gerar Excel');
    } finally {
      setExportState('idle');
    }
  }

  const maxCat = Math.max(...minhaPorCategoria.map(c => c.count), 1);
  const maxMes = Math.max(...minhaMensal.map(m => m.count), 1);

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
        <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>Relatorios</h1>
        <p className="text-sm mt-1" style={{ color: '#64748B' }}>
          Sua producao e o desempenho do gabinete
        </p>
      </div>

      {/* Meus totais */}
      <section className="animate-fade-in-up">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#64748B' }}>
          Minha Producao Total
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total', value: minhasStats.total, color: '#0F172A', bg: '#F8FAFC', icon: FileText },
            { label: 'Concluidas', value: minhasStats.concluidas, color: '#10B981', bg: '#D1FAE5', icon: CheckCircle2 },
            { label: 'Em Aberto', value: minhasStats.emAberto, color: '#6B7280', bg: '#F3F4F6', icon: AlertCircle },
            { label: 'Andamento', value: minhasStats.emAndamento, color: '#F59E0B', bg: '#FEF3C7', icon: Clock },
            { label: 'Arquivadas', value: minhasStats.arquivadas, color: '#9CA3AF', bg: '#F9FAFB', icon: Archive },
            { label: 'Taxa Resolucao', value: minhasStats.total > 0 ? Math.round((minhasStats.concluidas / minhasStats.total) * 100) : 0, color: '#3B82F6', bg: '#DBEAFE', icon: TrendingUp, suffix: '%' },
          ].map(item => (
            <div key={item.label} className="dp-card p-3 text-center">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center mx-auto mb-2" style={{ background: item.bg }}>
                <item.icon className="w-4 h-4" style={{ color: item.color }} />
              </div>
              <p className="text-xl font-bold" style={{ color: item.color }}>
                {item.value}{('suffix' in item) ? item.suffix : ''}
              </p>
              <p className="text-xs mt-0.5" style={{ color: '#94A3B8' }}>{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Mensal */}
      {minhaMensal.length > 0 && (
        <section className="animate-fade-in-up stagger-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
            <Calendar className="w-3.5 h-3.5" />Demandas por Mes
          </h2>
          <div className="dp-card p-4">
            <div className="flex items-end gap-2 h-24">
              {minhaMensal.map(m => (
                <div key={m.mes} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs font-bold" style={{ color: '#0F172A' }}>{m.count || ''}</span>
                  <div className="w-full rounded-t-lg transition-all duration-500" style={{
                    height: `${Math.max((m.count / maxMes) * 72, m.count > 0 ? 8 : 0)}px`,
                    background: 'linear-gradient(180deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
                  }} />
                  <span className="text-[9px]" style={{ color: '#94A3B8' }}>{m.mes}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Por categoria */}
      {minhaPorCategoria.length > 0 && (
        <section className="animate-fade-in-up stagger-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
            <BarChart3 className="w-3.5 h-3.5" />Por Categoria
          </h2>
          <div className="dp-card p-4 space-y-3">
            {minhaPorCategoria.map(cat => (
              <div key={cat.nome}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="truncate font-medium" style={{ color: '#475569' }}>{cat.nome}</span>
                  <span className="font-bold ml-2" style={{ color: '#0F172A' }}>{cat.count}</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                  <div className="h-full rounded-full" style={{
                    width: `${(cat.count / maxCat) * 100}%`,
                    background: 'linear-gradient(90deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
                  }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Outros assessores (apenas numeros) */}
      {outrosAssessores.length > 0 && (
        <section className="animate-fade-in-up stagger-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
            <Users className="w-3.5 h-3.5" />Producao dos Colegas
          </h2>
          <p className="text-xs mb-3" style={{ color: '#94A3B8' }}>Numeros gerais — sem detalhes das demandas</p>
          <div className="space-y-2">
            {outrosAssessores.map(a => (
              <div key={a.id} className="dp-card p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-semibold" style={{ color: '#0F172A' }}>{a.nome}</p>
                  <span className="text-xs font-bold" style={{ color: '#64748B' }}>{a.total} demandas</span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'Aberto', value: a.emAberto, color: '#6B7280' },
                    { label: 'Andamento', value: a.emAndamento, color: '#F59E0B' },
                    { label: 'Concluidas', value: a.concluidas, color: '#10B981' },
                    { label: 'Arquivadas', value: a.arquivadas, color: '#9CA3AF' },
                  ].map(item => (
                    <div key={item.label} className="rounded-lg p-1.5" style={{ background: '#F8FAFC' }}>
                      <p className="text-sm font-bold" style={{ color: item.color }}>{item.value}</p>
                      <p className="text-[9px]" style={{ color: '#94A3B8' }}>{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Export section */}
      <section className="animate-fade-in-up stagger-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2" style={{ color: '#64748B' }}>
          <Download className="w-3.5 h-3.5" />Exportar Relatório
        </h2>

        {exportError && (
          <div className="dp-card p-3 mb-3 flex items-center gap-2" style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
            <AlertCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#EF4444' }} />
            <p className="text-xs" style={{ color: '#B91C1C' }}>{exportError}</p>
            <button className="ml-auto text-xs" style={{ color: '#94A3B8' }} onClick={() => setExportError(null)}>✕</button>
          </div>
        )}

        {exportState !== 'idle' && (
          <div className="dp-card p-3 mb-3 flex items-center gap-2" style={{ background: '#F0F9FF', border: '1px solid #BAE6FD' }}>
            <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" style={{ color: '#0369A1' }} />
            <p className="text-xs" style={{ color: '#0369A1' }}>Gerando {exportState === 'pdf' ? 'PDF' : 'Excel'}... Aguarde.</p>
          </div>
        )}

        <div className="dp-card p-4">
          <p className="text-xs mb-4" style={{ color: '#64748B' }}>
            Exporta todas as demandas do mês atual em que você é o assessor responsável.
          </p>
          <div className="flex gap-3">
            <button
              id="btn-export-pdf-assessor"
              className="dp-btn dp-btn-primary dp-btn-sm flex-1"
              onClick={handlePDF}
              disabled={exportState !== 'idle'}
            >
              {exportState === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              Baixar PDF
            </button>
            <button
              id="btn-export-excel-assessor"
              className="dp-btn dp-btn-outline dp-btn-sm flex-1"
              onClick={handleExcel}
              disabled={exportState !== 'idle'}
            >
              {exportState === 'excel' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Baixar Excel
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}