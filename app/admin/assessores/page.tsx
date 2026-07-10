'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { formatCPF, formatCPFDisplay } from '@/lib/formatters';
import { createAssessorPendente, resetUserPassword, toggleUserStatus, updateUserRole } from '@/lib/actions';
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
  Pencil,
} from 'lucide-react';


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

type AccessLevel = 'assessor_campo' | 'assessor_interno' | 'admin_gestor' | 'admin_principal';

type EditFormData = {
  accessLevel: AccessLevel;
};

interface AccessLevelConfig {
  role: 'assessor' | 'admin_gestor' | 'admin_principal';
  podeRegistrar: boolean;
  perfis: string[];
}

// Mapeia accessLevel → role + podeRegistrar para salvar no banco
const ACCESS_LEVEL_MAP: Record<AccessLevel, AccessLevelConfig> = {
  assessor_campo:    { role: 'assessor',          podeRegistrar: false, perfis: ['assessor_ext'] },
  assessor_interno:  { role: 'assessor',          podeRegistrar: true,  perfis: ['assessor_int'] },
  admin_gestor:      { role: 'admin_gestor',      podeRegistrar: true,  perfis: ['assessor_int'] },
  admin_principal:   { role: 'admin_principal',   podeRegistrar: true,  perfis: ['chefe'] },
};


const ACCESS_LEVEL_OPTIONS: { id: AccessLevel; label: string; desc: string; color: string; bg: string }[] = [
  {
    id: 'assessor_campo',
    label: 'Assessor de Campo',
    desc: 'Apenas registra demandas no aplicativo externo',
    color: '#059669',
    bg: 'rgba(16,185,129,0.08)',
  },
  {
    id: 'assessor_interno',
    label: 'Assessor — Acesso Ampliado',
    desc: 'Registra demandas e acessa o painel interno do gabinete',
    color: '#2563EB',
    bg: 'rgba(59,130,246,0.08)',
  },
  {
    id: 'admin_gestor',
    label: 'Gestor',
    desc: 'Acesso completo ao painel, exceto aprovações e configurações de chefe',
    color: '#7C3AED',
    bg: 'rgba(139,92,246,0.08)',
  },
  {
    id: 'admin_principal',
    label: 'Chefe de Gabinete (Interino)',
    desc: 'Poderes completos: aprovar cadastros, gerenciar assessores',
    color: '#D97706',
    bg: 'rgba(245,166,35,0.08)',
  },
];

export default function AssessoresPage() {
  const [assessores, setAssessores] = useState<AssessorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ nome: string; cpf: string; email: string; senha: string } | null>(null);

  // Modal de edição de perfil
  const [editingAssessor, setEditingAssessor] = useState<AssessorRow | null>(null);
  const [editForm, setEditForm] = useState<EditFormData>({ accessLevel: 'assessor_campo' });
  const [editSaving, setEditSaving] = useState(false);

  // Form criação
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

  const showToastMsg = (message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    setTimeout(() => setToast(''), isError ? 5000 : 3000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const cpfDigits = cpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      showToastMsg('CPF inválido.', true);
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

      const result = await createAssessorPendente({
        nome: nome.trim(),
        cpfDigits,
        email: email.trim(),
        gabineteId: userData.gabinete_id,
        podeRegistrarDemandas: assessorInterno,
      });

      if (!result.success) {
        showToastMsg(result.error || 'Erro ao criar usuário', true);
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
      showToastMsg(`Erro: ${err instanceof Error ? err.message : 'Desconhecido'}`, true);
    } finally {
      setSaving(false);
    }
  };

  // ── Ativar / Desativar assessor ──────────────────────────────────
  const toggleAtivo = async (assessor: AssessorRow) => {
    const novoAtivo = !assessor.ativo;
    // Usa server action que atualiza ativo + status_cadastro atomicamente
    const result = await toggleUserStatus(assessor.id, novoAtivo);
    if (result.success) {
      showToastMsg(`${assessor.nome} ${novoAtivo ? 'ativado' : 'desativado'}.`);
      loadAssessores();
    } else {
      showToastMsg(result.error || 'Erro ao alterar status.', true);
    }
  };

  // ── Resetar senha ────────────────────────────────────────────────
  const resetPassword = async (assessor: AssessorRow) => {
    const result = await resetUserPassword(assessor.id);
    if (result.success) {
      showToastMsg(`Senha de ${assessor.nome} resetada para: ${result.newPassword}`);
    } else {
      showToastMsg(result.error || 'Erro ao resetar senha', true);
    }
  };

  // ── Abrir modal de edição de perfil ─────────────────────────────
  const openEdit = (assessor: AssessorRow) => {
    setEditingAssessor(assessor);
    // Deriva o accessLevel atual do assessor
    let accessLevel: AccessLevel = 'assessor_campo';
    if (assessor.role === 'admin_principal') {
      accessLevel = 'admin_principal';
    } else if (assessor.role === 'admin_gestor') {
      accessLevel = 'admin_gestor';
    } else if (assessor.pode_registrar_demandas) {
      accessLevel = 'assessor_interno';
    } else {
      accessLevel = 'assessor_campo';
    }
    setEditForm({ accessLevel });
  };

  const handleEditSave = async () => {
    if (!editingAssessor) return;
    setEditSaving(true);

    const mapped = ACCESS_LEVEL_MAP[editForm.accessLevel];

    const result = await updateUserRole(
      editingAssessor.id,
      mapped.role,
      mapped.podeRegistrar,
      mapped.perfis
    );

    if (result.success) {
      showToastMsg(`Perfil de ${editingAssessor.nome} atualizado.`);
      setEditingAssessor(null);
      loadAssessores();
    } else {
      showToastMsg(result.error || 'Erro ao atualizar perfil.', true);
    }
    setEditSaving(false);
  };

  const resetForm = () => {
    setNome('');
    setCpf('');
    setEmail('');
    setAssessorInterno(false);
    setCreatedInfo(null);
  };

  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case 'admin_principal': return { background: 'rgba(139,92,246,0.12)', color: '#7C3AED' };
      case 'admin_gestor':    return { background: 'rgba(59,130,246,0.12)', color: '#1D4ED8' };
      default:                return { background: 'rgba(16,185,129,0.1)', color: '#059669' };
    }
  };

  const getRoleLabel = (a: AssessorRow) => {
    if (a.role === 'admin_principal') return 'Chefe de Gabinete';
    if (a.role === 'admin_gestor') return 'Gestor';
    if (a.pode_registrar_demandas) return 'Assessor — Acesso Ampliado';
    return 'Assessor';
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
                      <span className="dp-badge" style={getRoleBadgeStyle(a.role)}>
                        {getRoleLabel(a)}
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
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1">
                        {/* Editar perfil */}
                        <button
                          onClick={() => openEdit(a)}
                          className="dp-btn dp-btn-ghost dp-btn-icon"
                          title="Editar perfil"
                        >
                          <Pencil className="w-4 h-4" style={{ color: '#64748B' }} />
                        </button>
                        {/* Ativar / Desativar */}
                        <button
                          onClick={() => toggleAtivo(a)}
                          className="dp-btn dp-btn-ghost dp-btn-icon"
                          title={a.ativo ? 'Desativar' : 'Ativar'}
                        >
                          {a.ativo ? (
                            <ToggleRight className="w-5 h-5" style={{ color: '#10B981' }} />
                          ) : (
                            <ToggleLeft className="w-5 h-5" style={{ color: '#9CA3AF' }} />
                          )}
                        </button>
                        {/* Resetar senha */}
                        <button
                          onClick={() => resetPassword(a)}
                          className="dp-btn dp-btn-ghost dp-btn-icon"
                          title="Resetar senha"
                        >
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

      {/* ── Modal de Edição de Perfil ── */}
      {editingAssessor && (
        <>
          <div className="dp-overlay" onClick={() => !editSaving && setEditingAssessor(null)} />
          <div className="dp-modal" style={{ maxWidth: '440px' }}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                  Editar Perfil
                </h3>
                <p className="text-sm" style={{ color: '#64748B' }}>{editingAssessor.nome}</p>
              </div>
              {!editSaving && (
                <button onClick={() => setEditingAssessor(null)} className="p-1 rounded hover:bg-gray-100">
                  <X className="w-5 h-5" style={{ color: '#64748B' }} />
                </button>
              )}
            </div>

            <div className="space-y-3">
              {/* Cards de seleção de nível de acesso */}
              <div>
                <label className="dp-label mb-2">Nível de acesso</label>
                <div className="space-y-2">
                  {ACCESS_LEVEL_OPTIONS.map((opt) => {
                    const isSelected = editForm.accessLevel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEditForm({ accessLevel: opt.id })}
                        disabled={editSaving}
                        className="w-full text-left p-3 rounded-xl transition-all"
                        style={{
                          background: isSelected ? opt.bg : '#F8FAFC',
                          border: `1.5px solid ${isSelected ? opt.color : '#E2E8F0'}`,
                          opacity: editSaving ? 0.6 : 1,
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center"
                            style={{
                              border: `2px solid ${isSelected ? opt.color : '#CBD5E1'}`,
                              background: isSelected ? opt.color : 'transparent',
                            }}
                          >
                            {isSelected && (
                              <div className="w-1.5 h-1.5 rounded-full bg-white" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-semibold" style={{ color: isSelected ? opt.color : '#0F172A' }}>
                              {opt.label}
                            </p>
                            <p className="text-xs" style={{ color: '#64748B' }}>{opt.desc}</p>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Aviso especial para chefe interino */}
              {editForm.accessLevel === 'admin_principal' && (
                <div
                  className="p-3 rounded-lg text-xs"
                  style={{ background: 'rgba(245,166,35,0.08)', border: '1px solid rgba(245,166,35,0.25)', color: '#92400E' }}
                >
                  ⚠️ Este usuário terá os mesmos poderes que o Chefe de Gabinete, incluindo aprovar cadastros e gerenciar assessores.
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAssessor(null)}
                  className="dp-btn dp-btn-outline flex-1"
                  disabled={editSaving}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleEditSave}
                  className="dp-btn dp-btn-primary flex-1"
                  disabled={editSaving}
                >
                  {editSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Salvar
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Modal Criar Assessor ── */}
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
                  {assessorInterno ? 'Assessor — Acesso Ampliado' : 'Assessor'} criado!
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
                    <p className="text-xs font-medium" style={{ color: '#64748B' }}>E-mail</p>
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
