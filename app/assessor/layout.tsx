'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import { ClipboardList, LogOut, Home, FilePlus, ArrowLeftRight, BarChart3, FileText, KeyRound } from 'lucide-react';
import EmailWarningBanner from '@/app/components/EmailWarningBanner';

const navItems = [
  { href: '/assessor', label: 'Início', icon: Home },
  { href: '/assessor/nova-demanda', label: 'Nova Demanda', icon: FilePlus },
  { href: '/assessor/meu-painel', label: 'Meu Painel', icon: BarChart3 },
  { href: '/assessor/relatorios', label: 'Relatórios', icon: FileText },
];

export default function AssessorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasMultiProfile, setHasMultiProfile] = useState(false);
  const supabase = useSupabase();

  const checkMultiProfile = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.replace('/login');
        return;
      }
      const { data: userData } = await supabase
        .from('usuarios')
        .select('pode_registrar_demandas, status_cadastro, role')
        .eq('id', user.id)
        .single();

      // Assessor ainda não aprovado → bloqueia acesso
      if (userData?.status_cadastro === 'pendente') {
        router.replace('/aguardando-aprovacao');
        return;
      }

      const isMulti = ['admin_principal', 'admin_gestor'].includes(userData?.role) || !!userData?.pode_registrar_demandas;
      setHasMultiProfile(isMulti);
    } catch { /* ignore */ }
  }, [supabase, router]);

  useEffect(() => {
    checkMultiProfile();
  }, [checkMultiProfile]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#F8FAFC' }}>
      {/* Top bar */}
      <header
        className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 border-b"
        style={{ background: 'white', borderColor: '#E2E8F0' }}
      >
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{
              background:
                'linear-gradient(135deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))',
            }}
          >
            <ClipboardList className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-sm" style={{ color: '#0F172A' }}>
            DemandaPro
          </span>
        </div>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-2 rounded-lg hover:bg-gray-100 relative"
        >
          <div className="space-y-1">
            <div className="w-5 h-0.5 rounded" style={{ background: '#475569' }} />
            <div className="w-5 h-0.5 rounded" style={{ background: '#475569' }} />
            <div className="w-3 h-0.5 rounded" style={{ background: '#475569' }} />
          </div>
        </button>
      </header>

      {/* Dropdown menu */}
      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(false)}
          />
          <div
            className="fixed top-14 right-3 z-40 w-56 rounded-xl overflow-hidden animate-scale-in"
            style={{
              background: 'white',
              boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.15)',
              border: '1px solid #E2E8F0',
              transformOrigin: 'top right',
            }}
          >
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-4 py-3 text-sm transition-colors"
                  style={{
                    color: isActive ? '#1A3C6B' : '#475569',
                    background: isActive ? '#EFF6FF' : 'transparent',
                    fontWeight: isActive ? 600 : 400,
                  }}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
            <div className="h-px" style={{ background: '#E2E8F0' }} />
            {hasMultiProfile && (
              <Link
                href="/selecionar-perfil"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-3 text-sm w-full transition-colors hover:bg-blue-50"
                style={{ color: '#3B82F6' }}
              >
                <ArrowLeftRight className="w-4 h-4" />
                Alternar Perfil
              </Link>
            )}
            {/* Alterar Senha */}
            <Link
              href="/alterar-senha"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3 text-sm w-full transition-colors hover:bg-blue-50"
              style={{ color: '#475569' }}
            >
              <KeyRound className="w-4 h-4" />
              Alterar Senha
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 text-sm w-full transition-colors hover:bg-red-50"
              style={{ color: '#EF4444' }}
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </>
      )}

      {/* Content */}
      <EmailWarningBanner />
      <main className="flex-1 p-4 pb-24 max-w-lg mx-auto w-full">
        {children}
      </main>

      {/* Bottom nav (mobile) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-20 flex border-t"
        style={{ background: 'white', borderColor: '#E2E8F0' }}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex-1 flex flex-col items-center gap-1 py-3 transition-colors"
              style={{
                color: isActive ? 'var(--gabinete-primary, #1A3C6B)' : '#94A3B8',
              }}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
