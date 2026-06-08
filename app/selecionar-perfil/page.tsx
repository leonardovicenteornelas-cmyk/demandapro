'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  LayoutDashboard,
  FilePlus,
  ClipboardList,
  Loader2,
  LogOut,
} from 'lucide-react';

export default function SelecionarPerfilPage() {
  const router = useRouter();
  const supabase = useSupabase();
  const [nomeUsuario, setNomeUsuario] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.push('/login');
          return;
        }

        const { data: userData } = await supabase
          .from('usuarios')
          .select('nome, role, pode_registrar_demandas')
          .eq('id', user.id)
          .single();

        if (!userData || !userData.pode_registrar_demandas) {
          // User shouldn't be here — redirect to their default
          router.push('/');
          return;
        }

        setNomeUsuario(userData.nome);
        setRole(userData.role);
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };
    loadUser();
  }, [supabase, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const firstName = nomeUsuario.split(' ')[0] || '';

  const adminLabel =
    role === 'admin_principal' ? 'Painel do Gabinete' : 'Gerenciar Demandas';
  const adminDescription =
    role === 'admin_principal'
      ? 'Dashboard, relatórios e gestão completa'
      : 'Atualizar andamento e encaminhar demandas';

  if (loading) {
    return (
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
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background:
          'linear-gradient(135deg, #0F172A 0%, #1A3C6B 50%, #0F2847 100%)',
      }}
    >
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute -top-40 -right-40 w-80 h-80 rounded-full opacity-10"
          style={{
            background: 'radial-gradient(circle, #F5A623, transparent)',
          }}
        />
        <div
          className="absolute -bottom-20 -left-20 w-60 h-60 rounded-full opacity-10"
          style={{
            background: 'radial-gradient(circle, #3B82F6, transparent)',
          }}
        />
        <div
          className="absolute top-1/4 left-1/3 w-40 h-40 rounded-full opacity-5"
          style={{
            background: 'radial-gradient(circle, #8B5CF6, transparent)',
          }}
        />
      </div>

      <div className="w-full max-w-[520px] animate-fade-in-up relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
            style={{
              background: 'linear-gradient(135deg, #F5A623, #D48B10)',
              boxShadow: '0 8px 32px rgba(245, 166, 35, 0.3)',
            }}
          >
            <ClipboardList className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            DemandaPro
          </h1>
          <p className="text-sm mt-2" style={{ color: '#CBD5E1' }}>
            Olá, <strong style={{ color: '#F5A623' }}>{firstName}</strong>! Como
            deseja acessar o sistema?
          </p>
        </div>

        {/* Profile selection cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card: Painel do Gabinete */}
          <button
            id="btn-perfil-admin"
            onClick={() => router.push('/admin/dashboard')}
            className="group relative overflow-hidden rounded-2xl p-6 text-left transition-all duration-300 cursor-pointer"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
              e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(59, 130, 246, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 8px 32px rgba(0, 0, 0, 0.2)';
            }}
          >
            {/* Glow effect */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(circle at 50% 0%, rgba(59, 130, 246, 0.15), transparent 70%)',
              }}
            />

            <div className="relative z-10">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110"
                style={{
                  background: 'linear-gradient(135deg, #1E40AF, #3B82F6)',
                  boxShadow: '0 4px 14px rgba(59, 130, 246, 0.3)',
                }}
              >
                <LayoutDashboard className="w-7 h-7 text-white" />
              </div>
              <h2
                className="text-lg font-bold mb-1"
                style={{ color: '#F1F5F9' }}
              >
                {adminLabel}
              </h2>
              <p className="text-sm" style={{ color: '#94A3B8' }}>
                {adminDescription}
              </p>
            </div>
          </button>

          {/* Card: Registrar Demanda */}
          <button
            id="btn-perfil-assessor"
            onClick={() => router.push('/assessor')}
            className="group relative overflow-hidden rounded-2xl p-6 text-left transition-all duration-300 cursor-pointer"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
              e.currentTarget.style.borderColor = 'rgba(245, 166, 35, 0.4)';
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow =
                '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(245, 166, 35, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow =
                '0 8px 32px rgba(0, 0, 0, 0.2)';
            }}
          >
            {/* Glow effect */}
            <div
              className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              style={{
                background:
                  'radial-gradient(circle at 50% 0%, rgba(245, 166, 35, 0.15), transparent 70%)',
              }}
            />

            <div className="relative z-10">
              <div
                className="w-14 h-14 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110"
                style={{
                  background: 'linear-gradient(135deg, #D48B10, #F5A623)',
                  boxShadow: '0 4px 14px rgba(245, 166, 35, 0.3)',
                }}
              >
                <FilePlus className="w-7 h-7 text-white" />
              </div>
              <h2
                className="text-lg font-bold mb-1"
                style={{ color: '#F1F5F9' }}
              >
                Registrar Demanda
              </h2>
              <p className="text-sm" style={{ color: '#94A3B8' }}>
                Abrir nova demanda para um cidadão
              </p>
            </div>
          </button>
        </div>

        {/* Logout button */}
        <div className="text-center mt-8">
          <button
            id="btn-perfil-logout"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all duration-200"
            style={{
              color: '#94A3B8',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#F87171';
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
              e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#94A3B8';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            }}
          >
            <LogOut className="w-4 h-4" />
            Sair do sistema
          </button>
        </div>

        {/* Footer */}
        <p
          className="text-center text-xs mt-6"
          style={{ color: '#475569' }}
        >
          DemandaPro © {new Date().getFullYear()} — Todos os direitos
          reservados
        </p>
      </div>
    </div>
  );
}
