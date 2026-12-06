import { NextRequest, NextResponse } from 'next/server';

// Expose the current pathname to the root layout (via a request header) so it
// can declare the correct document language: the storefront is Bengali
// (lang="bn") while the admin UI is English (lang="en").
function passThrough(request: NextRequest, pathname: string) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (!pathname.startsWith('/admin')) return passThrough(request, pathname);
  if (pathname === '/admin/login') return passThrough(request, pathname);
  try {
    const result = await fetch(`${process.env.LARAVEL_API_URL || 'http://127.0.0.1:8000'}/api/admin/me`, { headers: { Cookie: request.headers.get('cookie') || '', Accept: 'application/json' }, cache: 'no-store' });
    if (result.ok) return passThrough(request, pathname);
  } catch { /* Fail closed when authentication is unavailable. */ }
  return NextResponse.redirect(new URL('/admin/login', request.url));
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|images).*)'] };
