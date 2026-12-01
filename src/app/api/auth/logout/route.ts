import { NextResponse, type NextRequest } from 'next/server';

import { clearedSessionCookieOptions } from '@/lib/auth/session';
import { getLogger } from '@/lib/logger';

function clearedResponse(response: NextResponse) {
  response.cookies.set({
    ...clearedSessionCookieOptions(),
    value: '',
  });
  return response;
}

export async function POST() {
  getLogger().info('user signed out');
  return clearedResponse(NextResponse.json({ ok: true }));
}

export async function GET(request: NextRequest) {
  return clearedResponse(NextResponse.redirect(new URL('/login', request.nextUrl)));
}
