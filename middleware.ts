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

export async function middleware(request: NextRequest) {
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

    // Get user role from the usuarios table
    const { data: userData } = await supabase
      .from('usuarios')
      .select('role, ativo, pode_registrar_demandas')
      .eq('id', user.id)
      .single();

    if (!userData || !userData.ativo) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'inactive');
      return NextResponse.redirect(url);
    }

    const requiredRole = getRequiredRole(pathname);

    if (requiredRole) {
      const hasAccess = (() => {
        switch (requiredRole) {
          case 'master':
            return userData.role === 'master';
          case 'admin':
            return ['master', 'admin_principal', 'admin_gestor'].includes(
              userData.role
            );
          case 'assessor':
            return ['master', 'assessor'].includes(userData.role)
              || (userData.pode_registrar_demandas && ['admin_principal', 'admin_gestor'].includes(userData.role));
          default:
            return false;
        }
      })();

      if (!hasAccess) {
        const url = request.nextUrl.clone();
        switch (userData.role) {
          case 'master':
            url.pathname = '/master/painel';
            break;
          case 'admin_principal':
          case 'admin_gestor':
            url.pathname = userData.pode_registrar_demandas ? '/selecionar-perfil' : '/admin/dashboard';
            break;
          case 'assessor':
            url.pathname = '/assessor';
            break;
          default:
            url.pathname = '/login';
        }
        return NextResponse.redirect(url);
      }
    }

    // Root redirect based on role
    if (pathname === '/') {
      const url = request.nextUrl.clone();
      switch (userData.role) {
        case 'master':
          url.pathname = '/master/painel';
          break;
        case 'admin_principal':
        case 'admin_gestor':
          url.pathname = userData.pode_registrar_demandas ? '/selecionar-perfil' : '/admin/dashboard';
          break;
        case 'assessor':
          url.pathname = '/assessor';
          break;
        default:
          url.pathname = '/login';
      }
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
