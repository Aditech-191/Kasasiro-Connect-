import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

const RUNTIME_SECRET =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

export interface AuthContext {
  uid: string;
  email: string;
  name: string;
  isDemo: boolean;
  demoKey?: string;
}

export interface AuthRequest extends Request {
  auth?: AuthContext;
  profile?: typeof profiles.$inferSelect;
}

interface DemoTokenPayload {
  uid: string;
  demoKey: string;
  email: string;
  name: string;
  exp: number;
}

export function signDemoToken(payload: Omit<DemoTokenPayload, 'exp'>): string {
  const fullPayload: DemoTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const body = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_SECRET)
    .update(body)
    .digest('base64url');
  return `demo.${body}.${sig}`;
}

export function verifyDemoToken(token: string): DemoTokenPayload | null {
  if (!token.startsWith('demo.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_SECRET)
    .update(body)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as DemoTokenPayload;
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function resolveAuthHeader(authHeader: string | undefined): Promise<AuthContext | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const demoPayload = verifyDemoToken(token);
  if (demoPayload) {
    return {
      uid: demoPayload.uid,
      email: demoPayload.email,
      name: demoPayload.name,
      isDemo: true,
      demoKey: demoPayload.demoKey,
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: decoded.email ?? '',
      name: decoded.name ?? decoded.email?.split('@')[0] ?? 'Kampala Member',
      isDemo: false,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const ctx = await resolveAuthHeader(req.headers.authorization);
    if (ctx) {
      req.auth = ctx;
      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.uid, ctx.uid))
        .limit(1);
      if (existing[0]) {
        req.profile = existing[0];
      }
    }
  } catch (err) {
    console.error('Optional auth error:', err);
  }
  next();
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const ctx = await resolveAuthHeader(req.headers.authorization);
  if (!ctx) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.auth = ctx;

  try {
    const upserted = await db
      .insert(profiles)
      .values({
        uid: ctx.uid,
        fullName: ctx.name,
        email: ctx.email,
        role: 'household',
        area: 'Wandegeya',
        language: 'en',
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: { email: ctx.email },
      })
      .returning();

    req.profile = upserted[0];
    next();
  } catch (err) {
    console.error('Auth profile sync failed:', err);
    res.status(500).json({ error: 'Unable to load user profile.' });
  }
}
