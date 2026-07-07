'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { ClipboardList, Clock, LogOut, RefreshCw } from 'lucide-react';

export default function AguardandoAprovacaoPage() {
  const router = useRouter();
  const supabase = useSupabase();
  const [nomeUsuario, setNomeUsuario] = useState('');
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      const { data: userData } = await supabase
        .from('usuarios')
        .select('nome, status_cadastro')
        .eq('id', user.id)
        .single();

      if (!userData) { router.push('/login'); return; }

      // If already approved, redirect to proper place
      if (userData.status_cadastro === 'ativo') {
        router.replace('/assessor');
        return;
      }

      setNomeUsuario(userData.nome);
    };
    loadUser();
  }, [supabase, router]);

  const handleCheckAgain = async () => {
    setChecking(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.push('/login'); return; }

    const { data: userData } = await supabase
      .from('usuarios')
      .select('status_cadastro, ativo')
      .eq('id', user.id)
      .single();

    if (userData?.status_cadastro === 'ativo') {
      router.replace('/assessor');
    } else {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const firstName = nomeUsuario.split(' ')[0] || '';

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: 'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
      }}
    >
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-40 -right-40 w-96 h-96 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #F5A623, transparent)' }}
        />
        <div
          className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full opacity-10"
          style={{ background: 'radial-gradient(circle, #3B82F6, transparent)' }}
        />
        {/* Animated rings */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full opacity-5 animate-ping"
          style={{ border: '1px solid #F5A623', animationDuration: '3s' }}
        />
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full opacity-5 animate-ping"
          style={{ border: '1px solid #F5A623', animationDuration: '4s', animationDelay: '1s' }}
        />
      </div>

      <div className="relative z-10 w-full max-w-md text-center animate-fade-in-up">
        {/* Logo */}
        <div
          className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6 mx-auto"
          style={{
            background: 'linear-gradient(135deg, #F5A623, #D48B10)',
            boxShadow: '0 8px 32px rgba(245, 166, 35, 0.4)',
          }}
        >
          <ClipboardList className="w-10 h-10 text-white" />
        </div>

        <h1 className="text-3xl font-bold text-white mb-2">DemandaPro</h1>

        {/* Card */}
        <div
          className="mt-8 rounded-2xl p-8"
          style={{
            background: 'rgba(255, 255, 255, 0.06)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)',
          }}
        >
          {/* Clock icon with pulse */}
          <div className="relative inline-flex items-center justify-center mb-6">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{
                background: 'rgba(245, 166, 35, 0.15)',
                border: '2px solid rgba(245, 166, 35, 0.3)',
              }}
            >
              <Clock className="w-10 h-10" style={{ color: '#F5A623' }} />
            </div>
            <div
              className="absolute inset-0 rounded-full animate-ping opacity-20"
              style={{ background: '#F5A623' }}
            />
          </div>

          <h2 className="text-xl font-bold text-white mb-2">
            {firstName ? `Olá, ${firstName}!` : 'Cadastro recebido!'}
          </h2>
          <p className="text-sm mb-6" style={{ color: '#94A3B8' }}>
            Seu cadastro foi realizado com sucesso e está{' '}
            <strong style={{ color: '#F5A623' }}>aguardando aprovação</strong>{' '}
            do Chefe de Gabinete.
          </p>

          {/* Status steps */}
          <div className="space-y-3 mb-8 text-left">
            {/* Step 1 - done */}
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: '#D1FAE5', border: '2px solid #10B981' }}
              >
                <span className="text-xs font-bold" style={{ color: '#047857' }}>✓</span>
              </div>
              <div>
                <p className="text-sm font-medium text-white">Cadastro realizado</p>
                <p className="text-xs" style={{ color: '#64748B' }}>Seus dados foram registrados</p>
              </div>
            </div>

            {/* Step 2 - pending */}
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 animate-pulse"
                style={{ background: 'rgba(245, 166, 35, 0.2)', border: '2px solid #F5A623' }}
              >
                <span className="text-xs font-bold" style={{ color: '#F5A623' }}>2</span>
              </div>
              <div>
                <p className="text-sm font-medium text-white">Aguardando aprovação</p>
                <p className="text-xs" style={{ color: '#64748B' }}>O Chefe de Gabinete irá liberar seu acesso</p>
              </div>
            </div>

            {/* Step 3 - waiting */}
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(255,255,255,0.05)', border: '2px solid rgba(255,255,255,0.1)' }}
              >
                <span className="text-xs font-bold" style={{ color: '#475569' }}>3</span>
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: '#64748B' }}>Acesso liberado</p>
                <p className="text-xs" style={{ color: '#475569' }}>Você poderá usar o sistema normalmente</p>
              </div>
            </div>
          </div>

          {/* Check again button */}
          <button
            onClick={handleCheckAgain}
            disabled={checking}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-sm transition-all duration-200 mb-3"
            style={{
              background: 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
              color: 'white',
              boxShadow: '0 4px 14px rgba(26, 60, 107, 0.4)',
              opacity: checking ? 0.7 : 1,
            }}
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Verificando...' : 'Verificar aprovação'}
          </button>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm transition-all duration-200"
            style={{
              color: '#94A3B8',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <LogOut className="w-4 h-4" />
            Sair do sistema
          </button>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: '#334155' }}>
          DemandaPro © {new Date().getFullYear()} — Entre em contato com o responsável do gabinete caso precise de suporte.
        </p>
      </div>
    </div>
  );
}
