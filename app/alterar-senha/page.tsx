'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { KeyRound, Eye, EyeOff, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';

export default function AlterarSenhaPage() {
  const router = useRouter();
  const supabase = useSupabase();

  const [userEmail, setUserEmail] = useState<string>('');
  const [userRole, setUserRole] = useState<string>('');
  const [podeRegistrar, setPodeRegistrar] = useState<boolean>(false);
  const [loadingUser, setLoadingUser] = useState(true);

  // Form states
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');

  const [showSenhaAtual, setShowSenhaAtual] = useState(false);
  const [showNovaSenha, setShowNovaSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch current user details on mount
  useEffect(() => {
    async function loadUser() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.replace('/login');
          return;
        }
        setUserEmail(user.email || '');

        const { data: userData } = await supabase
          .from('usuarios')
          .select('role, pode_registrar_demandas')
          .eq('id', user.id)
          .single();

        if (userData) {
          setUserRole(userData.role);
          setPodeRegistrar(!!userData.pode_registrar_demandas);
        }
      } catch (err) {
        console.error('Erro ao carregar dados do usuário:', err);
      } finally {
        setLoadingUser(false);
      }
    }
    loadUser();
  }, [supabase, router]);

  // Determine back link based on user role
  const getBackLink = () => {
    switch (userRole) {
      case 'master':
        return '/master/painel';
      case 'admin_principal':
        return '/selecionar-perfil';
      case 'admin_gestor':
        return '/admin/dashboard';
      case 'assessor':
        return podeRegistrar ? '/selecionar-perfil' : '/assessor';
      default:
        return '/';
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!senhaAtual) {
      setErrorMsg('Digite sua senha atual.');
      return;
    }

    if (novaSenha.length < 6) {
      setErrorMsg('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }

    if (novaSenha === '000000') {
      setErrorMsg('Você não pode utilizar a senha padrão "000000".');
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      // 1. Validar senha atual re-autenticando o usuário
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: senhaAtual,
      });

      if (signInError) {
        setErrorMsg('A senha atual está incorreta.');
        setLoading(false);
        return;
      }

      // 2. Atualizar para a nova senha
      const { error: updateError } = await supabase.auth.updateUser({
        password: novaSenha,
      });

      if (updateError) {
        setErrorMsg(`Erro ao atualizar senha: ${updateError.message}`);
        setLoading(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(getBackLink());
      }, 2500);
    } catch {
      setErrorMsg('Erro de conexão ao alterar a senha. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (loadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#F8FAFC' }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#94A3B8' }} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4" style={{ background: '#F8FAFC' }}>
      <div className="w-full max-w-[440px] animate-fade-in-up">
        {/* Back Link */}
        <button
          onClick={() => router.push(getBackLink())}
          className="flex items-center gap-2 text-sm font-medium mb-6 hover:opacity-80 transition-opacity"
          style={{ color: '#475569' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o Painel
        </button>

        {/* Card */}
        <div className="dp-card p-8" style={{ background: 'white' }}>
          {success ? (
            <div className="text-center py-6 space-y-4">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full" style={{ background: '#D1FAE5' }}>
                <CheckCircle className="w-8 h-8" style={{ color: '#047857' }} />
              </div>
              <h2 className="text-xl font-bold" style={{ color: '#0F172A' }}>
                Senha alterada com sucesso!
              </h2>
              <p className="text-sm" style={{ color: '#64748B' }}>
                Redirecionando você de volta para o painel...
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: 'linear-gradient(135deg, #1A3C6B, #F5A623)' }}>
                  <KeyRound className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                    Alterar Senha
                  </h1>
                  <p className="text-xs" style={{ color: '#64748B' }}>
                    Altere sua senha de acesso ao sistema
                  </p>
                </div>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                {/* E-mail (Somente leitura para contexto) */}
                <div>
                  <label className="dp-label">E-mail da Conta</label>
                  <input
                    type="text"
                    value={userEmail}
                    className="dp-input bg-gray-50 cursor-not-allowed"
                    disabled
                  />
                </div>

                {/* Senha Atual */}
                <div>
                  <label htmlFor="senha-atual" className="dp-label dp-label-required">
                    Senha Atual
                  </label>
                  <div className="relative">
                    <input
                      id="senha-atual"
                      type={showSenhaAtual ? 'text' : 'password'}
                      placeholder="Digite sua senha atual"
                      value={senhaAtual}
                      onChange={(e) => setSenhaAtual(e.target.value)}
                      className="dp-input pr-12"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowSenhaAtual(!showSenhaAtual)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: '#94A3B8' }}
                      tabIndex={-1}
                    >
                      {showSenhaAtual ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Nova Senha */}
                <div>
                  <label htmlFor="nova-senha" className="dp-label dp-label-required">
                    Nova Senha
                  </label>
                  <div className="relative">
                    <input
                      id="nova-senha"
                      type={showNovaSenha ? 'text' : 'password'}
                      placeholder="Mínimo 6 caracteres"
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      className="dp-input pr-12"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNovaSenha(!showNovaSenha)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: '#94A3B8' }}
                      tabIndex={-1}
                    >
                      {showNovaSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Confirmar Nova Senha */}
                <div>
                  <label htmlFor="confirmar-nova-senha" className="dp-label dp-label-required">
                    Confirmar Nova Senha
                  </label>
                  <input
                    id="confirmar-nova-senha"
                    type={showNovaSenha ? 'text' : 'password'}
                    placeholder="Repita a nova senha"
                    value={confirmarNovaSenha}
                    onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                    className="dp-input"
                    disabled={loading}
                    required
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-lg text-sm animate-fade-in"
                    style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}>
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  className="dp-btn dp-btn-primary dp-btn-lg w-full pt-2"
                  disabled={loading}
                  style={{
                    background: loading ? '#94A3B8' : 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
                    boxShadow: loading ? 'none' : '0 4px 14px rgba(26, 60, 107, 0.4)',
                  }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Alterando...
                    </>
                  ) : (
                    'Salvar Nova Senha'
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
