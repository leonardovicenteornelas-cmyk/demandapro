'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { FilePlus, Clock, MapPin, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface DemandaSimples {
  id: string;
  numero_sequencial: number;
  descricao: string;
  status: DemandaStatus;
  encaminhado_para: string | null;
  data_criacao: string;
  categoria: { nome: string; icone: string } | null;
  cidadao: { nome: string; bairro: string } | null;
}

export default function AssessorHomePage() {
  const [nomeAssessor, setNomeAssessor] = useState('');
  const [demandas, setDemandas] = useState<DemandaSimples[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = useSupabase();

  const loadData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('usuarios')
        .select('nome')
        .eq('id', user.id)
        .single();

      if (userData) setNomeAssessor(userData.nome);

      const { data } = await supabase
        .from('demandas')
        .select('id, numero_sequencial, descricao, status, encaminhado_para, data_criacao, categoria:categorias_demanda(nome, icone), cidadao:cidadaos(nome, bairro)')
        .eq('assessor_id', user.id)
        .order('data_criacao', { ascending: false })
        .limit(10);

      setDemandas((data as unknown as DemandaSimples[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const firstName = nomeAssessor.split(' ')[0] || 'Assessor';

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="animate-fade-in pt-2">
        <p className="text-sm" style={{ color: '#64748B' }}>Olá,</p>
        <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>
          {firstName}! 👋
        </h1>
      </div>

      {/* Big CTA */}
      <Link href="/assessor/nova-demanda" className="block">
        <div
          className="dp-card-interactive dp-card p-6 text-center cursor-pointer animate-fade-in-up"
          style={{
            background: 'linear-gradient(135deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
            border: 'none',
          }}
        >
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3"
            style={{ background: 'rgba(255, 255, 255, 0.2)', backdropFilter: 'blur(10px)' }}
          >
            <FilePlus className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-bold text-white">Registrar Nova Demanda</h2>
          <p className="text-sm mt-1" style={{ color: 'rgba(255,255,255,0.8)' }}>
            Toque para iniciar um novo atendimento
          </p>
        </div>
      </Link>

      {/* Recent demands */}
      <div className="animate-fade-in-up stagger-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider mb-3" style={{ color: '#64748B' }}>
          Últimos Registros
        </h3>

        {loading ? (
          <div className="text-center py-8">
            <Loader2 className="w-6 h-6 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : demandas.length === 0 ? (
          <div className="dp-card p-8 text-center">
            <Clock className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Você ainda não registrou nenhuma demanda.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {demandas.map((d, index) => {
              const statusCfg = DEMANDA_STATUS_CONFIG[d.status];
              return (
                <div
                  key={d.id}
                  className="dp-card p-4 animate-fade-in"
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-mono font-semibold" style={{ color: '#94A3B8' }}>
                          #{d.numero_sequencial}
                        </span>
                        <span
                          className="dp-badge"
                          style={{ background: statusCfg.bgColor, color: statusCfg.textColor }}
                        >
                          {statusCfg.label}
                        </span>
                      </div>
                      <p className="text-sm font-medium truncate" style={{ color: '#0F172A' }}>
                        {d.categoria?.nome || 'Sem categoria'}
                      </p>
                      {d.cidadao && (
                        <p className="text-xs flex items-center gap-1 mt-1" style={{ color: '#94A3B8' }}>
                          <MapPin className="w-3 h-3" />
                          {d.cidadao.bairro || 'Sem endereço'} — {d.cidadao.nome}
                        </p>
                      )}
                      {d.encaminhado_para && (
                        <p className="text-xs font-semibold mt-1.5 flex items-center gap-1.5" style={{ color: '#0284C7' }}>
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
                          Encaminhada para: {d.encaminhado_para}
                        </p>
                      )}
                    </div>
                    <span className="text-xs flex-shrink-0" style={{ color: '#94A3B8' }}>
                      {new Date(d.data_criacao).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
