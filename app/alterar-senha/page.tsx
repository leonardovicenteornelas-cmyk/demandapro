'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { updateUserEmail } from '@/lib/actions';
import { KeyRound, Eye, EyeOff, Loader2, CheckCircle, ArrowLeft } from 'lucide-react';

export default function AlterarSenhaPage() {
  const router = useRouter();
  const supabase = useSupabase();

  const [userId, setUserId] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userRole, setUserRole] = useState<string>('');
  const [podeRegistrar, setPodeRegistrar] = useState<boolean>(false);
  const [loadingUser, setLoadingUser] = useState(true);

  // Form states
  const [email, setEmail] = useState('');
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
        setUserId(user.id);
        setUserEmail(user.email || '');
        setEmail(user.email || '');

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
        return '/selecionar-perfil';
      case 'assessor':
        return podeRegistrar ? '/selecionar-perfil' : '/assessor';
      default:
        return '/';
    }
  };

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!senhaAtual) {
      setErrorMsg('Digite sua senha atual para autorizar as alterações.');
      return;
    }

    const emailChanged = email.trim().toLowerCase() !== userEmail.toLowerCase();
    const passwordChanged = !!novaSenha;

    if (!emailChanged && !passwordChanged) {
      setErrorMsg('Nenhuma alteração foi feita.');
      return;
    }

    if (emailChanged) {
      if (!email.trim() || !email.includes('@') || !email.includes('.')) {
        setErrorMsg('Digite um e-mail válido.');
        return;
      }
    }

    if (passwordChanged) {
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

      // 2. Atualizar e-mail se necessário
      if (emailChanged) {
        const emailResult = await updateUserEmail(userId, email.trim());
        if (!emailResult.success) {
          setErrorMsg(`Erro ao atualizar e-mail: ${emailResult.error}`);
          setLoading(false);
          return;
        }
      }

      // 3. Atualizar para a nova senha se preenchida
      if (passwordChanged) {
        const { error: updateError } = await supabase.auth.updateUser({
          password: novaSenha,
        });

        if (updateError) {
          setErrorMsg(`Erro ao atualizar senha: ${updateError.message}`);
          setLoading(false);
          return;
        }
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(getBackLink());
      }, 2500);
    } catch {
      setErrorMsg('Erro de conexão ao salvar alterações. Tente novamente.');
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
                Alterações salvas com sucesso!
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
                    Alterar Senha e E-mail
                  </h1>
                  <p className="text-xs" style={{ color: '#64748B' }}>
                    Atualize seus dados de acesso ao sistema
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveChanges} className="space-y-4">
                {/* E-mail */}
                <div>
                  <label htmlFor="email" className="dp-label dp-label-required">E-mail da Conta</label>
                  <input
                    id="email"
                    type="email"
                    placeholder="seu-email@dominio.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="dp-input"
                    disabled={loading}
                    required
                  />
                  {userEmail.endsWith('@demandapro.com.br') && (
                    <div
                      className="mt-2 p-2.5 rounded-lg flex items-start gap-2 text-xs font-medium"
                      style={{ background: '#FEF3C7', border: '1px solid #FDE68A', color: '#92400E' }}
                    >
                      ⚠️ Você está usando um <strong>e-mail temporário</strong>. Altere aqui para seu e-mail real para habilitar a recuperação de senha.
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 my-4 pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
                    Alterar Senha (Opcional)
                  </p>

                  <div className="space-y-4">
                    {/* Nova Senha */}
                    <div>
                      <label htmlFor="nova-senha" className="dp-label">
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
                      <label htmlFor="confirmar-nova-senha" className="dp-label">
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
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-gray-100 my-4 pt-4">
                  {/* Senha Atual */}
                  <div>
                    <label htmlFor="senha-atual" className="dp-label dp-label-required">
                      Senha Atual
                    </label>
                    <div className="relative">
                      <input
                        id="senha-atual"
                        type={showSenhaAtual ? 'text' : 'password'}
                        placeholder="Confirme sua senha atual para salvar"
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
                      Salvando...
                    </>
                  ) : (
                    'Salvar Alterações'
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
