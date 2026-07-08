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
  Building2,
  Crown,
  Briefcase,
} from 'lucide-react';

// ─── Profile card definitions ─────────────────────────────────────────────────

const PROFILE_CARDS: Record<string, {
  icon: React.ElementType;
  label: string;
  description: string;
  href: string;
  gradient: string;
  glowColor: string;
  borderHover: string;
  shadowHover: string;
}> = {
  master: {
    icon: Crown,
    label: 'Master',
    description: 'Gestão global de câmaras, gabinetes e usuários',
    href: '/master/painel',
    gradient: 'linear-gradient(135deg, #D48B10, #F5A623)',
    glowColor: 'rgba(245, 166, 35, 0.3)',
    borderHover: 'rgba(245, 166, 35, 0.4)',
    shadowHover: '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(245, 166, 35, 0.1)',
  },
  chefe: {
    icon: Building2,
    label: 'Chefe de Gabinete',
    description: 'Painel completo de gestão, relatórios e configurações',
    href: '/admin/dashboard',
    gradient: 'linear-gradient(135deg, #5B21B6, #8B5CF6)',
    glowColor: 'rgba(139, 92, 246, 0.3)',
    borderHover: 'rgba(139, 92, 246, 0.4)',
    shadowHover: '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(139, 92, 246, 0.1)',
  },
  assessor_int: {
    icon: ClipboardList,
    label: 'Assessor Interno',
    description: 'Registrar e acompanhar demandas do gabinete',
    href: '/admin/dashboard',
    gradient: 'linear-gradient(135deg, #1E40AF, #3B82F6)',
    glowColor: 'rgba(59, 130, 246, 0.3)',
    borderHover: 'rgba(59, 130, 246, 0.4)',
    shadowHover: '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(59, 130, 246, 0.1)',
  },
  assessor_ext: {
    icon: Briefcase,
    label: 'Assessor de Campo',
    description: 'Abertura e registro rápido de novas demandas',
    href: '/assessor',
    gradient: 'linear-gradient(135deg, #D48B10, #F5A623)',
    glowColor: 'rgba(245, 166, 35, 0.3)',
    borderHover: 'rgba(245, 166, 35, 0.4)',
    shadowHover: '0 20px 40px rgba(0, 0, 0, 0.3), 0 0 20px rgba(245, 166, 35, 0.1)',
  },
};

// Ordem de exibição dos cards
const PROFILE_ORDER = ['master', 'chefe', 'assessor_int', 'assessor_ext'];

export default function SelecionarPerfilPage() {
  const router = useRouter();
  const supabase = useSupabase();
  const [nomeUsuario, setNomeUsuario] = useState('');
  const [perfisAtivos, setPerfisAtivos] = useState<string[]>([]);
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
          .select('nome, role, pode_registrar_demandas, status_cadastro, perfis')
          .eq('id', user.id)
          .single();

        if (!userData) {
          router.push('/login');
          return;
        }

        // Pendente: redireciona
        if (userData.status_cadastro === 'pendente') {
          router.replace('/aguardando-aprovacao');
          return;
        }

        // Resolve perfis ativos
        let perfis: string[] = Array.isArray(userData.perfis) ? userData.perfis : [];

        // Fallback para usuários sem a coluna ainda
        if (perfis.length === 0) {
          if (userData.role === 'master') perfis = ['master'];
          else if (userData.role === 'admin_principal' && userData.pode_registrar_demandas) perfis = ['chefe', 'assessor_int'];
          else if (userData.role === 'admin_principal') perfis = ['chefe'];
          else if (userData.role === 'admin_gestor' && userData.pode_registrar_demandas) perfis = ['chefe', 'assessor_int', 'assessor_ext'];
          else if (userData.role === 'admin_gestor') perfis = ['chefe', 'assessor_ext'];
          else if (userData.role === 'assessor' && userData.pode_registrar_demandas) perfis = ['assessor_int'];
          else perfis = ['assessor_ext'];
        }

        // 1 único perfil → vai direto, sem mostrar seleção
        if (perfis.length === 1) {
          const perfil = perfis[0];
          if (perfil === 'master')       { router.replace('/master/painel'); return; }
          if (perfil === 'chefe')        { router.replace('/admin/dashboard'); return; }
          if (perfil === 'assessor_int') { router.replace('/admin/dashboard'); return; }
          router.replace('/assessor');
          return;
        }

        setNomeUsuario(userData.nome);
        setPerfisAtivos(perfis);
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

  const handleSelectPerfil = (perfilId: string, href: string) => {
    // Salva o perfil ativo na sessão para uso pelas telas
    try {
      sessionStorage.setItem('perfil_ativo', perfilId);
    } catch { /* ignore */ }
    router.push(href);
  };

  const firstName = nomeUsuario.split(' ')[0] || '';

  // Ordena os cards conforme PROFILE_ORDER
  const cards = PROFILE_ORDER
    .filter(id => perfisAtivos.includes(id))
    .map(id => ({ id, ...PROFILE_CARDS[id] }));

  const roleLabel = cards.map(c => c.label).join(' + ');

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

      <div className="w-full max-w-[720px] animate-fade-in-up relative z-10">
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
            Olá, <strong style={{ color: '#F5A623' }}>{firstName}</strong>!
            {roleLabel && (
              <span
                className="ml-2 text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#94A3B8' }}
              >
                {roleLabel}
              </span>
            )}
          </p>
          <p className="text-xs mt-1" style={{ color: '#64748B' }}>
            Como deseja acessar o sistema hoje?
          </p>
        </div>

        {/* Profile selection cards */}
        <div
          className={`grid gap-4 ${
            cards.length === 1
              ? 'grid-cols-1 max-w-sm mx-auto'
              : cards.length === 2
              ? 'grid-cols-1 sm:grid-cols-2'
              : cards.length === 3
              ? 'grid-cols-1 sm:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          }`}
        >
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                id={`card-perfil-${card.id}`}
                onClick={() => handleSelectPerfil(card.id, card.href)}
                className="group relative overflow-hidden rounded-2xl p-6 text-left transition-all duration-300 cursor-pointer"
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  boxShadow: '0 8px 32px rgba(0, 0, 0, 0.2)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
                  e.currentTarget.style.borderColor = card.borderHover;
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.boxShadow = card.shadowHover;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.2)';
                }}
              >
                {/* Glow effect */}
                <div
                  className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                  style={{
                    background: `radial-gradient(circle at 50% 0%, ${card.glowColor}, transparent 70%)`,
                  }}
                />

                <div className="relative z-10">
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center mb-4 transition-transform duration-300 group-hover:scale-110"
                    style={{
                      background: card.gradient,
                      boxShadow: `0 4px 14px ${card.glowColor}`,
                    }}
                  >
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                  <h2
                    className="text-lg font-bold mb-1"
                    style={{ color: '#F1F5F9' }}
                  >
                    {card.label}
                  </h2>
                  <p className="text-sm" style={{ color: '#94A3B8' }}>
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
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
