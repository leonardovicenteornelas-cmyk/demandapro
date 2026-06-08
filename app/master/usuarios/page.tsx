'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { resetUserPassword } from '@/lib/actions';
import { formatCPFDisplay } from '@/lib/formatters';
import { Users, Loader2, Search, KeyRound, CheckCircle, AlertCircle } from 'lucide-react';
import { USER_ROLE_LABELS, type UserRole } from '@/lib/types';

interface UsuarioRow {
  id: string;
  nome: string;
  cpf: string;
  role: UserRole;
  ativo: boolean;
  ultimo_login: string | null;
  created_at: string;
  gabinete: { nome_vereador: string } | null;
}

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [toast, setToast] = useState('');

  const supabase = useSupabase();

  const loadUsuarios = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('usuarios')
      .select('id, nome, cpf, role, ativo, ultimo_login, created_at, gabinete:gabinetes(nome_vereador)')
      .order('created_at', { ascending: false });

    if (filterRole) {
      query = query.eq('role', filterRole);
    }

    const { data } = await query;
    setUsuarios((data as unknown as UsuarioRow[]) || []);
    setLoading(false);
  }, [supabase, filterRole]);

  useEffect(() => {
    loadUsuarios();
  }, [loadUsuarios]);

  const filtered = usuarios.filter((u) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      u.nome.toLowerCase().includes(term) ||
      u.cpf.includes(search.replace(/\D/g, ''))
    );
  });

  const formatCPFLocal = (cpf: string) => formatCPFDisplay(cpf);

  const resetPassword = async (userId: string, nome: string) => {
    const result = await resetUserPassword(userId);
    if (result.success) {
      setToast(`Senha de ${nome} resetada para: ${result.newPassword}`);
    } else {
      setToast(`❌ ${result.error || 'Erro ao resetar senha'}`);
    }
    setTimeout(() => setToast(''), 8000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#0F172A' }}>
          Usuários
        </h1>
        <p className="mt-1 text-sm" style={{ color: '#64748B' }}>
          Todos os usuários do sistema
        </p>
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
          style={{ maxWidth: '200px' }}
        >
          <option value="">Todos os perfis</option>
          <option value="master">Master</option>
          <option value="admin_principal">Admin Principal</option>
          <option value="admin_gestor">Admin Gestor</option>
          <option value="assessor">Assessor</option>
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
            <p className="text-sm" style={{ color: '#64748B' }}>
              Nenhum usuário encontrado.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dp-table">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Perfil</th>
                  <th>Gabinete</th>
                  <th>Status</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium">{u.nome}</td>
                    <td className="font-mono text-sm" style={{ color: '#64748B' }}>
                      {formatCPFLocal(u.cpf)}
                    </td>
                    <td>
                      <span className="dp-badge dp-badge-encaminhado">
                        {USER_ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td style={{ color: '#64748B' }}>
                      {u.gabinete?.nome_vereador || '—'}
                    </td>
                    <td>
                      <span className={`dp-badge ${u.ativo ? 'dp-badge-concluido' : 'dp-badge-arquivado'}`}>
                        {u.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => resetPassword(u.id, u.nome)}
                        className="dp-btn dp-btn-ghost dp-btn-sm"
                        title="Resetar senha"
                      >
                        <KeyRound className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <div className="dp-toast" style={{ maxWidth: '500px' }}>
          {toast.startsWith('❌') ? (
            <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#DC2626' }} />
          ) : (
            <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#F59E0B' }} />
          )}
          <span className="text-sm font-medium">{toast.replace('❌ ', '')}</span>
        </div>
      )}
    </div>
  );
}
