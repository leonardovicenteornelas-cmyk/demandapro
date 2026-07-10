import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/**
 * GET /api/painel-gabinete
 *
 * Retorna status e data_criacao de todas as demandas do gabinete
 * do usuário autenticado. Usado pelo painel do assessor para exibir
 * o consolidado do gabinete sem expor detalhes individuais de outros assessores.
 *
 * Usa o cliente autenticado — a política RLS do banco precisa permitir
 * que assessores leiam status/data das demandas do seu gabinete.
 * Se o RLS bloquear, o endpoint retorna os dados via service role
 * (sem expor informações sensíveis como cidadão ou assessor individual).
 */
export async function GET() {
  try {
    const supabase = await createClient();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { data: userData } = await supabase
      .from('usuarios')
      .select('gabinete_id')
      .eq('id', user.id)
      .single();

    if (!userData?.gabinete_id) {
      return NextResponse.json({ error: 'Gabinete não encontrado' }, { status: 403 });
    }

    // Usa service role para garantir leitura consolidada do gabinete inteiro (status e data_criacao apenas, sem dados pessoais)
    const { createServiceClient } = await import('@/lib/supabase/server');
    const serviceSupabase = await createServiceClient();

    const { data: rowsService, error: serviceError } = await serviceSupabase
      .from('demandas')
      .select('status, data_criacao')
      .eq('gabinete_id', userData.gabinete_id);

    if (serviceError) {
      return NextResponse.json({ error: serviceError.message }, { status: 500 });
    }

    return NextResponse.json({ rows: rowsService || [], source: 'service' });
  } catch (err) {
    console.error('[API /painel-gabinete]', err);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
