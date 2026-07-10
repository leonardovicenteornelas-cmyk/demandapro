'use client';

import { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { getGabinetes, selfRegisterUser } from '@/lib/actions';
import {
  FileText,
  Eye,
  EyeOff,
  Loader2,
  KeyRound,
  X,
  CheckCircle,
  UserPlus,
  Clock,
  ChevronDown,
} from 'lucide-react';

interface GabineteOption {
  id: string;
  nome_vereador: string;
  partido: string;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const error = searchParams.get('error');
  const supabase = useSupabase();

  const [email, setEmail] = useState('');
  const computedLoginEmail = useRef('');
  const [senha, setSenha] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    error === 'inactive' ? 'Sua conta está desativada. Contate o administrador.' : ''
  );

  // States para o fluxo de alteração de senha obrigatória (quando logado com '000000')
  const [exigirNovaSenha, setExigirNovaSenha] = useState(false);
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // States para o fluxo de redefinição por e-mail (Esqueci minha senha)
  const [showResetModal, setShowResetModal] = useState(false);
  const [emailReset, setEmailReset] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');

  // ── States para o Modal de Auto-Cadastro ──────────────────────────
  const [showCadastroModal, setShowCadastroModal] = useState(false);
  const [gabinetes, setGabinetes] = useState<GabineteOption[]>([]);
  const [gabineteLoading, setGabineteLoading] = useState(false);
  const [cadastroNome, setCadastroNome] = useState('');
  const [cadastroCpf, setCadastroCpf] = useState('');
  const [cadastroEmail, setCadastroEmail] = useState('');
  const [cadastroGabinete, setCadastroGabinete] = useState('');
  const [cadastroLoading, setCadastroLoading] = useState(false);
  const [cadastroError, setCadastroError] = useState('');
  const [cadastroSuccess, setCadastroSuccess] = useState(false);

  const isRecovery = searchParams.get('recovery') === 'true';

  // Carrega gabinetes quando o modal abre
  useEffect(() => {
    if (!showCadastroModal) return;
    const load = async () => {
      setGabineteLoading(true);
      const { data } = await getGabinetes();
      setGabinetes(data);
      setGabineteLoading(false);
    };
    load();
  }, [showCadastroModal]);

  const openCadastroModal = () => {
    setCadastroNome('');
    setCadastroCpf('');
    setCadastroEmail('');
    setCadastroGabinete('');
    setCadastroError('');
    setCadastroSuccess(false);
    setShowCadastroModal(true);
  };

  const handleCadastroSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCadastroError('');

    const cpfDigits = cadastroCpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      setCadastroError('CPF inválido. Digite os 11 dígitos.');
      return;
    }
    if (!cadastroGabinete) {
      setCadastroError('Selecione o gabinete ao qual você pertence.');
      return;
    }

    setCadastroLoading(true);
    const result = await selfRegisterUser({
      nome: cadastroNome,
      cpfDigits,
      email: cadastroEmail,
      gabineteId: cadastroGabinete,
    });
    setCadastroLoading(false);

    if (result.success) {
      setCadastroSuccess(true);
    } else {
      setCadastroError(result.error || 'Erro ao enviar cadastro.');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const inputValue = email.trim();
    if (!inputValue) {
      setErrorMsg('Digite seu CPF ou E-mail.');
      return;
    }

    let loginEmail: string;

    if (inputValue.includes('@')) {
      // Fluxo e-mail
      if (!inputValue.includes('.')) {
        setErrorMsg('E-mail inválido.');
        return;
      }
      loginEmail = inputValue.toLowerCase();
    } else {
      // Fluxo CPF — busca o e-mail real via função pública do banco
      const cpfDigits = inputValue.replace(/\D/g, '');
      if (cpfDigits.length !== 11) {
        setErrorMsg('CPF inválido. Digite os 11 dígitos.');
        return;
      }

      // Usa RPC com SECURITY DEFINER (funciona sem autenticação)
      const { data: emailFound } = await supabase.rpc('get_email_by_cpf', { p_cpf: cpfDigits });
      loginEmail = emailFound || `${cpfDigits}@demandapro.com.br`;
    }

    // Armazena o e-mail computado para uso no re-login interno
    computedLoginEmail.current = loginEmail;

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: senha,
      });

      if (error) {
        setErrorMsg('CPF/E-mail ou senha incorretos.');
        setLoading(false);
        return;
      }

      // Se logou com a senha padrão '000000', exige a troca de senha
      if (senha === '000000') {
        setExigirNovaSenha(true);
        setLoading(false);
        return;
      }

      await prosseguirLogin();
    } catch {
      setErrorMsg('Erro de conexão. Tente novamente.');
      setLoading(false);
    }
  };

  const handleAlterarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (novaSenha.length < 6) {
      setErrorMsg('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }

    if (novaSenha === '000000') {
      setErrorMsg('Você não pode usar a senha padrão "000000". Escolha outra senha.');
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      // Atualiza a senha no Supabase Auth
      const { error } = await supabase.auth.updateUser({
        password: novaSenha,
      });

      if (error) {
        setErrorMsg(`Erro ao atualizar senha: ${error.message}`);
        setLoading(false);
        return;
      }

      // Sucesso na troca de senha, prossegue com o login
      await prosseguirLogin();
    } catch {
      setErrorMsg('Erro de conexão ao alterar senha. Tente novamente.');
      setLoading(false);
    }
  };

  const handleRecuperarSenhaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (novaSenha.length < 6) {
      setErrorMsg('A nova senha deve ter no mínimo 6 caracteres.');
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setErrorMsg('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      // Verifica se existe sessão ativa (estabelecida pelo link de recuperação)
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setErrorMsg('Sessão de recuperação expirada ou inválida. Solicite um novo link.');
        setLoading(false);
        return;
      }

      // Atualiza a senha
      const { error } = await supabase.auth.updateUser({
        password: novaSenha,
      });

      if (error) {
        setErrorMsg(`Erro ao definir senha: ${error.message}`);
        setLoading(false);
        return;
      }

      // Redireciona
      await prosseguirLogin();
    } catch {
      setErrorMsg('Erro de conexão ao definir senha. Tente novamente.');
      setLoading(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setResetSuccessMsg('');
    setResetLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailReset.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/login?recovery=true`,
      });

      if (error) {
        setErrorMsg(`Erro ao enviar e-mail: ${error.message}`);
      } else {
        setResetSuccessMsg('E-mail de recuperação enviado! Verifique sua caixa de entrada.');
      }
    } catch {
      setErrorMsg('Erro ao conectar com o serviço de e-mail.');
    } finally {
      setResetLoading(false);
    }
  };

  const prosseguirLogin = async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        // Se a sessão expirou, tenta re-logar se tiver e-mail e senha
        if (computedLoginEmail.current && (novaSenha || senha)) {
          const { error: reloginError } = await supabase.auth.signInWithPassword({
            email: computedLoginEmail.current,
            password: novaSenha || senha,
          });

          if (reloginError) {
            setErrorMsg('Erro ao estabelecer conexão. Faça login novamente.');
            setLoading(false);
            setExigirNovaSenha(false);
            return;
          }
        } else {
          setErrorMsg('Faça login com sua nova senha.');
          setLoading(false);
          // Se for recuperação, redireciona para login
          router.push('/login');
          return;
        }
      }

      // Re-busca usuário atualizado
      const { data: { user: activeUser } } = await supabase.auth.getUser();
      if (!activeUser) {
        setErrorMsg('Erro ao validar sessão. Tente logar novamente.');
        setLoading(false);
        return;
      }

      const { data: userData, error: dbError } = await supabase
        .from('usuarios')
        .select('role, ativo, status_cadastro, pode_registrar_demandas, perfis')
        .eq('id', activeUser.id)
        .single();

      if (dbError || !userData) {
        setErrorMsg('Erro ao carregar dados do perfil. Entre em contato com o suporte.');
        setLoading(false);
        return;
      }

      if (userData.status_cadastro === 'pendente') {
        router.push('/aguardando-aprovacao');
        router.refresh();
        return;
      }

      // Usuário desativado pelo Chefe de Gabinete
      if (userData.ativo === false) {
        await supabase.auth.signOut();
        setErrorMsg('Sua conta está desativada. Entre em contato com o Chefe de Gabinete.');
        setLoading(false);
        return;
      }


      if (redirect) {
        router.push(redirect);
      } else {
        const perfis: string[] = Array.isArray(userData.perfis) ? userData.perfis : [];

        // 2+ perfis → tela de seleção
        if (perfis.length >= 2) {
          router.push('/selecionar-perfil');
        } else if (perfis.length === 1) {
          // 1 perfil → vai direto para o módulo
          const perfil = perfis[0];
          if (perfil === 'master')       router.push('/master/painel');
          else if (perfil === 'chefe')   router.push('/admin/dashboard');
          else if (perfil === 'assessor_int') router.push('/admin/dashboard');
          else                           router.push('/assessor');
        } else {
          // Fallback para dados sem coluna perfis ainda (compatibilidade)
          switch (userData.role) {
            case 'master':
              router.push('/master/painel');
              break;
            case 'admin_principal':
            case 'admin_gestor':
              router.push('/selecionar-perfil');
              break;
            case 'assessor':
              if (userData.pode_registrar_demandas) {
                router.push('/selecionar-perfil');
              } else {
                router.push('/assessor');
              }
              break;
            default:
              router.push('/');
          }
        }
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(`Erro no redirecionamento: ${err instanceof Error ? err.message : 'Desconhecido'}`);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative" style={{
      background: 'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
    }}>
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #F5A623, transparent)' }} />
        <div className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #3B82F6, transparent)' }} />
      </div>

      <div className="w-full max-w-[420px] animate-fade-in-up relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{
              background: 'linear-gradient(135deg, #F5A623, #D48B10)',
              boxShadow: '0 8px 32px rgba(245, 166, 35, 0.3)',
            }}>
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            DemandaPro
          </h1>
          <p className="text-sm mt-1" style={{ color: '#94A3B8' }}>
            Gestão de Demandas Parlamentares
          </p>
        </div>

        {/* Card */}
        <div className="dp-card p-8" style={{
          background: 'rgba(255, 255, 255, 0.98)',
          backdropFilter: 'blur(20px)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
        }}>
          {isRecovery ? (
            <>
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3" style={{ background: '#DBEAFE' }}>
                  <KeyRound className="w-6 h-6" style={{ color: '#2563EB' }} />
                </div>
                <h2 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                  Redefinir sua Senha
                </h2>
                <p className="text-xs mt-1" style={{ color: '#64748B' }}>
                  Digite e confirme sua nova senha de acesso.
                </p>
              </div>

              <form onSubmit={handleRecuperarSenhaSubmit} className="space-y-5">
                <div>
                  <label htmlFor="nova-senha" className="dp-label dp-label-required">
                    Nova Senha
                  </label>
                  <div className="relative">
                    <input
                      id="nova-senha"
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="No mínimo 6 caracteres"
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      className="dp-input pr-12"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: '#94A3B8' }}
                      tabIndex={-1}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmar-senha" className="dp-label dp-label-required">
                    Confirmar Nova Senha
                  </label>
                  <input
                    id="confirmar-senha"
                    type={showNewPassword ? 'text' : 'password'}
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
                  className="dp-btn dp-btn-primary dp-btn-lg w-full"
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
                    'Redefinir e Entrar'
                  )}
                </button>
              </form>
            </>
          ) : exigirNovaSenha ? (
            <>
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full mb-3" style={{ background: '#FEF3C7' }}>
                  <KeyRound className="w-6 h-6" style={{ color: '#D97706' }} />
                </div>
                <h2 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                  Alterar Senha Obrigatória
                </h2>
                <p className="text-xs mt-1" style={{ color: '#64748B' }}>
                  Você está utilizando a senha padrão. Escolha uma nova senha de acesso.
                </p>
              </div>

              <form onSubmit={handleAlterarSenha} className="space-y-5">
                <div>
                  <label htmlFor="nova-senha" className="dp-label dp-label-required">
                    Nova Senha
                  </label>
                  <div className="relative">
                    <input
                      id="nova-senha"
                      type={showNewPassword ? 'text' : 'password'}
                      placeholder="No mínimo 6 caracteres"
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      className="dp-input pr-12"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: '#94A3B8' }}
                      tabIndex={-1}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmar-senha" className="dp-label dp-label-required">
                    Confirmar Nova Senha
                  </label>
                  <input
                    id="confirmar-senha"
                    type={showNewPassword ? 'text' : 'password'}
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
                  className="dp-btn dp-btn-primary dp-btn-lg w-full"
                  disabled={loading}
                  style={{
                    background: loading ? '#94A3B8' : 'linear-gradient(135deg, #F5A623, #D48B10)',
                    boxShadow: loading ? 'none' : '0 4px 14px rgba(245, 150, 35, 0.4)',
                  }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    'Salvar e Entrar'
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-center mb-6" style={{ color: '#0F172A' }}>
                Entrar no sistema
              </h2>

              <form onSubmit={handleLogin} className="space-y-5">
                {/* E-mail / CPF */}
                <div>
                  <label htmlFor="email" className="dp-label dp-label-required">
                    CPF ou E-mail
                  </label>
                  <input
                    id="email"
                    type="text"
                    placeholder="000.000.000-00 ou seu e-mail"
                    value={email}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Se o campo não contém '@' e começa com dígito → aplica máscara de CPF
                      if (!val.includes('@') && /^\d/.test(val)) {
                        const digits = val.replace(/\D/g, '').slice(0, 11);
                        let masked = digits;
                        if (digits.length > 9) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6,9)}-${digits.slice(9)}`;
                        } else if (digits.length > 6) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6)}`;
                        } else if (digits.length > 3) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3)}`;
                        }
                        setEmail(masked);
                      } else {
                        setEmail(val);
                      }
                    }}
                    className="dp-input"
                    autoComplete="username"
                    inputMode="text"
                    disabled={loading}
                    required
                  />
                </div>

                {/* Senha */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label htmlFor="senha" className="dp-label dp-label-required mb-0">
                      Senha
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg('');
                        setResetSuccessMsg('');
                        setEmailReset(email); // Pré-preenche
                        setShowResetModal(true);
                      }}
                      className="text-xs font-semibold transition-colors hover:underline"
                      style={{ color: '#1A3C6B' }}
                      tabIndex={-1}
                    >
                      Esqueceu a senha?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="senha"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Digite sua senha"
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      className="dp-input pr-12"
                      autoComplete="current-password"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded"
                      style={{ color: '#94A3B8' }}
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Error message */}
                {errorMsg && (
                  <div className="p-3 rounded-lg text-sm animate-fade-in"
                    style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}>
                    {errorMsg}
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  className="dp-btn dp-btn-primary dp-btn-lg w-full"
                  disabled={loading}
                  style={{
                    background: loading ? '#94A3B8' : 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
                    boxShadow: loading ? 'none' : '0 4px 14px rgba(26, 60, 107, 0.4)',
                  }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Entrando...
                    </>
                  ) : (
                    'Entrar'
                  )}
                </button>
              </form>

              {/* ── Botão de Auto-Cadastro ── */}
              <div className="mt-5 pt-5" style={{ borderTop: '1px solid #E2E8F0' }}>
                <button
                  type="button"
                  id="btn-criar-cadastro"
                  onClick={openCadastroModal}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200 hover:scale-[1.01]"
                  style={{
                    background: 'rgba(26, 60, 107, 0.06)',
                    color: '#1A3C6B',
                    border: '1.5px solid rgba(26, 60, 107, 0.2)',
                  }}
                >
                  <UserPlus className="w-4 h-4" />
                  Criar Cadastro
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs mt-6" style={{ color: '#64748B' }}>
          DemandaPro © {new Date().getFullYear()} — Todos os direitos reservados
        </p>
      </div>

      {/* ── Modal Esqueci a Senha ── */}
      {showResetModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm animate-fade-in"
            onClick={() => setShowResetModal(false)}
          />
          <div
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-[440px] p-6 rounded-2xl animate-scale-in"
            style={{
              background: 'white',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              border: '1px solid #E2E8F0',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                Recuperar Senha
              </h3>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="p-1 rounded hover:bg-gray-100 transition-colors"
                style={{ color: '#64748B' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetSuccessMsg ? (
              <div className="text-center py-6 space-y-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full" style={{ background: '#D1FAE5' }}>
                  <CheckCircle className="w-6 h-6" style={{ color: '#047857' }} />
                </div>
                <p className="text-sm font-medium" style={{ color: '#1E293B' }}>
                  {resetSuccessMsg}
                </p>
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="dp-btn dp-btn-primary w-full mt-4"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <form onSubmit={handleSendResetEmail} className="space-y-4">
                <p className="text-xs leading-relaxed" style={{ color: '#475569' }}>
                  Informe seu e-mail cadastrado. Enviaremos um link seguro para você redefinir sua senha de acesso.
                </p>

                <div>
                  <label htmlFor="reset-email" className="dp-label dp-label-required">
                    Seu e-mail
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    placeholder="digite seu e-mail"
                    value={emailReset}
                    onChange={(e) => setEmailReset(e.target.value)}
                    className="dp-input"
                    required
                    disabled={resetLoading}
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-lg text-sm"
                    style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}>
                    {errorMsg}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowResetModal(false)}
                    className="dp-btn dp-btn-outline flex-1"
                    disabled={resetLoading}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="dp-btn dp-btn-primary flex-1"
                    disabled={resetLoading}
                  >
                    {resetLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Enviar Link'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </>
      )}

      {/* ── Modal de Auto-Cadastro ── */}
      {showCadastroModal && (
        <>
          <div
            className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm animate-fade-in"
            onClick={() => !cadastroLoading && setShowCadastroModal(false)}
          />
          <div
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-[480px] rounded-2xl animate-scale-in overflow-hidden"
            style={{
              background: 'white',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.35)',
              border: '1px solid #E2E8F0',
            }}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: '1px solid #F1F5F9' }}>
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, #1A3C6B, #2A5A9B)' }}
                >
                  <UserPlus className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold" style={{ color: '#0F172A' }}>
                    Criar Cadastro
                  </h3>
                  <p className="text-xs" style={{ color: '#94A3B8' }}>
                    Solicite seu acesso ao sistema
                  </p>
                </div>
              </div>
              {!cadastroLoading && !cadastroSuccess && (
                <button
                  type="button"
                  onClick={() => setShowCadastroModal(false)}
                  className="p-1.5 rounded-lg transition-colors hover:bg-gray-100"
                  style={{ color: '#64748B' }}
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="p-6">
              {/* Tela de Sucesso */}
              {cadastroSuccess ? (
                <div className="text-center py-4 space-y-5">
                  <div className="relative inline-flex items-center justify-center">
                    <div
                      className="w-20 h-20 rounded-full flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, #D1FAE5, #A7F3D0)' }}
                    >
                      <CheckCircle className="w-10 h-10" style={{ color: '#059669' }} />
                    </div>
                    <div
                      className="absolute inset-0 rounded-full animate-ping opacity-20"
                      style={{ background: '#10B981' }}
                    />
                  </div>

                  <div>
                    <h4 className="text-lg font-bold mb-2" style={{ color: '#0F172A' }}>
                      Solicitação enviada!
                    </h4>
                    <p className="text-sm leading-relaxed" style={{ color: '#475569' }}>
                      Sua solicitação de cadastro foi encaminhada ao{' '}
                      <strong style={{ color: '#1A3C6B' }}>Chefe de Gabinete</strong>.
                      Aguarde até receber a autorização de acesso.
                    </p>
                  </div>

                  {/* Steps informativos */}
                  <div
                    className="text-left rounded-xl p-4 space-y-3"
                    style={{ background: '#F8FAFC', border: '1px solid #E2E8F0' }}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                        style={{ background: '#D1FAE5', border: '1.5px solid #10B981' }}
                      >
                        <span className="text-xs font-bold" style={{ color: '#047857' }}>✓</span>
                      </div>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: '#0F172A' }}>Cadastro registrado</p>
                        <p className="text-xs" style={{ color: '#94A3B8' }}>Seus dados foram salvos com sucesso</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 animate-pulse"
                        style={{ background: 'rgba(245, 166, 35, 0.15)', border: '1.5px solid #F5A623' }}
                      >
                        <Clock className="w-3 h-3" style={{ color: '#F5A623' }} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: '#0F172A' }}>Aguardando aprovação</p>
                        <p className="text-xs" style={{ color: '#94A3B8' }}>O Chefe de Gabinete irá analisar sua solicitação</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div
                        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                        style={{ background: 'rgba(255,255,255,0.5)', border: '1.5px solid #E2E8F0' }}
                      >
                        <span className="text-xs font-bold" style={{ color: '#CBD5E1' }}>3</span>
                      </div>
                      <div>
                        <p className="text-xs font-semibold" style={{ color: '#94A3B8' }}>Acesso liberado</p>
                        <p className="text-xs" style={{ color: '#CBD5E1' }}>Você poderá usar o sistema normalmente</p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-3 rounded-xl text-xs leading-relaxed"
                    style={{ background: 'rgba(26,60,107,0.05)', border: '1px solid rgba(26,60,107,0.12)', color: '#475569' }}
                  >
                    💡 Para acessar enquanto aguarda, use seu <strong>CPF</strong> e a senha provisória <strong>000000</strong>.
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCadastroModal(false)}
                    className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all"
                    style={{
                      background: 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
                      color: 'white',
                      boxShadow: '0 4px 14px rgba(26,60,107,0.3)',
                    }}
                  >
                    Entendido
                  </button>
                </div>
              ) : (
                /* Formulário de Cadastro */
                <form onSubmit={handleCadastroSubmit} className="space-y-4">
                  {/* Nome */}
                  <div>
                    <label htmlFor="cad-nome" className="dp-label dp-label-required">
                      Nome Completo
                    </label>
                    <input
                      id="cad-nome"
                      type="text"
                      placeholder="Seu nome completo"
                      value={cadastroNome}
                      onChange={(e) => setCadastroNome(e.target.value)}
                      className="dp-input"
                      disabled={cadastroLoading}
                      required
                    />
                  </div>

                  {/* CPF */}
                  <div>
                    <label htmlFor="cad-cpf" className="dp-label dp-label-required">
                      CPF
                    </label>
                    <input
                      id="cad-cpf"
                      type="text"
                      placeholder="000.000.000-00"
                      value={cadastroCpf}
                      onChange={(e) => {
                        const val = e.target.value;
                        const digits = val.replace(/\D/g, '').slice(0, 11);
                        let masked = digits;
                        if (digits.length > 9) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6,9)}-${digits.slice(9)}`;
                        } else if (digits.length > 6) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3,6)}.${digits.slice(6)}`;
                        } else if (digits.length > 3) {
                          masked = `${digits.slice(0,3)}.${digits.slice(3)}`;
                        }
                        setCadastroCpf(masked);
                      }}
                      className="dp-input"
                      inputMode="numeric"
                      disabled={cadastroLoading}
                      required
                    />
                  </div>

                  {/* E-mail */}
                  <div>
                    <label htmlFor="cad-email" className="dp-label dp-label-required">
                      E-mail
                    </label>
                    <input
                      id="cad-email"
                      type="email"
                      placeholder="seuemail@exemplo.com"
                      value={cadastroEmail}
                      onChange={(e) => setCadastroEmail(e.target.value)}
                      className="dp-input"
                      disabled={cadastroLoading}
                      required
                    />
                  </div>

                  {/* Gabinete */}
                  <div>
                    <label htmlFor="cad-gabinete" className="dp-label dp-label-required">
                      Gabinete
                    </label>
                    <div className="relative">
                      {gabineteLoading ? (
                        <div className="dp-input flex items-center gap-2" style={{ color: '#94A3B8' }}>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-sm">Carregando gabinetes...</span>
                        </div>
                      ) : (
                        <>
                          <select
                            id="cad-gabinete"
                            value={cadastroGabinete}
                            onChange={(e) => setCadastroGabinete(e.target.value)}
                            className="dp-input appearance-none pr-10"
                            disabled={cadastroLoading}
                            required
                            style={{ color: cadastroGabinete ? '#0F172A' : '#94A3B8' }}
                          >
                            <option value="" disabled>Selecione o gabinete</option>
                            {gabinetes.map((g) => (
                              <option key={g.id} value={g.id} style={{ color: '#0F172A' }}>
                                {g.nome_vereador} ({g.partido})
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                            style={{ color: '#94A3B8' }}
                          />
                        </>
                      )}
                    </div>
                  </div>

                  {/* Erro */}
                  {cadastroError && (
                    <div
                      className="p-3 rounded-lg text-sm animate-fade-in"
                      style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}
                    >
                      {cadastroError}
                    </div>
                  )}

                  {/* Botões */}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCadastroModal(false)}
                      className="dp-btn dp-btn-outline flex-1"
                      disabled={cadastroLoading}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="dp-btn dp-btn-primary flex-1"
                      disabled={cadastroLoading}
                      style={{
                        background: cadastroLoading
                          ? '#94A3B8'
                          : 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
                        border: 'none',
                        boxShadow: cadastroLoading ? 'none' : '0 4px 14px rgba(26,60,107,0.4)',
                      }}
                    >
                      {cadastroLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Enviando...
                        </>
                      ) : (
                        'Enviar Solicitação'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen flex items-center justify-center"
          style={{
            background:
              'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
          }}
        >
          <Loader2
            className="w-8 h-8 animate-spin"
            style={{ color: '#94A3B8' }}
          />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
