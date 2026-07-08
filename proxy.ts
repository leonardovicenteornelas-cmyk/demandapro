import { type NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

// Routes that don't require authentication
const publicRoutes = [
  '/login',
  '/transparencia',
  '/protocolo',
  '/solicitar',
  '/cadastrar',
  '/master/setup',
  '/aguardando-aprovacao',
];

function isPublicRoute(pathname: string): boolean {
  return publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

function getRequiredRole(pathname: string): string | null {
  if (pathname.startsWith('/master')) return 'master';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/assessor')) return 'assessor';
  return null;
}

function isSupabaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

/**
 * Determines where a user should go after login based on their role.
 * 
 * Routing logic:
 * - master           → /master/painel (directly)
 * - assessor externo → /assessor (directly, no profile selection)
 * - assessor interno → /selecionar-perfil (pode_registrar_demandas = true → 2 profile options)
 * - admin_gestor     → /admin/dashboard (directly)
 * - admin_principal  → /selecionar-perfil (2 profile options: registrar demandas + painel interno)
 */
function getDefaultRoute(role: string, podeRegistrarDemandas: boolean): string {
  switch (role) {
    case 'master':
      return '/master/painel';
    case 'admin_principal':
      // Chefe de gabinete always has profile selection (registrar demandas + painel interno)
      return '/selecionar-perfil';
    case 'admin_gestor':
      // Gestor goes directly to dashboard
      return '/admin/dashboard';
    case 'assessor':
      // Assessor externo: direct to /assessor (1 option, no selection needed)
      // Assessor interno: /selecionar-perfil (2 options: externo + interno)
      return podeRegistrarDemandas ? '/selecionar-perfil' : '/assessor';
    default:
      return '/login';
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow static files, API routes, and Next.js internals
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/icons') ||
    pathname === '/manifest.json' ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  // If Supabase is not configured, allow all pages (dev mode)
  if (!isSupabaseConfigured()) {
    return NextResponse.next();
  }

  // Allow public routes — still refresh session if Supabase is available
  if (isPublicRoute(pathname)) {
    try {
      const { supabaseResponse } = await updateSession(request);
      return supabaseResponse;
    } catch {
      return NextResponse.next();
    }
  }

  // For protected routes, check auth
  try {
    const { user, supabase, supabaseResponse } = await updateSession(request);

    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }

    // Get user data from the usuarios table
    const { data: userData } = await supabase
      .from('usuarios')
      .select('role, ativo, status_cadastro, pode_registrar_demandas')
      .eq('id', user.id)
      .single();

    if (!userData) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'inactive');
      return NextResponse.redirect(url);
    }

    // Block inactive users
    if (!userData.ativo && userData.status_cadastro !== 'pendente') {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'inactive');
      return NextResponse.redirect(url);
    }

    // Redirect pending users to waiting page (except if already on that page)
    if (userData.status_cadastro === 'pendente') {
      if (!pathname.startsWith('/aguardando-aprovacao')) {
        const url = request.nextUrl.clone();
        url.pathname = '/aguardando-aprovacao';
        return NextResponse.redirect(url);
      }
      return supabaseResponse;
    }

    const requiredRole = getRequiredRole(pathname);

    if (requiredRole) {
      const hasAccess = (() => {
        switch (requiredRole) {
          case 'master':
            return userData.role === 'master';
          case 'admin':
            // Assessor Parlamentar Interno (assessor + pode_registrar_demandas) also gets admin access
            return (
              ['master', 'admin_principal', 'admin_gestor'].includes(userData.role) ||
              (userData.role === 'assessor' && userData.pode_registrar_demandas)
            );
          case 'assessor':
            // assessor role OR master OR admin_principal OR admin_gestor with pode_registrar_demandas flag
            return (
              userData.role === 'assessor' ||
              userData.role === 'master' ||
              userData.role === 'admin_principal' ||
              (
                userData.role === 'admin_gestor' &&
                userData.pode_registrar_demandas
              )
            );
          default:
            return false;
        }
      })();

      if (!hasAccess) {
        const url = request.nextUrl.clone();
        url.pathname = getDefaultRoute(userData.role, userData.pode_registrar_demandas);
        return NextResponse.redirect(url);
      }
    }

    // Root redirect based on role
    if (pathname === '/') {
      const url = request.nextUrl.clone();
      url.pathname = getDefaultRoute(userData.role, userData.pode_registrar_demandas);
      return NextResponse.redirect(url);
    }

    return supabaseResponse;
  } catch {
    // If Supabase fails, redirect to login
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|manifest.json).*)',
  ],
};
