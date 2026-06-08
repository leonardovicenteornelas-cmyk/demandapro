import { createClient } from '@/lib/supabase/server';
import {
  Landmark,
  Building2,
  FileText,
  Users,
  TrendingUp,
} from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Painel Master',
};

async function getStats() {
  const supabase = await createClient();

  const [camarasRes, gabinetesRes, demandasRes, usuariosRes] = await Promise.all([
    supabase.from('camaras').select('id', { count: 'exact', head: true }),
    supabase.from('gabinetes').select('id, ativo', { count: 'exact' }),
    supabase.from('demandas').select('id', { count: 'exact', head: true }),
    supabase.from('usuarios').select('id, ativo', { count: 'exact' }),
  ]);

  const gabinetesAtivos = gabinetesRes.data?.filter(g => g.ativo).length || 0;
  const usuariosAtivos = usuariosRes.data?.filter(u => u.ativo).length || 0;

  return {
    totalCamaras: camarasRes.count || 0,
    totalGabinetes: gabinetesRes.count || 0,
    gabinetesAtivos,
    totalDemandas: demandasRes.count || 0,
    totalUsuarios: usuariosRes.count || 0,
    usuariosAtivos,
  };
}

async function getRecentGabinetes() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('gabinetes')
    .select('id, nome_vereador, partido, ativo, created_at, camara:camaras(nome, cidade)')
    .order('created_at', { ascending: false })
    .limit(5);
  return data || [];
}

export default async function MasterPainelPage() {
  const stats = await getStats();
  const recentGabinetes = await getRecentGabinetes();

  const statCards = [
    {
      label: 'Câmaras',
      value: stats.totalCamaras,
      icon: Landmark,
      color: '#3B82F6',
      bgColor: '#DBEAFE',
    },
    {
      label: 'Gabinetes Ativos',
      value: `${stats.gabinetesAtivos}/${stats.totalGabinetes}`,
      icon: Building2,
      color: '#10B981',
      bgColor: '#D1FAE5',
    },
    {
      label: 'Total de Demandas',
      value: stats.totalDemandas,
      icon: FileText,
      color: '#F59E0B',
      bgColor: '#FEF3C7',
    },
    {
      label: 'Usuários Ativos',
      value: `${stats.usuariosAtivos}/${stats.totalUsuarios}`,
      icon: Users,
      color: '#8B5CF6',
      bgColor: '#EDE9FE',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          Painel Master
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Visão geral de todo o sistema DemandaPro
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <div
            key={stat.label}
            className="dp-stat-card animate-fade-in-up"
            style={{ '--stat-color': stat.color, animationDelay: `${index * 0.05}s` } as React.CSSProperties}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium" style={{ color: '#64748B' }}>
                {stat.label}
              </span>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: stat.bgColor }}>
                <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
              </div>
            </div>
            <span className="text-3xl font-bold" style={{ color: '#0F172A' }}>
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Recent Gabinetes */}
      <div className="dp-card p-6 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
            Últimos Gabinetes
          </h2>
          <a href="/master/gabinetes" className="dp-btn dp-btn-ghost dp-btn-sm">
            Ver todos <TrendingUp className="w-4 h-4" />
          </a>
        </div>

        {recentGabinetes.length === 0 ? (
          <div className="text-center py-12">
            <Building2 className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum gabinete cadastrado ainda.
            </p>
            <a href="/master/gabinetes" className="dp-btn dp-btn-primary dp-btn-sm mt-4 inline-flex">
              Criar primeiro gabinete
            </a>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Vereador</th>
                  <th>Partido</th>
                  <th>Câmara</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentGabinetes.map((g: Record<string, unknown>) => {
                  const camara = g.camara as Record<string, string> | null;
                  return (
                    <tr key={g.id as string}>
                      <td className="font-medium">{g.nome_vereador as string}</td>
                      <td style={{ color: '#64748B' }}>{(g.partido as string) || '—'}</td>
                      <td style={{ color: '#64748B' }}>
                        {camara ? `${camara.nome} — ${camara.cidade}` : '—'}
                      </td>
                      <td>
                        <span className={`dp-badge ${g.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'}`}>
                          {g.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
