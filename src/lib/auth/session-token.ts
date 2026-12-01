import 'server-only';

import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';

import { getServerEnv } from '@/config/env.server';
import type { Role, Session } from '@/lib/auth/constants';

const roleSchema = z.enum(['developer', 'viewer']);

const payloadSchema = z.object({
  sub: z.string().min(1),
  email: z.email(),
  name: z.string().min(1),
  role: roleSchema,
});

function secretKey(): Uint8Array {
  return new TextEncoder().encode(getServerEnv().SESSION_SECRET);
}

export async function signSessionToken(session: Session): Promise<string> {
  return new SignJWT({
    email: session.email,
    name: session.name,
    role: session.role satisfies Role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(session.id)
    .setIssuer('devpulse')
    .setAudience('devpulse-session')
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secretKey());
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ['HS256'],
      issuer: 'devpulse',
      audience: 'devpulse-session',
    });

    const parsed = payloadSchema.safeParse({
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    });

    if (!parsed.success) {
      return null;
    }

    return {
      id: parsed.data.sub,
      email: parsed.data.email,
      name: parsed.data.name,
      role: parsed.data.role,
    };
  } catch {
    return null;
  }
}
