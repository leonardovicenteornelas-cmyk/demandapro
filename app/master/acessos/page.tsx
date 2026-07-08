'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { updateUserRole } from '@/lib/actions';
import { 
  ShieldCheck, 
  CheckCircle2, 
  MinusCircle, 
  AlertTriangle, 
  Search, 
  Users, 
  Loader2, 
  Check, 
  Info 
} from 'lucide-react';

// ─── Permission matrix definition ────────────────────────────────────────────

type AccessLevel = 'full' | 'partial' | 'none';

interface Permission {
  level: AccessLevel;
  note?: string;
}

interface ProfileRow {
  id: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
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
  gabinete: { nome_vereador: string } | null;
}

const profiles: ProfileRow[] = [
  { id: 'master',         label: 'Master',            color: '#F5A623', bgColor: 'rgba(245,166,35,0.15)',   borderColor: '#F5A623' },
  { id: 'chefe',          label: 'Chefe de Gabinete', color: '#8B5CF6', bgColor: 'rgba(139,92,246,0.15)',   borderColor: '#8B5CF6' },
  { id: 'assessor_int',  label: 'Assessor Interno',  color: '#10B981', bgColor: 'rgba(16,185,129,0.15)',   borderColor: '#10B981' },
  { id: 'assessor_ext',  label: 'Assessor de Campo',  color: '#6B7280', bgColor: 'rgba(107,114,128,0.15)',  borderColor: '#6B7280' },
];

const sections: Section[] = [
  { id: 'painel',         label: 'Painel',             icon: '📊' },
  { id: 'demandas',       label: 'Demandas',           icon: '📋' },
  { id: 'cidadaos',       label: 'Cidadãos',           icon: '👥' },
  { id: 'assessores',     label: 'Assessores',         icon: '🧑‍💼' },
  { id: 'categorias',     label: 'Categorias',         icon: '🏷️' },
  { id: 'relatorios',     label: 'Relatórios',         icon: '📈' },
  { id: 'configuracoes',  label: 'Config.',            icon: '⚙️' },
  { id: 'camaras',        label: 'Câmaras',            icon: '🏛️' },
  { id: 'gabinetes',      label: 'Gabinetes',          icon: '🏠' },
  { id: 'usuarios',       label: 'Usuários',           icon: '🔑' },
  { id: 'aprovacoes',     label: 'Aprovações',         icon: '✅' },
];

// Default initial permissions matrix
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

function AccessIcon({ level, note }: { level: AccessLevel; note?: string }) {
  if (level === 'full') {
    return (
      <div className="group relative flex items-center justify-center cursor-pointer transition-transform hover:scale-110" title={note || 'Acesso total'}>
        <CheckCircle2
          className="w-5 h-5"
          style={{ color: '#10B981' }}
        />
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
        <AlertTriangle
          className="w-4 h-4"
          style={{ color: '#F59E0B' }}
        />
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

export default function AcessosPage() {
  const supabase = useSupabase();
  const [matrix, setMatrix] = useState<Record<string, Record<string, Permission>>>(defaultPermissions);

  // Users listing state
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Toast notification state
  const [toast, setToast] = useState('');
  const [toastError, setToastError] = useState(false);

  const showToast = (msg: string, error = false) => {
    setToast(msg);
    setToastError(error);
    setTimeout(() => setToast(''), 4000);
  };

  // Load custom permissions from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('demandapro_permissions_matrix');
      if (saved) {
        setMatrix(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load matrix from localStorage', e);
    }
  }, []);

  // Fetch users from database
  const loadUsuarios = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, cpf, email, role, ativo, status_cadastro, pode_registrar_demandas, gabinete:gabinetes(nome_vereador)')
        .order('nome', { ascending: true });
      if (error) throw error;
      setUsuarios((data as unknown as UsuarioRow[]) || []);
    } catch (err: any) {
      showToast(err.message || 'Erro ao carregar usuários', true);
    } finally {
      setLoadingUsers(false);
    }
  }, [supabase]);

  useEffect(() => {
    loadUsuarios();
  }, [loadUsuarios]);

  // Click handler to toggle/cycle permissions matrix
  const handleTogglePermission = (profileId: string, sectionId: string) => {
    setMatrix(prev => {
      const current = prev[profileId]?.[sectionId]?.level || 'none';
      let next: AccessLevel = 'none';

      // Cycle: none -> full -> partial -> none
      if (current === 'none') next = 'full';
      else if (current === 'full') next = 'partial';
      else if (current === 'partial') next = 'none';

      const updated = {
        ...prev,
        [profileId]: {
          ...prev[profileId],
          [sectionId]: {
            ...prev[profileId]?.[sectionId],
            level: next
          }
        }
      };

      try {
        localStorage.setItem('demandapro_permissions_matrix', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });
    showToast('Permissão atualizada na matriz!');
  };

  // Helper to check if a specific profile is active for a user
  const checkUserProfileActive = (u: UsuarioRow, profileId: string): boolean => {
    if (profileId === 'master') {
      return u.role === 'master';
    }
    if (profileId === 'chefe') {
      return u.role === 'admin_principal' || u.role === 'admin_gestor';
    }
    if (profileId === 'assessor_int') {
      return u.pode_registrar_demandas === true && u.role !== 'master';
    }
    if (profileId === 'assessor_ext') {
      return u.role === 'admin_gestor' || (u.role === 'assessor' && !u.pode_registrar_demandas);
    }
    return false;
  };

  // Toggle user profile checkbox with multi-profile support mapped to role/pode_registrar_demandas
  const handleToggleProfile = async (u: UsuarioRow, profileId: string, checked: boolean) => {
    setUpdatingUserId(u.id);

    // Current states
    const currentMaster = u.role === 'master';
    let currentChefe = u.role === 'admin_principal' || u.role === 'admin_gestor';
    let currentAssessorInt = u.pode_registrar_demandas === true && u.role !== 'master';
    let currentAssessorExt = u.role === 'admin_gestor' || (u.role === 'assessor' && !u.pode_registrar_demandas);

    let newRole = u.role as 'master' | 'admin_principal' | 'admin_gestor' | 'assessor';
    let newPodeRegistrar = !!u.pode_registrar_demandas;

    if (profileId === 'master') {
      if (checked) {
        newRole = 'master';
        newPodeRegistrar = false;
      } else {
        newRole = 'assessor';
        newPodeRegistrar = false;
      }
    } else {
      // Toggle the target role
      if (profileId === 'chefe') currentChefe = checked;
      if (profileId === 'assessor_int') currentAssessorInt = checked;
      if (profileId === 'assessor_ext') currentAssessorExt = checked;

      // Map combinations
      if (currentChefe) {
        if (currentAssessorInt && currentAssessorExt) {
          newRole = 'admin_gestor';
          newPodeRegistrar = true;
        } else if (currentAssessorInt) {
          newRole = 'admin_principal';
          newPodeRegistrar = true;
        } else if (currentAssessorExt) {
          newRole = 'admin_gestor';
          newPodeRegistrar = false;
        } else {
          newRole = 'admin_principal';
          newPodeRegistrar = false;
        }
      } else {
        if (currentAssessorInt) {
          newRole = 'assessor';
          newPodeRegistrar = true;
        } else {
          newRole = 'assessor';
          newPodeRegistrar = false;
        }
      }
    }

    try {
      const result = await updateUserRole(u.id, newRole, newPodeRegistrar);
      if (result.success) {
        setUsuarios(prev => prev.map(usr => usr.id === u.id ? { ...usr, role: newRole, pode_registrar_demandas: newPodeRegistrar } : usr));
        showToast(`Perfis de ${u.nome} atualizados com sucesso!`);
      } else {
        showToast(result.error || 'Erro ao atualizar perfis', true);
      }
    } catch (err: any) {
      showToast(err.message || 'Erro ao processar alteração', true);
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Filter users by search input
  const filteredUsers = usuarios.filter(u => {
    if (!userSearch) return true;
    const term = userSearch.toLowerCase();
    return (
      u.nome.toLowerCase().includes(term) ||
      u.email?.toLowerCase().includes(term) ||
      u.cpf.includes(userSearch.replace(/\D/g, ''))
    );
  });

  return (
    <div className="space-y-8">
      {/* Toast Alert */}
      {toast && (
        <div 
          className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border animate-bounce flex items-center gap-2"
          style={{
            background: toastError ? '#FEF2F2' : '#F0FDF4',
            borderColor: toastError ? '#FCA5A5' : '#86EFAC',
            color: toastError ? '#991B1B' : '#166534',
          }}
        >
          <Check className="w-4 h-4" />
          <span className="text-xs font-semibold">{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #1A3C6B, #3B82F6)' }}
          >
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
              Acessos & Perfis
            </h1>
            <p className="text-sm" style={{ color: '#64748B' }}>
              Matriz de permissões por perfil de acesso
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Helper Alert */}
      <div 
        className="p-4 rounded-xl flex items-start gap-3 border text-sm"
        style={{
          background: 'rgba(59, 130, 246, 0.05)',
          borderColor: 'rgba(59, 130, 246, 0.15)',
          color: '#1E3A8A'
        }}
      >
        <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block mb-0.5">Matriz Interativa</span>
          Você pode clicar em qualquer círculo/ícone na matriz abaixo para alternar ou redefinir a permissão do respectivo módulo. As alterações são persistidas no seu navegador.
        </div>
      </div>

      {/* Permission Matrix */}
      <div
        className="rounded-2xl overflow-hidden animate-fade-in-up"
        style={{
          background: '#0F172A',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: '700px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {/* Empty top-left cell */}
                <th
                  className="py-4 px-4 text-left"
                  style={{ color: '#64748B', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', width: '160px' }}
                >
                  Perfil
                </th>
                {sections.map((s) => (
                  <th
                    key={s.id}
                    className="py-4 px-2 text-center"
                    style={{ color: '#64748B', fontSize: '11px', fontWeight: 600, minWidth: '72px' }}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span style={{ fontSize: '16px' }}>{s.icon}</span>
                      <span style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile, idx) => (
                <tr
                  key={profile.id}
                  style={{
                    borderBottom: idx < profiles.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                  }}
                >
                  {/* Profile label */}
                  <td className="py-4 px-4">
                    <span
                      className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold"
                      style={{
                        background: profile.bgColor,
                        color: profile.color,
                        border: `1px solid ${profile.borderColor}40`,
                      }}
                    >
                      {profile.label}
                    </span>
                  </td>

                  {/* Permission cells */}
                  {sections.map((s) => {
                    const perm = matrix[profile.id]?.[s.id] ?? { level: 'none' as AccessLevel };
                    return (
                      <td 
                        key={s.id} 
                        className="py-4 px-2"
                        onClick={() => handleTogglePermission(profile.id, s.id)}
                      >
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
        <div
          className="flex flex-wrap items-center gap-6 px-6 py-4"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <span className="text-xs font-medium" style={{ color: '#475569' }}>Legenda:</span>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" style={{ color: '#10B981' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Acesso total</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" style={{ color: '#F59E0B' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Acesso parcial — passe o mouse para detalhes</span>
          </div>
          <div className="flex items-center gap-2">
            <MinusCircle className="w-4 h-4" style={{ color: '#334155' }} />
            <span className="text-xs" style={{ color: '#64748B' }}>Sem acesso</span>
          </div>
        </div>
      </div>

      {/* Profile details cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-in-up">
        {profiles.map((profile) => {
          const profilePerms = matrix[profile.id] ?? {};
          const totalSections = sections.length;
          const fullCount = sections.filter(s => profilePerms[s.id]?.level === 'full').length;
          const partialCount = sections.filter(s => profilePerms[s.id]?.level === 'partial').length;
          const noneCount = sections.filter(s => profilePerms[s.id]?.level === 'none').length;

          return (
            <div
              key={profile.id}
              className="rounded-xl p-5"
              style={{
                background: 'white',
                border: '1px solid #E2E8F0',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              }}
            >
              <div className="flex items-center gap-3 mb-4">
                <span
                  className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold"
                  style={{
                    background: profile.bgColor,
                    color: profile.color,
                    border: `1px solid ${profile.borderColor}40`,
                  }}
                >
                  {profile.label}
                </span>
                <span className="text-xs ml-auto" style={{ color: '#94A3B8' }}>
                  {totalSections} módulos
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: '#10B981' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Acesso total</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{fullCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#F59E0B' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Acesso parcial</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{partialCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MinusCircle className="w-3.5 h-3.5" style={{ color: '#9CA3AF' }} />
                    <span className="text-xs" style={{ color: '#475569' }}>Sem acesso</span>
                  </div>
                  <span className="text-xs font-semibold" style={{ color: '#0F172A' }}>{noneCount}</span>
                </div>
              </div>

              {/* Access bar */}
              <div className="mt-4 h-2 rounded-full overflow-hidden" style={{ background: '#F1F5F9' }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${((fullCount + partialCount * 0.5) / totalSections) * 100}%`,
                    background: `linear-gradient(90deg, ${profile.color}cc, ${profile.color})`,
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
              <p className="text-xs mt-1" style={{ color: '#94A3B8' }}>
                {Math.round(((fullCount + partialCount * 0.5) / totalSections) * 100)}% de acesso
              </p>
            </div>
          );
        })}
      </div>

      {/* Section: Users list with profile changes */}
      <div 
        className="rounded-2xl p-6 space-y-6 animate-fade-in-up"
        style={{
          background: 'white',
          border: '1px solid #E2E8F0',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
              <Users className="w-5 h-5 text-slate-700" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Usuários do Sistema</h2>
              <p className="text-xs text-slate-500">Mude os perfis e atribuições de acessos de cada usuário</p>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative max-w-md w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por nome ou CPF..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="pl-9 pr-4 py-2 w-full text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>
        </div>

        {loadingUsers ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            <span className="text-sm text-slate-500">Carregando usuários...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm">
            Nenhum usuário encontrado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 font-semibold">
                  <th className="pb-3 pl-2">Usuário</th>
                  <th className="pb-3">CPF</th>
                  <th className="pb-3">Gabinete</th>
                  <th className="pb-3">Perfil de Acesso</th>
                  <th className="pb-3 text-right pr-2">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 pl-2">
                      <div className="font-semibold text-slate-900">{u.nome}</div>
                      <div className="text-xs text-slate-500">{u.email || 'Sem e-mail'}</div>
                    </td>
                    <td className="py-4 text-slate-600 font-mono text-xs">{u.cpf}</td>
                    <td className="py-4 text-slate-600">
                      {u.gabinete?.nome_vereador ? `Gab. ${u.gabinete.nome_vereador}` : <span className="text-slate-400 italic">Nenhum</span>}
                    </td>
                    <td className="py-4">
                      {updatingUserId === u.id ? (
                        <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Atualizando...</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-x-4 gap-y-2 py-1 max-w-[340px]">
                          {profiles.map((profile) => {
                            const isChecked = checkUserProfileActive(u, profile.id);
                            return (
                              <label
                                key={profile.id}
                                className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold select-none hover:opacity-85 transition-opacity"
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => handleToggleProfile(u, profile.id, e.target.checked)}
                                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                                <span style={{ color: profile.color }} className="text-xxs uppercase tracking-wider font-bold">
                                  {profile.label}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="py-4 text-right pr-2">
                      <span 
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xxs font-bold uppercase ${
                          u.ativo ? 'bg-green-50 text-green-700 border border-green-150' : 'bg-red-50 text-red-700 border border-red-150'
                        }`}
                      >
                        {u.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
