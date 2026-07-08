'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { formatCPF, formatCPFDisplay } from '@/lib/formatters';
import { createAssessorPendente, resetUserPassword } from '@/lib/actions';
import {
  Users,
  Plus,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  KeyRound,
  UserPlus,
  ShieldCheck,
  Copy,
} from 'lucide-react';
import { USER_ROLE_LABELS, type UserRole } from '@/lib/types';

interface AssessorRow {
  id: string;
  nome: string;
  cpf: string;
  role: string;
  ativo: boolean;
  status_cadastro: string;
  pode_registrar_demandas: boolean;
  ultimo_login: string | null;
  created_at: string;
}



export default function AssessoresPage() {
  const [assessores, setAssessores] = useState<AssessorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [createdInfo, setCreatedInfo] = useState<{ nome: string; cpf: string; email: string; senha: string } | null>(null);

  // Form
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');
  const [assessorInterno, setAssessorInterno] = useState(false);

  const supabase = useSupabase();

  const loadAssessores = useCallback(async () => {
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

      const { data } = await supabase
        .from('usuarios')
        .select('id, nome, cpf, role, ativo, status_cadastro, pode_registrar_demandas, ultimo_login, created_at')
        .eq('gabinete_id', userData.gabinete_id)
        .in('role', ['assessor', 'admin_gestor', 'admin_principal'])
        .order('created_at', { ascending: false });

      setAssessores(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadAssessores();
  }, [loadAssessores]);


  // Toast helper with error/success differentiation
  const showToast = (message: string, isError = false) => {
    setToast(isError ? `❌ ${message}` : message);
    setTimeout(() => setToast(''), isError ? 5000 : 3000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const cpfDigits = cpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      showToast('CPF inválido.', true);
      setSaving(false);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Não autenticado');

      const { data: userData } = await supabase
        .from('usuarios')
        .select('gabinete_id')
        .eq('id', user.id)
        .single();

      if (!userData?.gabinete_id) throw new Error('Gabinete não encontrado');

      // Create assessor with pending status — requires chief of staff approval
      const result = await createAssessorPendente({
        nome: nome.trim(),
        cpfDigits,
        email: email.trim(),
        gabineteId: userData.gabinete_id,
        podeRegistrarDemandas: assessorInterno,
      });

      if (!result.success) {
        showToast(result.error || 'Erro ao criar usuário', true);
        setSaving(false);
        return;
      }

      setCreatedInfo({
        nome: nome.trim(),
        cpf: formatCPFDisplay(cpfDigits),
        email: email.trim(),
        senha: result.password || '',
      });
      loadAssessores();
    } catch (err) {
      showToast(`Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`, true);
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = async (assessor: AssessorRow) => {
    await supabase
      .from('usuarios')
      .update({ ativo: !assessor.ativo })
      .eq('id', assessor.id);
    loadAssessores();
    setToast(`${assessor.nome} ${!assessor.ativo ? 'ativado' : 'desativado'}.`);
    setTimeout(() => setToast(''), 3000);
  };

  const resetPassword = async (assessor: AssessorRow) => {
    const result = await resetUserPassword(assessor.id);
    if (result.success) {
      showToast(`Nova senha de ${assessor.nome}: ${result.newPassword}`);
    } else {
      showToast(result.error || 'Erro ao resetar senha', true);
    }
  };

  const resetForm = () => {
    setNome('');
    setCpf('');
    setEmail('');
    setAssessorInterno(false);
    setCreatedInfo(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Assessores
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Gerencie os assessores e gestores do gabinete
          </p>
        </div>
        <button
          onClick={() => { resetForm(); setShowModal(true); }}
          className="dp-btn dp-btn-primary"
        >
          <Plus className="w-4 h-4" /> Novo Assessor
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 animate-fade-in">
        <div className="dp-card p-4">
          <p className="text-xs font-medium uppercase" style={{ color: '#64748B' }}>Total</p>
          <p className="text-2xl font-bold" style={{ color: '#0F172A' }}>{assessores.length}</p>
        </div>
        <div className="dp-card p-4">
          <p className="text-xs font-medium uppercase" style={{ color: '#64748B' }}>Ativos</p>
          <p className="text-2xl font-bold" style={{ color: '#10B981' }}>
            {assessores.filter(a => a.ativo).length}
          </p>
        </div>
        <div className="dp-card p-4 col-span-2 md:col-span-1">
          <p className="text-xs font-medium uppercase" style={{ color: '#64748B' }}>Gestores</p>
          <p className="text-2xl font-bold" style={{ color: '#3B82F6' }}>
            {assessores.filter(a => a.role === 'admin_gestor').length}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="dp-card overflow-hidden animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : assessores.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum assessor cadastrado.
            </p>
            <button onClick={() => { resetForm(); setShowModal(true); }}
              className="dp-btn dp-btn-primary dp-btn-sm mt-4 inline-flex">
              Criar primeiro assessor
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {assessores.map((a) => (
                  <tr key={a.id}>
                    <td className="font-medium">{a.nome}</td>
                    <td className="font-mono text-sm" style={{ color: '#64748B' }}>
                      {formatCPFDisplay(a.cpf)}
                    </td>
                    <td>
                      <span className={`dp-badge ${a.role === 'admin_gestor' ? 'dp-badge-encaminhado' : 'dp-badge-andamento'}`}>
                        {USER_ROLE_LABELS[a.role as UserRole] ?? a.role}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <span className={`dp-badge ${
                          a.status_cadastro === 'pendente'
                            ? 'dp-badge-andamento'
                            : a.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'
                        }`}>
                          {a.status_cadastro === 'pendente' ? 'Pendente' : a.ativo ? 'Ativo' : 'Inativo'}
                        </span>
                        {a.pode_registrar_demandas && (
                          <span className="dp-badge" style={{ background: 'rgba(16,185,129,0.1)', color: '#059669' }}>
                            {a.pode_registrar_demandas ? 'Acesso Ampliado' : 'Campo'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        <button onClick={() => toggleAtivo(a)}
                          className="dp-btn dp-btn-ghost dp-btn-icon" title={a.ativo ? 'Desativar' : 'Ativar'}>
                          {a.ativo ? (
                            <ToggleRight className="w-5 h-5" style={{ color: '#10B981' }} />
                          ) : (
                            <ToggleLeft className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                          )}
                        </button>
                        <button onClick={() => resetPassword(a)}
                          className="dp-btn dp-btn-ghost dp-btn-icon" title="Resetar senha">
                          <KeyRound className="w-4 h-4" style={{ color: '#64748B' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <>
          <div className="dp-overlay" onClick={() => { setShowModal(false); resetForm(); }} />
          <div className="dp-modal">
            {createdInfo ? (
              <div className="text-center py-4">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-4"
                  style={{ background: '#D1FAE5' }}>
                  <CheckCircle className="w-8 h-8" style={{ color: '#047857' }} />
                </div>
                <h3 className="text-xl font-bold mb-2" style={{ color: '#0F172A' }}>
                  {assessorInterno ? 'Assessor Parlamentar — Acesso Ampliado' : 'Assessor Parlamentar'} criado!
                </h3>

                <div className="text-left space-y-3 my-6 p-4 rounded-xl" style={{ background: '#F8FAFC' }}>
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#64748B' }}>Nome</p>
                    <p className="font-semibold" style={{ color: '#0F172A' }}>{createdInfo.nome}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#64748B' }}>CPF</p>
                    <p className="font-mono font-semibold" style={{ color: '#0F172A' }}>{createdInfo.cpf}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium" style={{ color: '#64748B' }}>E-mail (login e recuperação)</p>
                    <p className="font-semibold" style={{ color: '#0F172A' }}>{createdInfo.email}</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl mb-4"
                  style={{ background: '#FEF3C7', border: '2px dashed #F59E0B' }}>
                  <p className="text-sm font-medium" style={{ color: '#92400E' }}>Senha temporária</p>
                  <div className="flex items-center justify-center gap-3 mt-1">
                    <p className="text-3xl font-mono font-bold" style={{ color: '#92400E', letterSpacing: '0.3em' }}>
                      {createdInfo.senha}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(createdInfo.senha)}
                      className="p-2 rounded-lg hover:bg-amber-200/50"
                      title="Copiar"
                    >
                      <Copy className="w-4 h-4" style={{ color: '#92400E' }} />
                    </button>
                  </div>
                </div>

                <p className="text-xs mb-6" style={{ color: '#94A3B8' }}>
                  Anote e repasse esta senha ao assessor. Ela não será exibida novamente.
                </p>

                <button onClick={() => { setShowModal(false); resetForm(); }}
                  className="dp-btn dp-btn-primary w-full">
                  Fechar
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                    <UserPlus className="w-5 h-5 inline mr-2" />
                    Novo Assessor
                  </h3>
                  <button onClick={() => { setShowModal(false); resetForm(); }}
                    className="p-1 rounded hover:bg-gray-100">
                    <X className="w-5 h-5" style={{ color: '#64748B' }} />
                  </button>
                </div>

                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label htmlFor="ass-nome" className="dp-label dp-label-required">Nome completo</label>
                    <input id="ass-nome" type="text" placeholder="Nome do assessor"
                      value={nome} onChange={(e) => setNome(e.target.value)}
                      className="dp-input" required />
                  </div>

                  <div>
                    <label htmlFor="ass-cpf" className="dp-label dp-label-required">CPF</label>
                    <input id="ass-cpf" type="text" inputMode="numeric"
                      placeholder="000.000.000-00" value={cpf}
                      onChange={(e) => setCpf(formatCPF(e.target.value))}
                      className="dp-input" required />
                  </div>

                  <div>
                    <label htmlFor="ass-email" className="dp-label dp-label-required">E-mail</label>
                    <input id="ass-email" type="email"
                      placeholder="email-assessor@dominio.com" value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="dp-input" required />
                  </div>

                  {/* Toggle Assessor Interno */}
                  <div className="flex items-center gap-3 p-3 rounded-lg cursor-pointer"
                    style={{ background: assessorInterno ? 'rgba(16,185,129,0.1)' : '#F8FAFC', border: `1px solid ${assessorInterno ? '#10B98150' : '#E2E8F0'}` }}
                    onClick={() => setAssessorInterno(!assessorInterno)}>
                    <button type="button" className="flex-shrink-0">
                      {assessorInterno ? (
                        <ToggleRight className="w-6 h-6" style={{ color: '#10B981' }} />
                      ) : (
                        <ToggleLeft className="w-6 h-6" style={{ color: '#9CA3AF' }} />
                      )}
                    </button>
                    <div>
                      <p className="text-sm font-medium" style={{ color: '#0F172A' }}>
                        <ShieldCheck className="w-4 h-4 inline mr-1" />
                        Assessor Parlamentar — Acesso Ampliado
                      </p>
                      <p className="text-xs" style={{ color: '#64748B' }}>
                        Além de registrar demandas, terá acesso ao painel interno do gabinete.
                      </p>
                    </div>
                  </div>

                  <div
                    className="p-3 rounded-lg text-xs"
                    style={{ background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.2)', color: '#92400E' }}
                  >
                    ⚠️ O assessor ficará <strong>aguardando sua aprovação</strong> antes de poder acessar o sistema. Você poderá aprovar em <strong>Aprovações</strong>.
                  </div>

                  <p className="text-xs" style={{ color: '#94A3B8' }}>
                    Uma senha temporária de 4 dígitos será gerada automaticamente.
                  </p>

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => { setShowModal(false); resetForm(); }}
                      className="dp-btn dp-btn-outline flex-1">
                      Cancelar
                    </button>
                    <button type="submit" className="dp-btn dp-btn-primary flex-1" disabled={saving}>
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Criar
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </>
      )}

      {/* Toast */}
      {toast && !createdInfo && (
        <div className="dp-toast">
          {toast.startsWith('❌') ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#DC2626' }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#10B981' }} />
          )}
          <span className="text-sm font-medium">{toast.replace('❌ ', '')}</span>
        </div>
      )}
    </div>
  );
}
