import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

// Nest validates the session. A host-only cookie is invisible to Next on a separate API host.
export function proxy(request: NextRequest) {
    const apiHost = new URL(process.env.NEXT_PUBLIC_API_ORIGIN || 'http://localhost:4000').hostname;
    const host = request.headers.get('host')?.split(':')[0];
    if (host === apiHost && !request.cookies.get('rca.sid')?.value) {
        return NextResponse.redirect(new URL('/auth/login', request.url));
    }

    return NextResponse.next();
}
export const config = {
    matcher: ['/overview/:path*', '/complaints/:path*', '/groups/:path*', '/actions/:path*', '/follow-up/:path*', '/logs/:path*', '/organization/:path*', '/review/:path*'],
};
