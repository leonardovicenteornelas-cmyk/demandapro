import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createElement } from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { RelatorioPDFDocument, type RelatorioData } from '@/lib/pdf/relatorio-pdf';

async function buildRelatorioData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  gabineteId: string,
  params: { tipo: string; inicio?: string; fim?: string; mes?: string; ano?: string }
): Promise<RelatorioData | null> {
  // Fetch gabinete info
  const { data: gab } = await supabase
    .from('gabinetes')
    .select('nome_vereador, partido, cor_primaria, cor_secundaria, camara:camaras(cidade)')
    .eq('id', gabineteId)
    .single();

  if (!gab) return null;

  // Build date filter
  let dataInicio: string | null = null;
  let dataFim: string | null = null;
  let periodoLabel = '';

  if (params.inicio && params.fim) {
    dataInicio = params.inicio;
    dataFim = params.fim;
    periodoLabel = `${new Date(params.inicio + 'T00:00:00').toLocaleDateString('pt-BR')} – ${new Date(params.fim + 'T00:00:00').toLocaleDateString('pt-BR')}`;
  } else if (params.mes && params.ano) {
    const m = parseInt(params.mes);
    const a = parseInt(params.ano);
    const firstDay = new Date(a, m - 1, 1);
    const lastDay = new Date(a, m, 0);
    dataInicio = firstDay.toISOString().split('T')[0];
    dataFim = lastDay.toISOString().split('T')[0];
    periodoLabel = firstDay.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  } else {
    // Default: current month
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    dataInicio = firstDay.toISOString().split('T')[0];
    dataFim = lastDay.toISOString().split('T')[0];
    periodoLabel = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  // Fetch demandas
  let query = supabase
    .from('demandas')
    .select(`
      id,
      numero_sequencial,
      status,
      data_criacao,
      assessor:usuarios!demandas_assessor_id_fkey(nome),
      cidadao:cidadaos(nome),
      categoria:categorias_demanda(nome)
    `)
    .eq('gabinete_id', gabineteId)
    .order('numero_sequencial', { ascending: true });

  if (dataInicio) query = query.gte('data_criacao', dataInicio);
  if (dataFim) query = query.lte('data_criacao', dataFim + 'T23:59:59');

  const { data: demandas } = await query;
  const list = demandas || [];

  // Aggregates
  const total = list.length;
  const concluidas = list.filter(d => d.status === 'concluido').length;
  const emAberto = list.filter(d => d.status === 'em_aberto').length;
  const emAndamento = list.filter(d => ['em_andamento', 'encaminhado_prefeitura'].includes(d.status)).length;
  const arquivadas = list.filter(d => d.status === 'arquivado').length;

  // Por categoria
  const catMap: Record<string, number> = {};
  list.forEach((d: Record<string, unknown>) => {
    const cat = d.categoria as { nome: string } | null;
    const nome = cat?.nome || 'Sem categoria';
    catMap[nome] = (catMap[nome] || 0) + 1;
  });
  const porCategoria = Object.entries(catMap)
    .map(([nome, count]) => ({ nome, count }))
    .sort((a, b) => b.count - a.count);

  // Por assessor
  const assessorMap: Record<string, {
    nome: string; total: number; concluidas: number; emAberto: number; emAndamento: number; arquivadas: number;
  }> = {};
  list.forEach((d: Record<string, unknown>) => {
    const av = d.assessor as { nome: string } | null;
    const nome = av?.nome || 'Assessor';
    if (!assessorMap[nome]) {
      assessorMap[nome] = { nome, total: 0, concluidas: 0, emAberto: 0, emAndamento: 0, arquivadas: 0 };
    }
    assessorMap[nome].total++;
    const status = d.status as string;
    if (status === 'concluido') assessorMap[nome].concluidas++;
    else if (status === 'em_aberto') assessorMap[nome].emAberto++;
    else if (['em_andamento', 'encaminhado_prefeitura'].includes(status)) assessorMap[nome].emAndamento++;
    else if (status === 'arquivado') assessorMap[nome].arquivadas++;
  });
  const porAssessor = Object.values(assessorMap).sort((a, b) => b.total - a.total);

  // Demanda rows
  const demandasRows = list.map((d: Record<string, unknown>) => ({
    numero: d.numero_sequencial as number,
    cidadao: (d.cidadao as { nome: string } | null)?.nome || '—',
    categoria: (d.categoria as { nome: string } | null)?.nome || '—',
    assessor: (d.assessor as { nome: string } | null)?.nome || '—',
    status: d.status as string,
    dataCriacao: d.data_criacao as string,
  }));

  // Supabase returns camara as array when using FK join syntax
  const camaraObj = Array.isArray(gab.camara)
    ? (gab.camara[0] as { cidade: string } | undefined)
    : (gab.camara as { cidade: string } | null);

  return {
    nomeVereador: gab.nome_vereador,
    partido: gab.partido,
    corPrimaria: gab.cor_primaria || '#1A3C6B',
    corSecundaria: gab.cor_secundaria || '#F5A623',
    cidadeCamara: camaraObj?.cidade || '',
    periodo: periodoLabel,
    totalDemandas: total,
    concluidas,
    emAberto,
    emAndamento,
    arquivadas,
    porAssessor,
    porCategoria,
    demandas: demandasRows,
    tipo: (params.tipo as RelatorioData['tipo']) || 'mensal',
  };
}

// GET /api/relatorios/pdf?tipo=mensal&mes=7&ano=2026
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { data: userData } = await supabase
      .from('usuarios')
      .select('gabinete_id, role')
      .eq('id', user.id)
      .single();

    if (!userData?.gabinete_id) {
      return NextResponse.json({ error: 'Gabinete não encontrado' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const tipo = searchParams.get('tipo') || 'mensal';
    const mes = searchParams.get('mes') || undefined;
    const ano = searchParams.get('ano') || undefined;
    const inicio = searchParams.get('inicio') || undefined;
    const fim = searchParams.get('fim') || undefined;

    const relData = await buildRelatorioData(supabase, userData.gabinete_id, {
      tipo,
      mes,
      ano,
      inicio,
      fim,
    });

    if (!relData) {
      return NextResponse.json({ error: 'Erro ao buscar dados' }, { status: 500 });
    }

    // Generate PDF
    const element = createElement(RelatorioPDFDocument, { data: relData });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfBuffer = await renderToBuffer(element as any);

    const fileName = `relatorio-${tipo}-${relData.periodo.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    // Convert Buffer to Uint8Array for NextResponse compatibility
    const uint8Array = new Uint8Array(pdfBuffer);

    return new NextResponse(uint8Array, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': String(uint8Array.length),
      },
    });
  } catch (err) {
    console.error('[API /relatorios/pdf]', err);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
