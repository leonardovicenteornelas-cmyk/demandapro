'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  Search,
  Filter,
  Loader2,
  FileText,
  Download,
  ChevronLeft,
  ChevronRight,
  MapPin,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface DemandaRow {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  descricao: string;
  data_criacao: string;
  categoria: { nome: string; icone: string } | null;
  cidadao: { nome: string; bairro: string; rua: string } | null;
  assessor: { nome: string } | null;
}

const PER_PAGE = 20;

export default function DemandasPage() {
  const [demandas, setDemandas] = useState<DemandaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSearch, setFilterSearch] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [filterAssessor, setFilterAssessor] = useState('');

  // Assessors list for filter dropdown
  const [assessoresList, setAssessoresList] = useState<{ id: string; nome: string }[]>([]);

  const supabase = useSupabase();

  const loadDemandas = useCallback(async () => {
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

      let query = supabase
        .from('demandas')
        .select(
          'id, numero_sequencial, status, descricao, data_criacao, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro, rua), assessor:usuarios!demandas_assessor_id_fkey(nome)',
          { count: 'exact' }
        )
        .eq('gabinete_id', userData.gabinete_id)
        .order('data_criacao', { ascending: false });

      if (filterStatus) query = query.eq('status', filterStatus);
      if (filterDateStart) query = query.gte('data_criacao', filterDateStart);
      if (filterDateEnd) query = query.lte('data_criacao', `${filterDateEnd}T23:59:59`);
      if (filterAssessor) query = query.eq('assessor_id', filterAssessor);
      if (filterSearch) {
        const trimmed = filterSearch.trim();
        if (/^\d+$/.test(trimmed)) {
          // Búsca por número sequencial exato
          query = query.eq('numero_sequencial', parseInt(trimmed, 10));
        } else {
          // Búsca textual: descrição via ilike
          query = query.ilike('descricao', `%${trimmed}%`);
        }
      }

      const from = (page - 1) * PER_PAGE;
      query = query.range(from, from + PER_PAGE - 1);

      const { data, count } = await query;

      setDemandas((data as unknown as DemandaRow[]) || []);
      setTotal(count || 0);

      // Carrega lista de assessores do gabinete para o filtro
      const { data: assessData } = await supabase
        .from('usuarios')
        .select('id, nome')
        .eq('gabinete_id', userData.gabinete_id)
        .in('role', ['assessor', 'admin_principal', 'admin_gestor'])
        .eq('ativo', true)
        .order('nome');
      if (assessData) setAssessoresList(assessData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase, page, filterStatus, filterDateStart, filterDateEnd, filterSearch, filterAssessor]);

  useEffect(() => {
    loadDemandas();
  }, [loadDemandas]);

  const totalPages = Math.ceil(total / PER_PAGE);

  // ── Exportar para Excel ──────────────────────────────────────────
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) return;

      // Busca TODAS as demandas (sem paginação) com os filtros ativos
      let query = supabase
        .from('demandas')
        .select(
          'numero_sequencial, status, descricao, data_criacao, encaminhado_para, providencias_tomadas, categoria:categorias_demanda(nome), cidadao:cidadaos(nome, bairro, rua, numero, cidade, estado, telefone_celular, telefone_comercial, email), assessor:usuarios!demandas_assessor_id_fkey(nome)'
        )
        .eq('gabinete_id', userData.gabinete_id)
        .order('data_criacao', { ascending: false });

      if (filterStatus) query = query.eq('status', filterStatus);
      if (filterDateStart) query = query.gte('data_criacao', filterDateStart);
      if (filterDateEnd) query = query.lte('data_criacao', `${filterDateEnd}T23:59:59`);
      if (filterSearch) {
        const trimmed = filterSearch.trim();
        if (/^\d+$/.test(trimmed)) {
          query = query.eq('numero_sequencial', parseInt(trimmed, 10));
        } else {
          query = query.ilike('descricao', `%${trimmed}%`);
        }
      }

      const { data } = await query;
      if (!data || data.length === 0) return;

      // Gera Excel com exceljs (importação dinâmica para não aumentar bundle do servidor)
      const ExcelJS = (await import('exceljs')).default;
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'DemandaPro';
      const sheet = workbook.addWorksheet('Demandas');

      sheet.columns = [
        { header: 'Nº', key: 'numero', width: 8 },
        { header: 'Data', key: 'data', width: 14 },
        { header: 'Status', key: 'status', width: 22 },
        { header: 'Categoria', key: 'categoria', width: 22 },
        { header: 'Cidadão', key: 'cidadao', width: 28 },
        { header: 'Bairro', key: 'bairro', width: 20 },
        { header: 'Endereço', key: 'endereco', width: 30 },
        { header: 'Telefone', key: 'telefone', width: 16 },
        { header: 'Encaminhado para', key: 'encaminhado', width: 25 },
        { header: 'Assessor', key: 'assessor', width: 22 },
        { header: 'Descrição', key: 'descricao', width: 50 },
        { header: 'Providências', key: 'providencias', width: 40 },
      ];

      // Cabeçalho em negrito
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1A3C6B' },
      };
      sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

      const statusLabels: Record<string, string> = {
        em_aberto: 'Em Aberto',
        encaminhado_prefeitura: 'Encaminhado à Prefeitura',
        em_andamento: 'Em Andamento',
        concluido: 'Concluído',
        arquivado: 'Arquivado',
      };

      (data as unknown as DemandaRow[]).forEach((d) => {
        const cidadao = d.cidadao as (DemandaRow['cidadao'] & { numero?: string | null; cidade?: string; estado?: string; telefone_celular?: string | null; telefone_comercial?: string | null; email?: string | null }) | null;
        const endereco = [
          cidadao?.rua,
          cidadao?.numero,
          cidadao?.bairro,
          cidadao?.cidade,
          cidadao?.estado,
        ].filter(Boolean).join(', ');

        sheet.addRow({
          numero: d.numero_sequencial,
          data: new Date(d.data_criacao).toLocaleDateString('pt-BR'),
          status: statusLabels[d.status] || d.status,
          categoria: d.categoria?.nome || '',
          cidadao: cidadao?.nome || '',
          bairro: cidadao?.bairro || '',
          endereco,
          telefone: cidadao?.telefone_celular || cidadao?.telefone_comercial || '',
          encaminhado: (d as unknown as Record<string, string>).encaminhado_para || '',
          assessor: d.assessor?.nome || '',
          descricao: d.descricao || '',
          providencias: (d as unknown as Record<string, string>).providencias_tomadas || '',
        });
      });

      // Download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `demandas-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erro ao exportar:', err);
    } finally {
      setExporting(false);
    }
  };


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Demandas
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            {total} demanda{total !== 1 ? 's' : ''} no gabinete
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`dp-btn ${showFilters ? 'dp-btn-primary' : 'dp-btn-outline'} dp-btn-sm`}
          >
            <Filter className="w-4 h-4" /> Filtros
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="dp-btn dp-btn-outline dp-btn-sm"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {exporting ? 'Exportando...' : 'Exportar'}
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative animate-fade-in">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
        <input
          type="text"
          placeholder="Buscar por cidadão, bairro, descrição ou nº..."
          value={filterSearch}
          onChange={(e) => { setFilterSearch(e.target.value); setPage(1); }}
          className="dp-input pl-10"
        />
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="dp-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in">
          <div>
            <label className="dp-label">Assessor</label>
            <select value={filterAssessor}
              onChange={(e) => { setFilterAssessor(e.target.value); setPage(1); }}
              className="dp-input dp-select">
              <option value="">Todos os assessores</option>
              {assessoresList.map(a => (
                <option key={a.id} value={a.id}>{a.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="dp-label">Status</label>
            <select value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
              className="dp-input dp-select">
              <option value="">Todos</option>
              <option value="em_aberto">Em Aberto</option>
              <option value="encaminhado_prefeitura">Encaminhado à Prefeitura</option>
              <option value="em_andamento">Em Andamento</option>
              <option value="concluido">Concluído</option>
              <option value="arquivado">Arquivado</option>
            </select>
          </div>
          <div>
            <label className="dp-label">Data início</label>
            <input type="date" value={filterDateStart}
              onChange={(e) => { setFilterDateStart(e.target.value); setPage(1); }}
              className="dp-input" />
          </div>
          <div>
            <label className="dp-label">Data fim</label>
            <input type="date" value={filterDateEnd}
              onChange={(e) => { setFilterDateEnd(e.target.value); setPage(1); }}
              className="dp-input" />
          </div>
        </div>
      )}

      {/* Table */}
      <div className="dp-card overflow-hidden animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : demandas.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhuma demanda encontrada.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="dp-table">
                <thead>
                  <tr>
                    <th>Nº</th>
                    <th>Categoria</th>
                    <th>Cidadão</th>
                    <th>Assessor</th>
                    <th>Data</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {demandas.map((d) => {
                    const cfg = DEMANDA_STATUS_CONFIG[d.status];
                    return (
                      <tr key={d.id} className="cursor-pointer"
                        onClick={() => window.location.href = `/admin/demandas/${d.id}`}>
                        <td className="font-mono font-semibold" style={{ color: '#64748B' }}>
                          #{d.numero_sequencial}
                        </td>
                        <td className="font-medium">{d.categoria?.nome}</td>
                        <td>
                          <div>
                            <p className="text-sm">{d.cidadao?.nome}</p>
                            <p className="text-xs flex items-center gap-1" style={{ color: '#94A3B8' }}>
                              <MapPin className="w-3 h-3" />
                              {d.cidadao?.bairro}
                            </p>
                          </div>
                        </td>
                        <td style={{ color: '#64748B' }}>{d.assessor?.nome}</td>
                        <td style={{ color: '#64748B' }}>
                          {new Date(d.data_criacao).toLocaleDateString('pt-BR')}
                        </td>
                        <td>
                          <span className="dp-badge"
                            style={{ background: cfg.bgColor, color: cfg.textColor }}>
                            {cfg.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-2 p-3">
              {demandas.map((d) => {
                const cfg = DEMANDA_STATUS_CONFIG[d.status];
                return (
                  <Link key={d.id} href={`/admin/demandas/${d.id}`}
                    className="block p-3 rounded-lg border transition-colors hover:bg-gray-50"
                    style={{ borderColor: '#E2E8F0' }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold" style={{ color: '#94A3B8' }}>
                          #{d.numero_sequencial}
                        </span>
                        <span className="text-sm font-medium" style={{ color: '#0F172A' }}>
                          {d.categoria?.nome}
                        </span>
                      </div>
                      <span className="dp-badge"
                        style={{ background: cfg.bgColor, color: cfg.textColor }}>
                        {cfg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs" style={{ color: '#64748B' }}>
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" /> {d.cidadao?.nome}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {d.cidadao?.bairro}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="dp-btn dp-btn-outline dp-btn-sm"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm" style={{ color: '#64748B' }}>
            Página {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="dp-btn dp-btn-outline dp-btn-sm"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
