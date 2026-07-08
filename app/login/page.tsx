'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { formatCPF, cpfToEmail } from '@/lib/formatters';
import { FileText, Eye, EyeOff, Loader2, KeyRound } from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect');
  const error = searchParams.get('error');
  const supabase = useSupabase();

  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(
    error === 'inactive' ? 'Sua conta está desativada. Contate o administrador.' : ''
  );

  // States para o fluxo de alteração de senha obrigatória
  const [exigirNovaSenha, setExigirNovaSenha] = useState(false);
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      setErrorMsg('CPF inválido. Digite os 11 dígitos.');
      return;
    }

    if (!senha) {
      setErrorMsg('Digite sua senha.');
      return;
    }

    setLoading(true);

    try {
      const email = cpfToEmail(cpf);

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password: senha,
      });

      if (error) {
        setErrorMsg('CPF ou senha incorretos.');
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

  const prosseguirLogin = async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        // Se a sessão expirou ou perdeu o estado após a troca de senha,
        // força o login com a nova senha inserida pelo usuário
        const email = cpfToEmail(cpf);
        const { error: reloginError } = await supabase.auth.signInWithPassword({
          email,
          password: novaSenha || senha,
        });

        if (reloginError) {
          setErrorMsg('Erro ao restabelecer conexão após troca de senha. Tente fazer login novamente.');
          setLoading(false);
          setExigirNovaSenha(false);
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
        .select('role, status_cadastro, pode_registrar_demandas')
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

      if (redirect) {
        router.push(redirect);
      } else {
        switch (userData.role) {
          case 'master':
            router.push('/master/painel');
            break;
          case 'admin_principal':
          case 'admin_gestor':
            if (userData.pode_registrar_demandas) {
              router.push('/selecionar-perfil');
            } else {
              router.push('/admin/dashboard');
            }
            break;
          case 'assessor':
            router.push('/assessor');
            break;
          default:
            router.push('/');
        }
      }
      router.refresh();
    } catch (err) {
      setErrorMsg(`Erro no redirecionamento: ${err instanceof Error ? err.message : 'Desconhecido'}`);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{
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
          {exigirNovaSenha ? (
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
                    background: loading ? '#94A3B8' : 'linear-gradient(135deg, #D48B10, #F5A623)',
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
                {/* CPF */}
                <div>
                  <label htmlFor="cpf" className="dp-label dp-label-required">
                    CPF
                  </label>
                  <input
                    id="cpf"
                    type="text"
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(formatCPF(e.target.value))}
                    className="dp-input"
                    autoComplete="username"
                    disabled={loading}
                  />
                </div>

                {/* Senha */}
                <div>
                  <label htmlFor="senha" className="dp-label dp-label-required">
                    Senha
                  </label>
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
            </>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-xs mt-6" style={{ color: '#64748B' }}>
          DemandaPro © {new Date().getFullYear()} — Todos os direitos reservados
        </p>
      </div>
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
