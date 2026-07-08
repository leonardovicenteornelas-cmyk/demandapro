'use client';

import { useState } from 'react';
import { formatCPF } from '@/lib/formatters';
import { createMasterUser } from '@/lib/actions';
import { FileText, ShieldCheck, Loader2, CheckCircle } from 'lucide-react';

export default function SetupPage() {
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const digits = cpf.replace(/\D/g, '');
    if (digits.length !== 11) {
      setError('CPF inválido.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('E-mail inválido.');
      return;
    }
    if (senha.length < 6) {
      setError('A senha deve ter no mínimo 6 caracteres.');
      return;
    }
    if (!nome.trim()) {
      setError('Digite seu nome.');
      return;
    }

    setLoading(true);

    try {
      const result = await createMasterUser({
        nome,
        cpfDigits: digits,
        email: email.trim(),
        senha,
      });

      if (!result.success) {
        setError(result.error || 'Erro desconhecido ao criar usuário Master.');
        setLoading(false);
        return;
      }

      setSuccess(true);
    } catch {
      setError('Erro de conexão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{
        background: 'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
      }}>
        <div className="w-full max-w-md animate-fade-in-up">
          <div className="dp-card p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-4"
              style={{ background: '#D1FAE5' }}>
              <CheckCircle className="w-8 h-8" style={{ color: '#047857' }} />
            </div>
            <h2 className="text-xl font-bold mb-2" style={{ color: '#0F172A' }}>
              Master criado com sucesso!
            </h2>
            <p className="text-sm mb-6" style={{ color: '#475569' }}>
              Seu usuário Master foi configurado. Agora você pode fazer login no sistema.
            </p>
            <a href="/login" className="dp-btn dp-btn-primary dp-btn-lg w-full"
              style={{ background: 'linear-gradient(135deg, #1A3C6B, #2A5A9B)', textDecoration: 'none' }}>
              Ir para o Login
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{
      background: 'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
    }}>
      <div className="w-full max-w-md animate-fade-in-up">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{ background: 'linear-gradient(135deg, #F5A623, #D48B10)', boxShadow: '0 8px 32px rgba(245, 166, 35, 0.3)' }}>
            <FileText className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">DemandaPro</h1>
          <p className="text-sm mt-1" style={{ color: '#94A3B8' }}>Configuração Inicial do Sistema</p>
        </div>

        {/* Form Card */}
        <div className="dp-card p-8" style={{
          background: 'rgba(255, 255, 255, 0.98)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
        }}>
          <div className="flex items-center gap-3 mb-6 p-3 rounded-lg"
            style={{ background: '#DBEAFE', border: '1px solid #93C5FD' }}>
            <ShieldCheck className="w-5 h-5 flex-shrink-0" style={{ color: '#1D4ED8' }} />
            <p className="text-sm" style={{ color: '#1E40AF' }}>
              Crie o primeiro usuário <strong>Master</strong> do sistema. Esta página só pode ser usada uma vez.
            </p>
          </div>

          <form onSubmit={handleSetup} className="space-y-5">
            <div>
              <label htmlFor="nome" className="dp-label dp-label-required">Nome completo</label>
              <input
                id="nome"
                type="text"
                placeholder="Seu nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="dp-input"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="cpf" className="dp-label dp-label-required">CPF</label>
              <input
                id="cpf"
                type="text"
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(formatCPF(e.target.value))}
                className="dp-input"
                disabled={loading}
              />
            </div>

            <div>
              <label htmlFor="email" className="dp-label dp-label-required">E-mail</label>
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
            </div>

            <div>
              <label htmlFor="senha" className="dp-label dp-label-required">Senha</label>
              <input
                id="senha"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="dp-input"
                disabled={loading}
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg text-sm animate-fade-in"
                style={{ background: '#FEE2E2', color: '#DC2626', border: '1px solid #FECACA' }}>
                {error}
              </div>
            )}

            <button type="submit" className="dp-btn dp-btn-primary dp-btn-lg w-full"
              disabled={loading}
              style={{
                background: loading ? '#94A3B8' : 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
                boxShadow: loading ? 'none' : '0 4px 14px rgba(26, 60, 107, 0.4)',
              }}>
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Criando...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  Criar Usuário Master
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
