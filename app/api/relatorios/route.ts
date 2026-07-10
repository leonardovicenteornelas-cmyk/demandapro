import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET /api/relatorios?tipo=mensal&mes=7&ano=2026
// Returns JSON data for Excel generation on the client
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
    const mes = searchParams.get('mes');
    const ano = searchParams.get('ano');
    const inicio = searchParams.get('inicio');
    const fim = searchParams.get('fim');
    const assessorId = searchParams.get('assessorId');

    // Build date filter
    let dataInicio: string | null = null;
    let dataFim: string | null = null;

    if (inicio && fim) {
      dataInicio = inicio;
      dataFim = fim;
    } else if (mes && ano) {
      const m = parseInt(mes);
      const a = parseInt(ano);
      const firstDay = new Date(a, m - 1, 1);
      const lastDay = new Date(a, m, 0);
      dataInicio = firstDay.toISOString().split('T')[0];
      dataFim = lastDay.toISOString().split('T')[0];
    } else {
      // Default: current month
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      dataInicio = firstDay.toISOString().split('T')[0];
      dataFim = lastDay.toISOString().split('T')[0];
    }

    // Fetch demandas with relations
    let query = supabase
      .from('demandas')
      .select(`
        id,
        numero_sequencial,
        status,
        data_criacao,
        descricao,
        encaminhado_para,
        assessor:usuarios!demandas_assessor_id_fkey(nome, email),
        cidadao:cidadaos(nome, telefone_celular, bairro, cidade),
        categoria:categorias_demanda(nome)
      `)
      .eq('gabinete_id', userData.gabinete_id)
      .order('numero_sequencial', { ascending: true });

    if (dataInicio) query = query.gte('data_criacao', dataInicio);
    if (dataFim) query = query.lte('data_criacao', dataFim + 'T23:59:59');
    if (assessorId) query = query.eq('assessor_id', assessorId);

    const { data: demandas, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ demandas: demandas || [], dataInicio, dataFim });
  } catch (err) {
    console.error('[API /relatorios]', err);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
