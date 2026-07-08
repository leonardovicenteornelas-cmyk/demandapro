'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { approveUser, rejectUser, resetUserPassword } from '@/lib/actions';
import { formatCPFDisplay } from '@/lib/formatters';
import {
  Clock,
  ShieldCheck,
  ShieldX,
  Loader2,
  CheckCircle,
  AlertCircle,
  Users,
  Copy,
  KeyRound,
} from 'lucide-react';

interface PendingUser {
  id: string;
  nome: string;
  cpf: string;
  role: string;
  pode_registrar_demandas: boolean;
  created_at: string;
}

interface ApprovedUser {
  id: string;
  nome: string;
  cpf: string;
  role: string;
  pode_registrar_demandas: boolean;
  ativo: boolean;
  ultimo_login: string | null;
}

const ROLE_LABELS: Record<string, string> = {
  assessor:        'Assessor',
  admin_gestor:    'Admin Gestor',
  admin_principal: 'Chefe de Gabinete',
};

export default function AprovacoesPage() {
  const [pending, setPending] = useState<PendingUser[]>([]);
  const [approved, setApproved] = useState<ApprovedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [revealedPassword, setRevealedPassword] = useState<{ nome: string; senha: string } | null>(null);

  const supabase = useSupabase();

  const showToast = (msg: string, error = false) => {
    setToast(msg);
    setToastError(error);
    setTimeout(() => setToast(''), error ? 6000 : 4000);
  };

  const loadData = useCallback(async () => {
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

      // Load pending users
      const { data: pendingData } = await supabase
        .from('usuarios')
        .select('id, nome, cpf, role, pode_registrar_demandas, created_at')
        .eq('gabinete_id', userData.gabinete_id)
        .eq('status_cadastro', 'pendente')
        .order('created_at', { ascending: false });

      // Load approved assessors
      const { data: approvedData } = await supabase
        .from('usuarios')
        .select('id, nome, cpf, role, pode_registrar_demandas, ativo, ultimo_login')
        .eq('gabinete_id', userData.gabinete_id)
        .eq('status_cadastro', 'ativo')
        .in('role', ['assessor', 'admin_gestor'])
        .order('nome');

      setPending((pendingData as unknown as PendingUser[]) || []);
      setApproved((approvedData as unknown as ApprovedUser[]) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleApprove = async (userId: string, nome: string) => {
    const result = await approveUser(userId);
    if (result.success) {
      showToast(`${nome} aprovado! Acesso liberado.`);
      loadData();
    } else {
      showToast(result.error || 'Erro ao aprovar', true);
    }
  };

  const handleReject = async (userId: string, nome: string) => {
    const result = await rejectUser(userId);
    if (result.success) {
      showToast(`Acesso de ${nome} rejeitado.`);
      loadData();
    } else {
      showToast(result.error || 'Erro ao rejeitar', true);
    }
  };

  const handleResetPassword = async (userId: string, nome: string) => {
    const result = await resetUserPassword(userId);
    if (result.success) {
      setRevealedPassword({ nome, senha: result.newPassword! });
    } else {
      showToast(result.error || 'Erro ao resetar senha', true);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center">
        <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #D48B10, #F5A623)' }}
          >
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
              Aprovações
            </h1>
            <p className="text-sm" style={{ color: '#64748B' }}>
              Gerencie o acesso dos assessores do gabinete
            </p>
          </div>
        </div>
      </div>

      {/* Pending requests */}
      <div className="animate-fade-in-up">
        <div className="flex items-center gap-2 mb-4">
          <h2 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
            Aguardando Aprovação
          </h2>
          {pending.length > 0 && (
            <span
              className="px-2 py-0.5 rounded-full text-xs font-bold animate-pulse"
              style={{ background: 'rgba(245,166,35,0.15)', color: '#F5A623' }}
            >
              {pending.length}
            </span>
          )}
        </div>

        {pending.length === 0 ? (
          <div
            className="dp-card p-10 text-center"
            style={{ border: '2px dashed #E2E8F0' }}
          >
            <Clock className="w-10 h-10 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum cadastro aguardando aprovação.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((u) => (
              <div
                key={u.id}
                className="dp-card p-5 animate-fade-in"
                style={{ border: '1px solid rgba(245,166,35,0.3)', background: 'rgba(245,166,35,0.03)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{ background: 'rgba(245,166,35,0.15)', color: '#F5A623' }}
                      >
                        <Clock className="w-3 h-3" />
                        Pendente
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{ background: '#F1F5F9', color: '#475569' }}
                      >
                        {u.pode_registrar_demandas ? 'Assessor Parlamentar — Acesso Ampliado' : 'Assessor Parlamentar'}
                      </span>
                    </div>
                    <p className="font-semibold" style={{ color: '#0F172A' }}>{u.nome}</p>
                    <p className="text-sm font-mono" style={{ color: '#64748B' }}>
                      {formatCPFDisplay(u.cpf)}
                    </p>
                    <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                      Solicitado em {new Date(u.created_at).toLocaleDateString('pt-BR', {
                        day: '2-digit', month: 'long', year: 'numeric',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleReject(u.id, u.nome)}
                      className="dp-btn dp-btn-outline dp-btn-sm flex items-center gap-1.5"
                      style={{ color: '#EF4444', borderColor: '#FECACA' }}
                    >
                      <ShieldX className="w-4 h-4" />
                      Rejeitar
                    </button>
                    <button
                      onClick={() => handleApprove(u.id, u.nome)}
                      className="dp-btn dp-btn-sm flex items-center gap-1.5"
                      style={{ background: 'linear-gradient(135deg, #10B981, #059669)', color: 'white', border: 'none', boxShadow: '0 2px 8px rgba(16,185,129,0.3)' }}
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Aprovar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Approved assessors */}
      <div className="animate-fade-in-up stagger-2">
        <h2 className="text-lg font-semibold mb-4" style={{ color: '#0F172A' }}>
          Assessores Ativos
        </h2>

        {approved.length === 0 ? (
          <div className="dp-card p-10 text-center">
            <Users className="w-10 h-10 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum assessor ativo ainda.
            </p>
          </div>
        ) : (
          <div className="dp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="dp-table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>CPF</th>
                    <th>Tipo</th>
                    <th>Último Acesso</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {approved.map((u) => (
                    <tr key={u.id}>
                      <td className="font-medium">{u.nome}</td>
                      <td className="font-mono text-sm" style={{ color: '#64748B' }}>
                        {formatCPFDisplay(u.cpf)}
                      </td>
                      <td>
                        <span
                          className="dp-badge"
                          style={{
                            background: u.pode_registrar_demandas ? 'rgba(16,185,129,0.1)' : '#F1F5F9',
                            color: u.pode_registrar_demandas ? '#059669' : '#475569',
                          }}
                        >
                          {u.pode_registrar_demandas ? 'Acesso Ampliado' : 'Campo'}
                        </span>
                      </td>
                      <td style={{ color: '#94A3B8', fontSize: '13px' }}>
                        {u.ultimo_login
                          ? new Date(u.ultimo_login).toLocaleDateString('pt-BR')
                          : 'Nunca acessou'}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleResetPassword(u.id, u.nome)}
                            className="dp-btn dp-btn-ghost dp-btn-sm"
                            title="Resetar senha"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleReject(u.id, u.nome)}
                            className="dp-btn dp-btn-ghost dp-btn-sm"
                            title="Bloquear acesso"
                            style={{ color: '#EF4444' }}
                          >
                            <ShieldX className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Password revealed modal */}
      {revealedPassword && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50"
            onClick={() => setRevealedPassword(null)}
          />
          <div className="dp-modal z-50 text-center">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full mb-4"
              style={{ background: '#FEF3C7' }}>
              <KeyRound className="w-7 h-7" style={{ color: '#D97706' }} />
            </div>
            <h3 className="text-lg font-bold mb-1" style={{ color: '#0F172A' }}>Nova senha de {revealedPassword.nome}</h3>
            <p className="text-xs mb-4" style={{ color: '#94A3B8' }}>Copie e repasse ao usuário</p>
            <div className="p-4 rounded-xl mb-4" style={{ background: '#FEF3C7', border: '2px dashed #F59E0B' }}>
              <div className="flex items-center justify-center gap-3">
                <span className="text-3xl font-mono font-bold" style={{ color: '#92400E', letterSpacing: '0.3em' }}>
                  {revealedPassword.senha}
                </span>
                <button
                  onClick={() => navigator.clipboard.writeText(revealedPassword.senha)}
                  className="p-2 rounded-lg hover:bg-amber-200/50"
                  title="Copiar"
                >
                  <Copy className="w-4 h-4" style={{ color: '#92400E' }} />
                </button>
              </div>
            </div>
            <button onClick={() => setRevealedPassword(null)} className="dp-btn dp-btn-primary w-full">
              Fechar
            </button>
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className="dp-toast">
          {toastError ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#DC2626' }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          )}
          <span className="text-sm font-medium">{toast}</span>
        </div>
      )}
    </div>
  );
}
