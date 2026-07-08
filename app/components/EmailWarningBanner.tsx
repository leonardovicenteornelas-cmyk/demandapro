'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { updateUserEmail } from '@/lib/actions';
import { MailWarning, X, CheckCircle, Loader2, Eye, EyeOff } from 'lucide-react';

/**
 * Banner de aviso exibido quando o usuário está usando um e-mail temporário
 * (@demandapro.com.br). Permite cadastrar um e-mail real diretamente no banner.
 * O aviso reaparece a cada nova sessão (usa sessionStorage para controlar dismissal).
 */
export default function EmailWarningBanner() {
  const supabase = useSupabase();
  const [show, setShow] = useState(false);
  const [userId, setUserId] = useState('');
  const [currentEmail, setCurrentEmail] = useState('');
  const [showModal, setShowModal] = useState(false);

  // Form states
  const [newEmail, setNewEmail] = useState('');
  const [senhaAtual, setSenhaAtual] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const checkEmail = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const email = user.email || '';
      const isTemp = email.endsWith('@demandapro.com.br');

      if (!isTemp) return; // E-mail real cadastrado, não exibe nada

      // Verifica se o usuário já dismissou nesta sessão
      const dismissed = sessionStorage.getItem(`email_warning_dismissed_${user.id}`);
      if (dismissed) return;

      setUserId(user.id);
      setCurrentEmail(email);
      setShow(true);
    } catch {
      // silencioso
    }
  }, [supabase]);

  useEffect(() => {
    checkEmail();
  }, [checkEmail]);

  const handleDismiss = () => {
    setShow(false);
    if (userId) {
      sessionStorage.setItem(`email_warning_dismissed_${userId}`, '1');
    }
  };

  const handleOpenModal = () => {
    setShowModal(true);
    setErrorMsg('');
    setSuccess(false);
    setNewEmail('');
    setSenhaAtual('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!newEmail.trim() || !newEmail.includes('@') || !newEmail.includes('.')) {
      setErrorMsg('Digite um e-mail válido.');
      return;
    }

    if (newEmail.trim().toLowerCase().endsWith('@demandapro.com.br')) {
      setErrorMsg('Digite um e-mail real, não o e-mail temporário do sistema.');
      return;
    }

    if (!senhaAtual) {
      setErrorMsg('Digite sua senha atual para confirmar a alteração.');
      return;
    }

    setLoading(true);

    try {
      // 1. Reautenticar com a senha atual
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: currentEmail,
        password: senhaAtual,
      });

      if (signInError) {
        setErrorMsg('Senha incorreta.');
        setLoading(false);
        return;
      }

      // 2. Atualizar e-mail via server action
      const result = await updateUserEmail(userId, newEmail.trim());
      if (!result.success) {
        setErrorMsg(result.error || 'Erro ao atualizar e-mail.');
        setLoading(false);
        return;
      }

      setSuccess(true);
      // Oculta o banner após sucesso
      setTimeout(() => {
        setShowModal(false);
        setShow(false);
      }, 2500);
    } catch {
      setErrorMsg('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (!show) return null;

  return (
    <>
      {/* Banner principal */}
      <div
        className="flex items-center gap-3 px-4 py-3 text-sm relative"
        style={{
          background: 'linear-gradient(90deg, #FEF3C7, #FEF9EC)',
          borderBottom: '1px solid #FDE68A',
        }}
      >
        <div
          className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center"
          style={{ background: '#FDE68A' }}
        >
          <MailWarning className="w-4 h-4" style={{ color: '#B45309' }} />
        </div>

        <p className="flex-1 text-xs font-medium" style={{ color: '#78350F' }}>
          Você está usando um <strong>e-mail temporário</strong>. Cadastre seu e-mail real para
          poder recuperar a senha caso esqueça.
        </p>

        <button
          onClick={handleOpenModal}
          className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
          style={{
            background: '#D97706',
            color: 'white',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = '#B45309')}
          onMouseLeave={e => (e.currentTarget.style.background = '#D97706')}
        >
          Cadastrar E-mail
        </button>

        <button
          onClick={handleDismiss}
          className="flex-shrink-0 p-1 rounded hover:bg-amber-200/60 transition-colors"
          style={{ color: '#92400E' }}
          title="Dispensar por esta sessão"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Modal de cadastro de e-mail */}
      {showModal && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
            onClick={() => !loading && setShowModal(false)}
          />
          <div
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-full max-w-[420px] rounded-2xl p-6"
            style={{
              background: 'white',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
              border: '1px solid #E2E8F0',
            }}
          >
            {success ? (
              <div className="text-center py-4 space-y-4">
                <div
                  className="inline-flex items-center justify-center w-14 h-14 rounded-full"
                  style={{ background: '#D1FAE5' }}
                >
                  <CheckCircle className="w-7 h-7" style={{ color: '#047857' }} />
                </div>
                <h3 className="text-lg font-bold" style={{ color: '#0F172A' }}>
                  E-mail cadastrado com sucesso!
                </h3>
                <p className="text-sm" style={{ color: '#64748B' }}>
                  Seu e-mail real foi salvo. Use-o para recuperar sua senha quando necessário.
                </p>
              </div>
            ) : (
              <>
                {/* Header */}
                <div className="flex items-center gap-3 mb-5">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, #D97706, #F59E0B)' }}
                  >
                    <MailWarning className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold" style={{ color: '#0F172A' }}>
                      Cadastrar E-mail Real
                    </h3>
                    <p className="text-xs" style={{ color: '#64748B' }}>
                      Necessário para recuperação de senha
                    </p>
                  </div>
                  <button
                    onClick={() => !loading && setShowModal(false)}
                    className="ml-auto p-1 rounded hover:bg-gray-100 transition-colors"
                    style={{ color: '#64748B' }}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Info box */}
                <div
                  className="p-3 rounded-lg mb-4 text-xs"
                  style={{ background: '#FEF3C7', border: '1px solid #FDE68A', color: '#78350F' }}
                >
                  Seu e-mail atual é <strong>{currentEmail}</strong> (temporário).
                  Após cadastrar um e-mail real, você poderá usá-lo para fazer login e recuperar a senha.
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Novo e-mail */}
                  <div>
                    <label className="dp-label dp-label-required">
                      Seu e-mail real
                    </label>
                    <input
                      type="email"
                      placeholder="seuemail@exemplo.com"
                      value={newEmail}
                      onChange={e => setNewEmail(e.target.value)}
                      className="dp-input"
                      disabled={loading}
                      required
                      autoFocus
                    />
                  </div>

                  {/* Confirmar com senha */}
                  <div>
                    <label className="dp-label dp-label-required">
                      Confirme sua senha atual
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Digite sua senha para confirmar"
                        value={senhaAtual}
                        onChange={e => setSenhaAtual(e.target.value)}
                        className="dp-input pr-12"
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
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      className="p-3 rounded-lg text-sm"
                      style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowModal(false)}
                      className="dp-btn dp-btn-outline flex-1"
                      disabled={loading}
                    >
                      Agora não
                    </button>
                    <button
                      type="submit"
                      className="dp-btn dp-btn-primary flex-1"
                      disabled={loading}
                      style={{
                        background: loading
                          ? '#94A3B8'
                          : 'linear-gradient(135deg, #D97706, #F59E0B)',
                        boxShadow: loading ? 'none' : '0 4px 14px rgba(217, 119, 6, 0.35)',
                      }}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Salvando...
                        </>
                      ) : (
                        'Salvar E-mail'
                      )}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
