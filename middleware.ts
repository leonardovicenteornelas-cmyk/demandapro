import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

/**
 * Prefixos de rotas que exigem autenticação.
 * O redirecionamento por role (master/admin/assessor) é feito nas próprias páginas.
 */
const PROTECTED_PREFIXES = [
  '/admin',
  '/master',
  '/assessor',
  '/selecionar-perfil',
  '/aguardando-aprovacao',
];

export async function middleware(request: NextRequest) {
  // Atualiza a sessão do Supabase (refresca tokens, propaga cookies)
  const { user, supabaseResponse } = await updateSession(request);

  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  // Se o usuário não está autenticado e tenta acessar rota protegida → redireciona para /login
  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    // Preserva a URL destino para redirecionar após o login
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  // Se o usuário está autenticado e tenta acessar /login → deixa passar
  // (a própria página de login redireciona para o dashboard correto)
  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Executa o middleware em todas as rotas exceto:
     * - _next/static (arquivos estáticos)
     * - _next/image (otimização de imagens)
     * - favicon.ico, ícones e imagens públicas
     */
    '/((?!_next/static|_next/image|favicon.ico|icons|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
