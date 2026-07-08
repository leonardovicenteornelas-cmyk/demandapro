'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { updateUserRole, toggleUserStatus } from '@/lib/actions';
import {
  ShieldCheck,
  CheckCircle2,
  MinusCircle,
  AlertTriangle,
  Search,
  Loader2,
  Info,
  Building2,
  ClipboardList,
  Briefcase,
  Crown,
  PowerOff,
  Power,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type AccessLevel = 'full' | 'partial' | 'none';

interface Permission {
  level: AccessLevel;
  note?: string;
}

interface ProfileDef {
  id: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  gradientFrom: string;
  gradientTo: string;
  icon: React.ElementType;
}

interface Section {
  id: string;
  label: string;
  icon: string;
}

interface UsuarioRow {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  role: string;
  ativo: boolean;
  status_cadastro: string;
  pode_registrar_demandas: boolean;
  perfis: string[];
  gabinete: { nome_vereador: string } | null;
}

// ─── Profile definitions ──────────────────────────────────────────────────────

const profiles: ProfileDef[] = [
  {
    id: 'master',
    label: 'Master',
    color: '#F5A623',
    bgColor: 'rgba(245,166,35,0.12)',
    borderColor: '#F5A623',
    gradientFrom: '#D48B10',
    gradientTo: '#F5A623',
    icon: Crown,
  },
  {
    id: 'chefe',
    label: 'Chefe de Gabinete',
    color: '#8B5CF6',
    bgColor: 'rgba(139,92,246,0.12)',
    borderColor: '#8B5CF6',
    gradientFrom: '#6D28D9',
    gradientTo: '#8B5CF6',
    icon: Building2,
  },
  {
    id: 'assessor_int',
    label: 'Assessor Interno',
    color: '#10B981',
    bgColor: 'rgba(16,185,129,0.12)',
    borderColor: '#10B981',
    gradientFrom: '#047857',
    gradientTo: '#10B981',
    icon: ClipboardList,
  },
  {
    id: 'assessor_ext',
    label: 'Assessor de Campo',
    color: '#334155',
    bgColor: 'rgba(51,65,85,0.1)',
    borderColor: '#475569',
    gradientFrom: '#1E293B',
    gradientTo: '#334155',
    icon: Briefcase,
  },
];

const sections: Section[] = [
  { id: 'painel',        label: 'Painel',      icon: '📊' },
  { id: 'demandas',      label: 'Demandas',    icon: '📋' },
  { id: 'cidadaos',      label: 'Cidadãos',    icon: '👥' },
  { id: 'assessores',    label: 'Assessores',  icon: '🧑‍💼' },
  { id: 'categorias',    label: 'Categorias',  icon: '🏷️' },
  { id: 'relatorios',    label: 'Relatórios',  icon: '📈' },
  { id: 'configuracoes', label: 'Config.',     icon: '⚙️' },
  { id: 'camaras',       label: 'Câmaras',     icon: '🏛️' },
  { id: 'gabinetes',     label: 'Gabinetes',   icon: '🏠' },
  { id: 'usuarios',      label: 'Usuários',    icon: '🔑' },
  { id: 'aprovacoes',    label: 'Aprovações',  icon: '✅' },
];

const defaultPermissions: Record<string, Record<string, Permission>> = {
  master: {
    painel:        { level: 'full' },
    demandas:      { level: 'full' },
    cidadaos:      { level: 'full' },
    assessores:    { level: 'full' },
    categorias:    { level: 'full' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'full' },
    camaras:       { level: 'full' },
    gabinetes:     { level: 'full' },
    usuarios:      { level: 'full' },
    aprovacoes:    { level: 'full' },
  },
  chefe: {
    painel:        { level: 'full' },
    demandas:      { level: 'full' },
    cidadaos:      { level: 'full' },
    assessores:    { level: 'full' },
    categorias:    { level: 'full', note: 'Só do gabinete' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'full', note: 'Só do gabinete' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'partial', note: 'Só o próprio' },
    usuarios:      { level: 'full', note: 'Só do gabinete' },
    aprovacoes:    { level: 'full', note: 'Aprova assessores' },
  },
  assessor_int: {
    painel:        { level: 'full', note: 'Dashboard do gabinete' },
    demandas:      { level: 'full', note: 'Cria e vê todas do gabinete' },
    cidadaos:      { level: 'full', note: 'Cria e consulta' },
    assessores:    { level: 'none' },
    categorias:    { level: 'partial', note: 'Só consulta' },
    relatorios:    { level: 'full' },
    configuracoes: { level: 'none' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'none' },
    usuarios:      { level: 'none' },
    aprovacoes:    { level: 'none' },
  },
  assessor_ext: {
    painel:        { level: 'none' },
    demandas:      { level: 'partial', note: 'Só cria e vê próprias' },
    cidadaos:      { level: 'partial', note: 'Só cria' },
    assessores:    { level: 'none' },
    categorias:    { level: 'none' },
    relatorios:    { level: 'none' },
    configuracoes: { level: 'none' },
    camaras:       { level: 'none' },
    gabinetes:     { level: 'none' },
    usuarios:      { level: 'none' },
    aprovacoes:    { level: 'none' },
  },
};

// ─── Helpers — derive legacy role/podeRegistrar from perfis array ──────────────

function deriveRoleFromPerfis(perfis: string[]): {
  role: 'master' | 'admin_principal' | 'admin_gestor' | 'assessor';
  podeRegistrar: boolean;
} {
  if (perfis.includes('master')) return { role: 'master', podeRegistrar: false };

  const hasChefe = perfis.includes('chefe');
  const hasInt   = perfis.includes('assessor_int');
  const hasExt   = perfis.includes('assessor_ext');

  if (hasChefe && hasInt && hasExt) return { role: 'admin_gestor', podeRegistrar: true };
  if (hasChefe && hasInt)           return { role: 'admin_principal', podeRegistrar: true };
  if (hasChefe && hasExt)           return { role: 'admin_gestor', podeRegistrar: false };
  if (hasChefe)                     return { role: 'admin_principal', podeRegistrar: false };
  if (hasInt)                       return { role: 'assessor', podeRegistrar: true };
  if (hasExt)                       return { role: 'assessor', podeRegistrar: false };

  return { role: 'assessor', podeRegistrar: false };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function AccessIcon({ level, note }: { level: AccessLevel; note?: string }) {
  if (level === 'full') {
    return (
      <div className="group relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110" title={note || 'Acesso total'}>
        <CheckCircle2 className="w-5 h-5" style={{ color: '#10B981' }} />
        {note && (
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block text-xs bg-gray-900 text-white px-2 py-1 rounded whitespace-nowrap z-50">
            {note}
          </span>
        )}
      </div>
    );
  }
  if (level === 'partial') {
    return (
      <div className="group relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110" title={note || 'Acesso parcial'}>
        <AlertTriangle className="w-4 h-4" style={{ color: '#F59E0B' }} />
        {note && (
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block text-xs bg-gray-900 text-white px-2 py-1 rounded whitespace-nowrap z-50">
            {note}
          </span>
        )}
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center cursor-pointer transition-transform hover:scale-110">
      <MinusCircle className="w-4 h-4 text-slate-500 hover:text-slate-400" />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AcessosPage() {
  const supabase = useSupabase();
  const [matrix, setMatrix] = useState<Record<string, Record<string, Permission>>>(defaultPermissions);
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [togglingStatusId, setTogglingStatusId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);

  const showToast = (msg: string, error = false) => {
    setToast(msg);
    setToastError(error);
    setTimeout(() => setToast(''), 4000);
  };

  // Load matrix from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('demandapro_permissions_matrix');
      if (saved) setMatrix(JSON.parse(saved));
    } catch { /* ignore */ }
  }, []);

  // Load users
  const loadUsuarios = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, cpf, email, role, ativo, status_cadastro, pode_registrar_demandas, perfis, gabinete:gabinetes(nome_vereador)')
        .order('nome', { ascending: true });
      if (error) throw error;

      // Garante perfis sempre é um array (fallback enquanto migration não rodou)
      const rows = ((data as unknown as UsuarioRow[]) || []).map(u => ({
        ...u,
        perfis: Array.isArray((u as any).perfis) ? (u as any).perfis : [],
      }));
      setUsuarios(rows);
    } catch (err: any) {
      showToast(err.message || 'Erro ao carregar usuários', true);
    } finally {
      setLoadingUsers(false);
    }
  }, [supabase]);

  useEffect(() => { loadUsuarios(); }, [loadUsuarios]);

  // Toggle permission cell
  const handleTogglePermission = (profileId: string, sectionId: string) => {
    setMatrix(prev => {
      const current = prev[profileId]?.[sectionId]?.level || 'none';
      let next: AccessLevel = 'none';
      if (current === 'none') next = 'full';
      else if (current === 'full') next = 'partial';
      else next = 'none';
      const updated = {
        ...prev,
        [profileId]: { ...prev[profileId], [sectionId]: { ...prev[profileId]?.[sectionId], level: next } },
      };
      try { localStorage.setItem('demandapro_permissions_matrix', JSON.stringify(updated)); } catch { /* ignore */ }
      return updated;
    });
    showToast('Permissão atualizada!');
  };

  // Toggle user profile — any combination allowed, no mutual exclusivity
  const handleToggleProfile = async (u: UsuarioRow, profileId: string, checked: boolean) => {
    setUpdatingUserId(u.id);

    let newPerfis: string[];
    if (checked) {
      newPerfis = u.perfis.includes(profileId) ? u.perfis : [...u.perfis, profileId];
    } else {
      newPerfis = u.perfis.filter(p => p !== profileId);
      if (newPerfis.length === 0) newPerfis = ['assessor_ext'];
    }

    const { role: newRole, podeRegistrar } = deriveRoleFromPerfis(newPerfis);

    try {
      const result = await updateUserRole(u.id, newRole, podeRegistrar, newPerfis);
      if (result.success) {
        setUsuarios(prev => prev.map(usr =>
          usr.id === u.id
            ? { ...usr, role: newRole, pode_registrar_demandas: podeRegistrar, perfis: newPerfis }
            : usr
        ));
        showToast(`Perfis de ${u.nome} atualizados!`);
      } else {
        showToast(result.error || 'Erro ao atualizar', true);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro', true);
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Toggle user active/inactive status
  const handleToggleStatus = async (u: UsuarioRow) => {
    setTogglingStatusId(u.id);
    const novoAtivo = !u.ativo;
    try {
      const result = await toggleUserStatus(u.id, novoAtivo);
      if (result.success) {
        setUsuarios(prev => prev.map(usr =>
          usr.id === u.id
            ? { ...usr, ativo: novoAtivo, status_cadastro: novoAtivo ? 'ativo' : 'inativo' }
            : usr
        ));
        showToast(`${u.nome} ${novoAtivo ? 'ativado' : 'inativado'} com sucesso!`);
      } else {
        showToast(result.error || 'Erro ao alterar status', true);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro', true);
    } finally {
      setTogglingStatusId(null);
    }
  };

  const filteredUsers = usuarios.filter(u => {
    if (!userSearch) return true;
    const term = userSearch.toLowerCase();
    return u.nome.toLowerCase().includes(term) || u.email?.toLowerCase().includes(term) || u.cpf.includes(userSearch.replace(/\D/g, ''));
  });

  return (
    <div className="space-y-4">

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #1A3C6B, #3B82F6)' }}>
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>Acessos & Perfis</h1>
            <p className="text-sm" style={{ color: '#64748B' }}>Matriz de permissões por perfil de acesso</p>
          </div>
        </div>
      </div>

      {/* ── Info banner ─────────────────────────────────────────────────────── */}
      <div
        className="px-4 py-3 rounded-xl flex items-center gap-3 border text-xs animate-fade-in"
        style={{ background: 'rgba(59,130,246,0.05)', borderColor: 'rgba(59,130,246,0.15)', color: '#1E3A8A' }}
      >
        <Info className="w-4 h-4 text-blue-500 shrink-0" />
        <span><strong>Matriz Interativa</strong> — Clique em qualquer ícone para alternar a permissão. As alterações são salvas no navegador.</span>
      </div>

      {/* ── Permission Matrix ────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl overflow-hidden animate-fade-in-up"
        style={{ background: 'white', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: '700px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #F1F5F9', background: '#FAFBFC' }}>
                <th className="py-3 px-4 text-left" style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', width: '160px' }}>
                  Perfil
                </th>
                {sections.map(s => (
                  <th key={s.id} className="py-3 px-1 text-center" style={{ color: '#94A3B8', fontSize: '11px', fontWeight: 600, minWidth: '60px' }}>
                    <div className="flex flex-col items-center gap-0.5">
                      <span style={{ fontSize: '13px' }}>{s.icon}</span>
                      <span style={{ fontSize: '9px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile, idx) => (
                <tr
                  key={profile.id}
                  className="hover:bg-slate-50/60 transition-colors"
                  style={{ borderBottom: idx < profiles.length - 1 ? '1px solid #F1F5F9' : 'none' }}
                >
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ background: `linear-gradient(135deg, ${profile.gradientFrom}, ${profile.gradientTo})` }}
                      >
                        <profile.icon className="w-3 h-3 text-white" />
                      </div>
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold"
                        style={{ background: profile.bgColor, color: profile.color, border: `1px solid ${profile.borderColor}40` }}
                      >
                        {profile.label}
                      </span>
                    </div>
                  </td>
                  {sections.map(s => {
                    const perm = matrix[profile.id]?.[s.id] ?? { level: 'none' as AccessLevel };
                    return (
                      <td key={s.id} className="py-3 px-1" onClick={() => handleTogglePermission(profile.id, s.id)}>
                        <AccessIcon level={perm.level} note={perm.note} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 px-4 py-3" style={{ borderTop: '1px solid #F1F5F9', background: '#FAFBFC' }}>
          <span className="text-xs font-semibold" style={{ color: '#94A3B8' }}>Legenda:</span>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#10B981' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Acesso total</span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Parcial — hover p/ detalhes</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MinusCircle className="w-3.5 h-3.5" style={{ color: '#CBD5E1' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Sem acesso</span>
          </div>
        </div>
      </div>

      {/* ── Users Section ────────────────────────────────────────────────────── */}
      <div
        className="rounded-2xl overflow-hidden animate-fade-in-up"
        style={{ background: 'white', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}
      >
        {/* Section header */}
        <div className="px-5 py-4 border-b" style={{ borderColor: '#F1F5F9' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold" style={{ color: '#0F172A' }}>Usuários do Sistema</h2>
              <p className="text-xs mt-0.5" style={{ color: '#64748B' }}>
                Visão geral dos perfis atribuídos a cada usuário
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4" style={{ color: '#94A3B8' }} />
              <input
                type="text"
                placeholder="Buscar por nome ou CPF..."
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="pl-9 pr-4 py-2 w-full text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                style={{ borderColor: '#E2E8F0' }}
              />
            </div>
          </div>
        </div>

        {/* Profile legend bar */}
        <div className="px-5 py-2.5 flex flex-wrap gap-3 border-b" style={{ borderColor: '#F1F5F9', background: '#FAFBFC' }}>
          {profiles.map(p => (
            <div key={p.id} className="flex items-center gap-1.5">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: `linear-gradient(135deg, ${p.gradientFrom}, ${p.gradientTo})` }}
              />
              <span className="text-xs font-medium" style={{ color: '#64748B' }}>{p.label}</span>
            </div>
          ))}
        </div>

        {loadingUsers ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <span className="text-sm" style={{ color: '#64748B' }}>Carregando usuários...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-16 text-sm" style={{ color: '#64748B' }}>
            Nenhum usuário encontrado.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: '#F8FAFC' }}>
            {filteredUsers.map(u => {
              const isUpdating = updatingUserId === u.id;
              const isTogglingStatus = togglingStatusId === u.id;
              const isPendente = u.status_cadastro === 'pendente';

              return (
                <div
                  key={u.id}
                  className="px-5 py-3 flex flex-col lg:flex-row lg:items-center gap-3 hover:bg-slate-50/70 transition-colors"
                  style={{ opacity: u.ativo ? 1 : 0.6 }}
                >
                  {/* User info */}
                  <div className="flex items-center gap-2.5 min-w-0 lg:w-56 flex-shrink-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{
                        background: u.perfis.includes('master')
                          ? 'linear-gradient(135deg, #D48B10, #F5A623)'
                          : u.perfis.includes('chefe')
                          ? 'linear-gradient(135deg, #6D28D9, #8B5CF6)'
                          : u.perfis.includes('assessor_int')
                          ? 'linear-gradient(135deg, #047857, #10B981)'
                          : 'linear-gradient(135deg, #475569, #64748B)',
                        color: 'white',
                      }}
                    >
                      {u.nome.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate" style={{ color: '#0F172A' }}>{u.nome}</p>
                      <p className="text-xs truncate" style={{ color: '#94A3B8' }}>
                        {u.gabinete?.nome_vereador ? `Gab. ${u.gabinete.nome_vereador}` : 'Sem gabinete'}
                      </p>
                    </div>
                  </div>

                  {/* CPF */}
                  <div className="hidden md:block lg:w-32 flex-shrink-0">
                    <p className="text-xs font-mono" style={{ color: '#94A3B8' }}>{u.cpf}</p>
                  </div>

                  {/* Profile checkboxes — qualquer combinação permitida */}
                  <div className="flex-1">
                    {isUpdating ? (
                      <div className="flex items-center gap-2 text-xs" style={{ color: '#3B82F6' }}>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Atualizando...</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {profiles.map(profile => {
                          const isActive = u.perfis.includes(profile.id);
                          const Icon = profile.icon;
                          return (
                            <label
                              key={profile.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all select-none border hover:opacity-90 active:scale-95"
                              style={
                                isActive
                                  ? {
                                      background: profile.bgColor,
                                      color: profile.color,
                                      borderColor: `${profile.borderColor}60`,
                                      boxShadow: `0 0 0 1px ${profile.borderColor}30`,
                                    }
                                  : {
                                      background: '#F8FAFC',
                                      color: '#CBD5E1',
                                      borderColor: '#E2E8F0',
                                    }
                              }
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={isActive}
                                onChange={e => handleToggleProfile(u, profile.id, e.target.checked)}
                              />
                              <Icon className="w-3 h-3" />
                              {profile.label}
                              {isActive && (
                                <span
                                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                                  style={{ background: profile.color }}
                                />
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Status badge + toggle button */}
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span
                      className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide"
                      style={
                        isPendente
                          ? { background: 'rgba(245,166,35,0.15)', color: '#D97706', border: '1px solid rgba(245,166,35,0.3)' }
                          : u.ativo
                          ? { background: 'rgba(16,185,129,0.12)', color: '#059669', border: '1px solid rgba(16,185,129,0.25)' }
                          : { background: 'rgba(239,68,68,0.1)', color: '#DC2626', border: '1px solid rgba(239,68,68,0.2)' }
                      }
                    >
                      {isPendente ? 'Pendente' : u.ativo ? 'Ativo' : 'Inativo'}
                    </span>

                    {/* Ativar / Inativar — não disponível para pendentes */}
                    {!isPendente && (
                      <button
                        onClick={() => handleToggleStatus(u)}
                        disabled={isTogglingStatus}
                        title={u.ativo ? 'Inativar usuário' : 'Reativar usuário'}
                        className="w-7 h-7 rounded-lg flex items-center justify-center transition-all border hover:scale-105 active:scale-95"
                        style={
                          u.ativo
                            ? {
                                background: 'rgba(239,68,68,0.08)',
                                borderColor: 'rgba(239,68,68,0.2)',
                                color: '#DC2626',
                              }
                            : {
                                background: 'rgba(16,185,129,0.08)',
                                borderColor: 'rgba(16,185,129,0.2)',
                                color: '#059669',
                              }
                        }
                      >
                        {isTogglingStatus ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : u.ativo ? (
                          <PowerOff className="w-3.5 h-3.5" />
                        ) : (
                          <Power className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 animate-fade-in-up"
          style={{
            background: toastError ? '#FEF2F2' : '#F0FDF4',
            borderColor: toastError ? '#FCA5A5' : '#86EFAC',
            color: toastError ? '#991B1B' : '#166534',
          }}
        >
          {toastError
            ? <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          }
          <span className="text-xs font-semibold">{toast}</span>
        </div>
      )}
    </div>
  );
}
