'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { resetUserPassword, approveUser, rejectUser, updateUserRole, createUser } from '@/lib/actions';
import { formatCPF, formatCPFDisplay } from '@/lib/formatters';
import {
  Users,
  Loader2,
  Search,
  KeyRound,
  CheckCircle,
  AlertCircle,
  UserPlus,
  X,
  ChevronDown,
  Clock,
  ShieldCheck,
  ShieldX,
  Copy,
} from 'lucide-react';
import { USER_ROLE_LABELS, type UserRole } from '@/lib/types';

interface UsuarioRow {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  role: UserRole;
  ativo: boolean;
  status_cadastro: string;
  pode_registrar_demandas: boolean;
  ultimo_login: string | null;
  created_at: string;
  gabinete: { nome_vereador: string } | null;
}

const ROLE_BADGE_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  master:         { bg: 'rgba(245,166,35,0.15)',  color: '#F5A623', border: '#F5A62340' },
  admin_principal:{ bg: 'rgba(139,92,246,0.15)',  color: '#8B5CF6', border: '#8B5CF640' },
  admin_gestor:   { bg: 'rgba(59,130,246,0.15)',  color: '#3B82F6', border: '#3B82F640' },
  assessor:       { bg: 'rgba(16,185,129,0.15)',  color: '#10B981', border: '#10B98140' },
};

const ROLE_LABELS_PT: Record<string, string> = {
  master:          'Master',
  admin_principal: 'Chefe de Gabinete',
  admin_gestor:    'Admin Gestor',
  assessor:        'Assessor',
};

function getRoleLabel(role: string, podeRegistrar: boolean): string {
  if (role === 'master') return 'Master';
  if (role === 'admin_principal') return 'Chefe de Gabinete';
  if (role === 'admin_gestor') return 'Admin Gestor';
  if (role === 'assessor') {
    return podeRegistrar ? 'Assessor Interno' : 'Assessor de Campo';
  }
  return role;
}

function getRoleBadgeStyle(role: string, podeRegistrar: boolean) {
  if (role === 'master') return ROLE_BADGE_STYLES.master;
  if (role === 'admin_principal') return ROLE_BADGE_STYLES.admin_principal;
  if (role === 'admin_gestor') return ROLE_BADGE_STYLES.admin_gestor;
  if (role === 'assessor') {
    return podeRegistrar
      ? { bg: 'rgba(16,185,129,0.15)', color: '#10B981', border: '#10B98140' }
      : { bg: 'rgba(107,114,128,0.15)', color: '#6B7280', border: '#6B728040' };
  }
  return { bg: 'rgba(107,114,128,0.15)', color: '#6B7280', border: '#6B728040' };
}


export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{ nome: string; cpf: string; email: string; senha: string } | null>(null);

  // Form
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('assessor_externo');
  const [selectedGabinete, setSelectedGabinete] = useState('');
  const [gabinetes, setGabinetes] = useState<{ id: string; nome_vereador: string }[]>([]);


  const supabase = useSupabase();

  const showToast = (msg: string, error = false) => {
    setToast(msg);
    setToastError(error);
    setTimeout(() => setToast(''), error ? 6000 : 4000);
  };

  const loadUsuarios = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('usuarios')
      .select('id, nome, cpf, email, role, ativo, status_cadastro, pode_registrar_demandas, ultimo_login, created_at, gabinete:gabinetes(nome_vereador)')
      .order('created_at', { ascending: false });

    if (filterRole) query = query.eq('role', filterRole);
    if (filterStatus) query = query.eq('status_cadastro', filterStatus);

    const { data } = await query;
    setUsuarios((data as unknown as UsuarioRow[]) || []);
    setLoading(false);
  }, [supabase, filterRole, filterStatus]);

  const loadGabinetes = useCallback(async () => {
    const { data } = await supabase.from('gabinetes').select('id, nome_vereador').order('nome_vereador');
    setGabinetes(data || []);
  }, [supabase]);

  useEffect(() => { loadUsuarios(); }, [loadUsuarios]);
  useEffect(() => { loadGabinetes(); }, [loadGabinetes]);

  const filtered = usuarios.filter((u) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      u.nome.toLowerCase().includes(term) ||
      u.cpf.includes(search.replace(/\D/g, ''))
    );
  });

  const pendingCount = usuarios.filter(u => u.status_cadastro === 'pendente').length;

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const handleResetPassword = async (userId: string, nome: string) => {
    const result = await resetUserPassword(userId);
    if (result.success) {
      showToast(`Senha de ${nome} resetada para: ${result.newPassword}`);
    } else {
      showToast(result.error || 'Erro ao resetar senha', true);
    }
  };

  const handleApprove = async (userId: string, nome: string) => {
    const result = await approveUser(userId);
    if (result.success) {
      showToast(`${nome} aprovado com sucesso!`);
      loadUsuarios();
    } else {
      showToast(result.error || 'Erro ao aprovar', true);
    }
  };

  const handleReject = async (userId: string, nome: string) => {
    const result = await rejectUser(userId);
    if (result.success) {
      showToast(`${nome} rejeitado.`);
      loadUsuarios();
    } else {
      showToast(result.error || 'Erro ao rejeitar', true);
    }
  };

  const handleRoleChange = async (userId: string, nome: string, targetRole: string) => {
    let roleToSave: 'admin_principal' | 'admin_gestor' | 'assessor' = 'assessor';
    let isInterno = false;

    if (targetRole === 'admin_principal') {
      roleToSave = 'admin_principal';
    } else if (targetRole === 'assessor_interno') {
      roleToSave = 'assessor';
      isInterno = true;
    } else if (targetRole === 'assessor_externo') {
      roleToSave = 'assessor';
      isInterno = false;
    }

    const result = await updateUserRole(userId, roleToSave);
    if (result.success) {
      await supabase.from('usuarios').update({ pode_registrar_demandas: isInterno }).eq('id', userId);
      const label = targetRole === 'admin_principal' ? 'Chefe de Gabinete' : (isInterno ? 'Assessor Interno' : 'Assessor de Campo');
      showToast(`Perfil de ${nome} atualizado para ${label}`);
      loadUsuarios();
    } else {
      showToast(result.error || 'Erro ao atualizar perfil', true);
    }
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
    if (!selectedGabinete && selectedRole !== 'master') {
      showToast('Selecione um gabinete.', true);
      setSaving(false);
      return;
    }

    const roleToCreate = selectedRole === 'admin_principal' ? 'admin_principal' : 'assessor';

    const result = await createUser({
      nome: nome.trim(),
      cpfDigits,
      email: email.trim(),
      role: roleToCreate,
      gabineteId: selectedGabinete,
    });

    if (!result.success) {
      showToast(result.error || 'Erro ao criar usuário', true);
      setSaving(false);
      return;
    }

    // Update pode_registrar_demandas based on selectedRole
    if (result.userId) {
      const isInterno = selectedRole === 'assessor_interno';
      await supabase.from('usuarios').update({ pode_registrar_demandas: isInterno }).eq('id', result.userId);
    }

    setCreatedInfo({
      nome: nome.trim(),
      cpf: formatCPFDisplay(cpfDigits),
      email: email.trim(),
      senha: result.password || '',
    });
    loadUsuarios();
    setSaving(false);
  };

  const resetForm = () => {
    setNome('');
    setCpf('');
    setEmail('');
    setSelectedRole('assessor_externo');
    setSelectedGabinete('');
    setCreatedInfo(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
            Usuários
          </h1>
          <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
            Gerencie todos os usuários do sistema
          </p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <button
              onClick={() => setFilterStatus('pendente')}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium animate-pulse"
              style={{ background: 'rgba(245,166,35,0.15)', color: '#F5A623', border: '1px solid rgba(245,166,35,0.3)' }}
            >
              <Clock className="w-4 h-4" />
              {pendingCount} pendente{pendingCount > 1 ? 's' : ''}
            </button>
          )}
          <button
            onClick={() => { resetForm(); setShowModal(true); }}
            className="dp-btn dp-btn-primary"
          >
            <UserPlus className="w-4 h-4" />
            Novo Usuário
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 animate-fade-in">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#94A3B8' }} />
          <input
            type="text"
            placeholder="Buscar por nome ou CPF..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="dp-input pl-10"
          />
        </div>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="dp-input dp-select"
          style={{ maxWidth: '180px' }}
        >
          <option value="">Todos os perfis</option>
          <option value="master">Master</option>
          <option value="admin_principal">Chefe de Gabinete</option>
          <option value="admin_gestor">Admin Gestor</option>
          <option value="assessor">Assessor</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="dp-input dp-select"
          style={{ maxWidth: '160px' }}
        >
          <option value="">Todos os status</option>
          <option value="ativo">Ativos</option>
          <option value="pendente">Pendentes</option>
          <option value="inativo">Inativos</option>
        </select>
      </div>

      {/* Table */}
      <div className="dp-card overflow-hidden animate-fade-in-up">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 mx-auto animate-spin" style={{ color: '#94A3B8' }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto mb-3" style={{ color: '#CBD5E1' }} />
            <p className="text-sm" style={{ color: '#64748B' }}>Nenhum usuário encontrado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail / CPF</th>
                  <th>Perfil</th>
                  <th>Gabinete</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => {
                  const badge = ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.assessor;
                  return (
                    <tr key={u.id}>
                      <td className="font-medium">{u.nome}</td>
                      <td>
                        <div>
                          <p className="text-sm" style={{ color: '#475569' }}>{u.email}</p>
                          <p className="text-xs font-mono" style={{ color: '#94A3B8' }}>{formatCPFDisplay(u.cpf)}</p>
                        </div>
                      </td>
                      <td>
                        {/* Role badge + dropdown to change */}
                        {u.role !== 'master' ? (
                          <div className="relative group">
                            <button
                              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer"
                              style={{ background: getRoleBadgeStyle(u.role, u.pode_registrar_demandas).bg, color: getRoleBadgeStyle(u.role, u.pode_registrar_demandas).color, border: `1px solid ${getRoleBadgeStyle(u.role, u.pode_registrar_demandas).border}` }}
                              title="Clique para trocar perfil"
                            >
                              {getRoleLabel(u.role, u.pode_registrar_demandas)}
                              <ChevronDown className="w-3 h-3 opacity-60" />
                            </button>
                            <div
                              className="absolute left-0 top-full mt-1 hidden group-hover:block z-50 rounded-xl overflow-hidden"
                              style={{ background: 'white', boxShadow: '0 10px 25px rgba(0,0,0,0.15)', border: '1px solid #E2E8F0', minWidth: '180px' }}
                            >
                              {[
                                { id: 'assessor_externo', label: 'Assessor de Campo' },
                                { id: 'assessor_interno', label: 'Assessor Interno' },
                                { id: 'admin_principal', label: 'Chefe de Gabinete' }
                              ]
                                .filter(item => {
                                  const currentId = u.role === 'admin_principal' ? 'admin_principal' : (u.pode_registrar_demandas ? 'assessor_interno' : 'assessor_externo');
                                  return item.id !== currentId;
                                })
                                .map(item => (
                                  <button
                                    key={item.id}
                                    onClick={() => handleRoleChange(u.id, u.nome, item.id)}
                                    className="flex items-center gap-2 w-full px-3 py-2.5 text-sm hover:bg-gray-50 transition-colors"
                                    style={{ color: '#0F172A' }}
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{
                                        background: item.id === 'admin_principal' 
                                          ? ROLE_BADGE_STYLES.admin_principal.color 
                                          : (item.id === 'assessor_interno' ? '#10B981' : '#6B7280')
                                      }}
                                    />
                                    {item.label}
                                  </button>
                                ))}
                            </div>
                          </div>
                        ) : (
                          <span
                            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold"
                            style={{ background: ROLE_BADGE_STYLES.master.bg, color: ROLE_BADGE_STYLES.master.color, border: `1px solid ${ROLE_BADGE_STYLES.master.border}` }}
                          >
                            Master
                          </span>
                        )}
                      </td>
                      <td style={{ color: '#64748B', fontSize: '13px' }}>
                        {u.gabinete?.nome_vereador || '—'}
                      </td>
                      <td>
                        {u.status_cadastro === 'pendente' ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium animate-pulse"
                            style={{ background: 'rgba(245,166,35,0.15)', color: '#F5A623', border: '1px solid rgba(245,166,35,0.3)' }}
                          >
                            <Clock className="w-3 h-3" />
                            Pendente
                          </span>
                        ) : (
                          <span className={`dp-badge ${u.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'}`}>
                            {u.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          {u.status_cadastro === 'pendente' ? (
                            <>
                              <button
                                onClick={() => handleApprove(u.id, u.nome)}
                                className="dp-btn dp-btn-ghost dp-btn-sm"
                                title="Aprovar acesso"
                                style={{ color: '#10B981' }}
                              >
                                <ShieldCheck className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleReject(u.id, u.nome)}
                                className="dp-btn dp-btn-ghost dp-btn-sm"
                                title="Rejeitar"
                                style={{ color: '#EF4444' }}
                              >
                                <ShieldX className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleResetPassword(u.id, u.nome)}
                              className="dp-btn dp-btn-ghost dp-btn-sm"
                              title="Resetar senha"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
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
                <h3 className="text-xl font-bold mb-6" style={{ color: '#0F172A' }}>Usuário criado!</h3>
                <div className="text-left space-y-3 mb-6 p-4 rounded-xl" style={{ background: '#F8FAFC' }}>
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
                <div className="p-4 rounded-xl mb-4" style={{ background: '#FEF3C7', border: '2px dashed #F59E0B' }}>
                  <p className="text-sm font-medium" style={{ color: '#92400E' }}>Senha temporária</p>
                  <div className="flex items-center justify-center gap-3 mt-1">
                    <p className="text-3xl font-mono font-bold" style={{ color: '#92400E', letterSpacing: '0.3em' }}>{createdInfo.senha}</p>
                    <button type="button" onClick={() => navigator.clipboard.writeText(createdInfo!.senha)}
                      className="p-2 rounded-lg hover:bg-amber-200/50" title="Copiar">
                      <Copy className="w-4 h-4" style={{ color: '#92400E' }} />
                    </button>
                  </div>
                </div>
                <p className="text-xs mb-6" style={{ color: '#94A3B8' }}>
                  Anote e repasse esta senha. Ela não será exibida novamente.
                </p>
                <button onClick={() => { setShowModal(false); resetForm(); }} className="dp-btn dp-btn-primary w-full">
                  Fechar
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold" style={{ color: '#0F172A' }}>
                    <UserPlus className="w-5 h-5 inline mr-2" />
                    Novo Usuário
                  </h3>
                  <button onClick={() => { setShowModal(false); resetForm(); }} className="p-1 rounded hover:bg-gray-100">
                    <X className="w-5 h-5" style={{ color: '#64748B' }} />
                  </button>
                </div>
                <form onSubmit={handleCreate} className="space-y-4">
                  <div>
                    <label className="dp-label dp-label-required">Nome completo</label>
                    <input type="text" placeholder="Nome do usuário" value={nome}
                      onChange={(e) => setNome(e.target.value)} className="dp-input" required />
                  </div>
                  <div>
                    <label className="dp-label dp-label-required">CPF</label>
                    <input type="text" inputMode="numeric" placeholder="000.000.000-00" value={cpf}
                      onChange={(e) => setCpf(formatCPF(e.target.value))} className="dp-input" required />
                  </div>
                  <div>
                    <label className="dp-label dp-label-required">E-mail</label>
                    <input type="email" placeholder="email@dominio.com" value={email}
                      onChange={(e) => setEmail(e.target.value)} className="dp-input" required />
                  </div>
                  <div>
                    <label className="dp-label dp-label-required">Perfil</label>
                    <select value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="dp-input dp-select">
                      <option value="assessor_externo">Assessor de Campo</option>
                      <option value="assessor_interno">Assessor Interno</option>
                      <option value="admin_principal">Chefe de Gabinete</option>
                    </select>
                  </div>
                  <div>
                    <label className="dp-label dp-label-required">Gabinete</label>
                    <select value={selectedGabinete}
                      onChange={(e) => setSelectedGabinete(e.target.value)}
                      className="dp-input dp-select" required>
                      <option value="">Selecione um gabinete</option>
                      {gabinetes.map(g => (
                        <option key={g.id} value={g.id}>{g.nome_vereador}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => { setShowModal(false); resetForm(); }}
                      className="dp-btn dp-btn-outline flex-1">Cancelar</button>
                    <button type="submit" className="dp-btn dp-btn-primary flex-1" disabled={saving}>
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Criar Usuário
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
        <div className="dp-toast" style={{ maxWidth: '500px' }}>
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
