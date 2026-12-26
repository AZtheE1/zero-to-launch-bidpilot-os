import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../src/shared/types.ts';

const COOKIE_NAME = 'bidpilot_session';
const VALID_ROLES = new Set<Role>(['member', 'reviewer', 'admin']);

export interface SessionInfo {
  sid: string;
  role: Role;
}

// Ephemeral in-memory signing secret (no hardcoded literals, rotated on boot)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signValue(payload: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyValue(token: string): SessionInfo | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionInfo;
    if (typeof decoded.sid === 'string' && VALID_ROLES.has(decoded.role)) {
      return decoded;
    }
  } catch {
    return null;
  }
  return null;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function setSessionCookie(req: Request, res: Response, session: SessionInfo): void {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const signed = signValue(payload);
  res.cookie(COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(req.secure),
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function attachDemoSession(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[COOKIE_NAME] ? verifyValue(cookies[COOKIE_NAME]) : null;
  if (existing) {
    (req as Request & { session: SessionInfo }).session = existing;
    next();
    return;
  }
  // Auto-issue HttpOnly SameSite=Lax demo-session cookie (default role: reviewer)
  const fresh: SessionInfo = { sid: crypto.randomUUID(), role: 'reviewer' };
  setSessionCookie(req, res, fresh);
  (req as Request & { session: SessionInfo }).session = fresh;
  next();
}

export function getSession(req: Request): SessionInfo {
  return (req as Request & { session?: SessionInfo }).session ?? { sid: 'anonymous', role: 'reviewer' };
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = getSession(req);
    if (!allowed.includes(session.role)) {
      res.status(403).json({
        error: `Forbidden: role "${session.role}" cannot perform this action. Required: ${allowed.join(' or ')}.`,
        code: 'FORBIDDEN',
        role: session.role,
      });
      return;
    }
    next();
  };
}

export function isValidRole(value: unknown): value is Role {
  return typeof value === 'string' && VALID_ROLES.has(value as Role);
}
