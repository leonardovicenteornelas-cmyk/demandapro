'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSupabase } from '@/lib/hooks/useSupabase';
import {
  LayoutDashboard,
  FileText,
  Users,
  Tags,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ClipboardList,
  UserSearch,
  ArrowLeftRight,
  ShieldCheck,
  KeyRound,
  Inbox,
} from 'lucide-react';
import EmailWarningBanner from '@/app/components/EmailWarningBanner';

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  roles?: string[]; // which roles can see this item; undefined = all
};

const navItems: NavItem[] = [
  { href: '/admin/dashboard',    label: 'Dashboard',     icon: LayoutDashboard, roles: ['admin_principal', 'admin_gestor', 'assessor_interno', 'chefe'] },
  { href: '/admin/gestao-demandas', label: 'Gestão de Demandas', icon: Inbox, roles: ['admin_principal', 'admin_gestor', 'assessor_interno', 'chefe'] },
  { href: '/admin/demandas',     label: 'Histórico de Demandas', icon: ClipboardList },
  { href: '/admin/cidadaos',     label: 'Cidadãos',      icon: UserSearch },
  { href: '/admin/assessores',   label: 'Assessores',    icon: Users,           roles: ['admin_principal', 'admin_gestor', 'chefe'] },
  { href: '/admin/aprovacoes',   label: 'Aprovações',    icon: ShieldCheck,     roles: ['admin_principal', 'chefe'] },
  { href: '/admin/categorias',   label: 'Categorias',    icon: Tags,            roles: ['admin_principal', 'admin_gestor', 'assessor_interno', 'chefe'] },
  { href: '/admin/relatorios',   label: 'Relatórios',    icon: FileText,        roles: ['admin_principal', 'admin_gestor', 'assessor_interno', 'chefe'] },
  { href: '/admin/configuracoes',label: 'Configurações', icon: Settings,        roles: ['admin_principal', 'admin_gestor', 'assessor_interno', 'chefe'] },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [hasMultiProfile, setHasMultiProfile] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [userRole, setUserRole] = useState<string>('');
  const [userPerfis, setUserPerfis] = useState<string[]>([]);
  const [podeRegistrar, setPodeRegistrar] = useState(false);
  const supabase = useSupabase();

  const checkMultiProfile = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: userData } = await supabase
        .from('usuarios')
        .select('pode_registrar_demandas, gabinete_id, role, perfis')
        .eq('id', user.id)
        .single();
      const isMulti = userData?.role === 'admin_principal' || !!userData?.pode_registrar_demandas;
      setHasMultiProfile(isMulti);
      if (userData?.role) setUserRole(userData.role);
      if (userData?.pode_registrar_demandas !== undefined) setPodeRegistrar(userData.pode_registrar_demandas);
      // Count pending assessors for this gabinete (only for admin_principal / chefe)
      const perfisArr: string[] = Array.isArray(userData?.perfis) ? userData.perfis : [];
      setUserPerfis(perfisArr);
      const isChefe = userData?.role === 'admin_principal' || perfisArr.includes('chefe');
      if (isChefe && userData?.gabinete_id) {
        const { count } = await supabase
          .from('usuarios')
          .select('id', { count: 'exact', head: true })
          .eq('gabinete_id', userData.gabinete_id)
          .eq('status_cadastro', 'pendente');
        setPendingCount(count ?? 0);
      }
    } catch { /* ignore */ }
  }, [supabase]);

  useEffect(() => {
    checkMultiProfile();
  }, [checkMultiProfile]);

  // Resolve the effective role string for filtering nav items.
  // admin_principal → mostra Aprovações diretamente via role
  // perfis inclui 'chefe' → effectiveRole = 'chefe' (também mostra Aprovações)
  // assessor + pode_registrar_demandas = 'assessor_interno', assessor without = 'assessor_campo'
  const effectiveRole = (() => {
    if (userRole === 'assessor') {
      return podeRegistrar ? 'assessor_interno' : 'assessor_campo';
    }
    // Se a role é admin_principal mas o perfil ativo selecionado é 'chefe', prioriza 'admin_principal'
    // (já inclui Aprovações). Se a role for outra coisa mas perfis inclui 'chefe', usa 'chefe'.
    if (userPerfis.includes('chefe') && userRole !== 'admin_principal') {
      return 'chefe';
    }
    return userRole;
  })();

  const visibleNavItems = navItems.filter(item => {
    if (!item.roles) return true; // visible to all
    return item.roles.includes(effectiveRole);
  });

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
        style={{ background: 'linear-gradient(180deg, #0F172A 0%, #1E293B 100%)' }}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 mb-8">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--gabinete-primary, #1A3C6B), var(--gabinete-secondary, #F5A623))' }}
          >
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-white font-bold text-base leading-tight truncate">
              DemandaPro
            </h2>
            <span
              className="text-xs font-medium px-2 py-0.5 rounded"
              style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#60A5FA' }}
            >
              ADMIN
            </span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto md:hidden p-1 rounded hover:bg-white/10"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`dp-sidebar-link ${isActive ? 'dp-sidebar-link-active' : ''}`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.href === '/admin/aprovacoes' && pendingCount > 0 && (
                  <span
                    className="ml-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold animate-pulse"
                    style={{ background: '#F5A623', color: 'white', fontSize: '10px' }}
                  >
                    {pendingCount}
                  </span>
                )}
                {isActive && <ChevronRight className="w-4 h-4 opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {/* Alterar Senha */}
        <Link
          href="/alterar-senha"
          onClick={() => setSidebarOpen(false)}
          className={`dp-sidebar-link ${pathname === '/alterar-senha' ? 'dp-sidebar-link-active' : ''}`}
        >
          <KeyRound className="w-5 h-5 flex-shrink-0" />
          <span>Alterar Senha</span>
        </Link>

        {/* Profile switch + Logout */}
        {hasMultiProfile && (
          <Link
            href="/selecionar-perfil"
            className="dp-sidebar-link hover:bg-blue-500/10 hover:text-blue-400"
          >
            <ArrowLeftRight className="w-5 h-5 flex-shrink-0" />
            <span>Alternar Perfil</span>
          </Link>
        )}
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
        <header
          className="md:hidden sticky top-0 z-20 flex items-center gap-3 px-4 py-3 border-b"
          style={{ background: 'white', borderColor: '#E2E8F0' }}
        >
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            <Menu className="w-5 h-5" style={{ color: '#0F172A' }} />
          </button>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, #1A3C6B, #F5A623)' }}
            >
              <ClipboardList className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-semibold text-sm" style={{ color: '#0F172A' }}>
              DemandaPro
            </span>
          </div>
        </header>

        {/* Page content */}
        <EmailWarningBanner />
        <main className="p-4 md:p-8 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
