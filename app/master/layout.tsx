'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import EmailWarningBanner from '@/app/components/EmailWarningBanner';
import {
  LayoutDashboard,
  Building2,
  Landmark,
  Users,
  LogOut,
  Menu,
  X,
  FileText,
  ChevronRight,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';

const navItems = [
  { href: '/master/painel', label: 'Painel Geral', icon: LayoutDashboard },
  { href: '/master/camaras', label: 'Câmaras', icon: Landmark },
  { href: '/master/gabinetes', label: 'Gabinetes', icon: Building2 },
  { href: '/master/usuarios', label: 'Usuários', icon: Users },
  { href: '/master/acessos', label: 'Acessos & Perfis', icon: ShieldCheck },
];


export default function MasterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const supabase = useSupabase();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen" style={{ background: '#F8FAFC' }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`dp-sidebar ${sidebarOpen ? 'open' : ''} md:translate-x-0`}
        style={{ background: '#0F172A' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #F5A623, #D48B10)' }}>
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-white font-bold text-lg leading-tight">DemandaPro</h2>
            <span className="text-xs font-medium px-2 py-0.5 rounded"
              style={{ background: 'rgba(245, 166, 35, 0.2)', color: '#F5A623' }}>
              MASTER
            </span>
          </div>
          {/* Close button mobile */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto md:hidden p-1 rounded hover:bg-white/10"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`dp-sidebar-link ${isActive ? 'dp-sidebar-link-active' : ''}`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{item.label}</span>
                {isActive && <ChevronRight className="w-4 h-4 opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {/* Alterar Senha */}
        <Link
          href="/alterar-senha"
          onClick={() => setSidebarOpen(false)}
          className={`dp-sidebar-link mt-auto ${pathname === '/alterar-senha' ? 'dp-sidebar-link-active' : ''}`}
        >
          <KeyRound className="w-5 h-5 flex-shrink-0" />
          <span>Alterar Senha</span>
        </Link>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="dp-sidebar-link mt-2 hover:bg-red-500/10 hover:text-red-400"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          <span>Sair</span>
        </button>
      </aside>

      {/* Main content */}
      <div className="flex-1 md:ml-[260px]">
        {/* Mobile header */}
        <header className="md:hidden sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b"
          style={{ background: 'white', borderColor: '#E2E8F0' }}>
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <Menu className="w-5 h-5" style={{ color: '#0F172A' }} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #F5A623, #D48B10)' }}>
              <FileText className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-semibold text-sm" style={{ color: '#0F172A' }}>DemandaPro</span>
          </div>
        </header>

        {/* Page content */}
        <EmailWarningBanner />
        <main className="p-4 md:p-8 max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
