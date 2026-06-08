'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  ArrowLeft,
  MapPin,
  Phone,
  Mail,
  Briefcase,
  Calendar,
  Loader2,
  User,
  FileText,
  Clock,
} from 'lucide-react';
import Link from 'next/link';
import { DEMANDA_STATUS_CONFIG, type DemandaStatus } from '@/lib/types';

interface CidadaoFull {
  id: string;
  nome: string;
  data_nascimento: string | null;
  rua: string;
  numero: string | null;
  bairro: string;
  cep: string | null;
  cidade: string;
  estado: string;
  telefone_comercial: string | null;
  telefone_celular: string | null;
  email: string | null;
  profissao: string | null;
  indicacao: string | null;
  created_at: string;
}

interface DemandaCidadao {
  id: string;
  numero_sequencial: number;
  status: DemandaStatus;
  descricao: string;
  data_criacao: string;
  categoria: { nome: string } | null;
  assessor: { nome: string } | null;
}

export default function CidadaoDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [cidadao, setCidadao] = useState<CidadaoFull | null>(null);
  const [demandas, setDemandas] = useState<DemandaCidadao[]>([]);
  const [loading, setLoading] = useState(true);

  const supabase = useSupabase();

  const loadData = useCallback(async () => {
    try {
      const { data: c } = await supabase
        .from('cidadaos')
        .select('*')
        .eq('id', id)
        .single();

      setCidadao(c as CidadaoFull);

      const { data: d } = await supabase
        .from('demandas')
        .select('id, numero_sequencial, status, descricao, data_criacao, categoria:categorias_demanda(nome), assessor:usuarios!demandas_assessor_id_fkey(nome)')
        .eq('cidadao_id', id)
        .order('data_criacao', { ascending: false });

      setDemandas((d as unknown as DemandaCidadao[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase, id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  if (!cidadao) {
    return (
      <div className="text-center py-20">
        <User className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
        <p style={{ color: '#64748B' }}>Cidadão não encontrado.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3 animate-fade-in">
        <Link href="/admin/cidadaos" className="p-2 rounded-lg hover:bg-gray-100">
          <ArrowLeft className="w-5 h-5" style={{ color: '#64748B' }} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold" style={{ color: '#0F172A' }}>{cidadao.nome}</h1>
          <p className="text-sm" style={{ color: '#64748B' }}>
            {demandas.length} atendimento{demandas.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dados pessoais */}
        <div className="dp-card p-6 animate-fade-in-up">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <User className="w-4 h-4" style={{ color: '#64748B' }} />
            Dados Pessoais
          </h2>
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs" style={{ color: '#94A3B8' }}>Endereço</p>
              <p style={{ color: '#475569' }}>
                <MapPin className="w-3 h-3 inline mr-1" />
                {cidadao.rua}{cidadao.numero ? `, ${cidadao.numero}` : ''} — {cidadao.bairro}
              </p>
              <p className="text-xs" style={{ color: '#94A3B8' }}>
                {cidadao.cep ? `CEP: ${cidadao.cep} | ` : ''}{cidadao.cidade}/{cidadao.estado}
              </p>
            </div>

            {cidadao.data_nascimento && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Nascimento</p>
                <p style={{ color: '#475569' }}>
                  <Calendar className="w-3 h-3 inline mr-1" />
                  {new Date(cidadao.data_nascimento).toLocaleDateString('pt-BR')}
                </p>
              </div>
            )}

            {cidadao.telefone_celular && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Celular</p>
                <p style={{ color: '#475569' }}><Phone className="w-3 h-3 inline mr-1" />{cidadao.telefone_celular}</p>
              </div>
            )}

            {cidadao.telefone_comercial && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Tel. Comercial</p>
                <p style={{ color: '#475569' }}><Phone className="w-3 h-3 inline mr-1" />{cidadao.telefone_comercial}</p>
              </div>
            )}

            {cidadao.email && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>E-mail</p>
                <p style={{ color: '#475569' }}><Mail className="w-3 h-3 inline mr-1" />{cidadao.email}</p>
              </div>
            )}

            {cidadao.profissao && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Profissão</p>
                <p style={{ color: '#475569' }}><Briefcase className="w-3 h-3 inline mr-1" />{cidadao.profissao}</p>
              </div>
            )}

            {cidadao.indicacao && (
              <div>
                <p className="text-xs" style={{ color: '#94A3B8' }}>Indicação</p>
                <p style={{ color: '#475569' }}>{cidadao.indicacao}</p>
              </div>
            )}

            <div>
              <p className="text-xs" style={{ color: '#94A3B8' }}>Cadastrado em</p>
              <p style={{ color: '#475569' }}>
                <Clock className="w-3 h-3 inline mr-1" />
                {new Date(cidadao.created_at).toLocaleDateString('pt-BR')}
              </p>
            </div>
          </div>
        </div>

        {/* Histórico de demandas */}
        <div className="lg:col-span-2 dp-card p-6 animate-fade-in-up stagger-1">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: '#0F172A' }}>
            <FileText className="w-4 h-4" style={{ color: '#64748B' }} />
            Histórico de Atendimentos
          </h2>

          {demandas.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-10 h-10 mx-auto mb-2" style={{ color: '#CBD5E1' }} />
              <p className="text-sm" style={{ color: '#94A3B8' }}>Nenhum atendimento registrado.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {demandas.map((d) => {
                const cfg = DEMANDA_STATUS_CONFIG[d.status];
                return (
                  <Link
                    key={d.id}
                    href={`/admin/demandas/${d.id}`}
                    className="flex items-center gap-3 p-3 rounded-lg border transition-colors hover:bg-gray-50"
                    style={{ borderColor: '#E2E8F0' }}
                  >
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cfg.color }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-mono font-semibold" style={{ color: '#94A3B8' }}>
                          #{d.numero_sequencial}
                        </span>
                        <span className="text-sm font-medium truncate" style={{ color: '#0F172A' }}>
                          {d.categoria?.nome}
                        </span>
                      </div>
                      <p className="text-xs truncate" style={{ color: '#94A3B8' }}>
                        {d.descricao.slice(0, 80)}{d.descricao.length > 80 ? '...' : ''}
                      </p>
                      <p className="text-[10px] mt-1" style={{ color: '#CBD5E1' }}>
                        {d.assessor?.nome} • {new Date(d.data_criacao).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <span className="dp-badge flex-shrink-0" style={{ background: cfg.bgColor, color: cfg.textColor }}>
                      {cfg.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
