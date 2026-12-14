import type { Request } from 'express';
import { MAX_FAILURES_PER_IDENTITY, MAX_FAILURES_PER_IP, RATE_WINDOW_MS } from './config';
import type { UserRecord } from './users';

interface AttemptInfo {
  count: number;
  lastAttempt: number;
  lockedUntil?: number;
}
const attempts = new Map<string, AttemptInfo>();

export function clientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'desconhecido';
}

/** Segundos restantes de bloqueio da chave (0 = liberada). */
export function lockedSeconds(key: string): number {
  const info = attempts.get(key);
  if (!info) return 0;
  const now = Date.now();
  if (info.lockedUntil && info.lockedUntil > now) {
    return Math.ceil((info.lockedUntil - now) / 1000);
  }
  if (now - info.lastAttempt > RATE_WINDOW_MS) attempts.delete(key);
  return 0;
}

export function recordAttempt(key: string, max: number): void {
  const now = Date.now();
  const previous = attempts.get(key);
  const count = previous && now - previous.lastAttempt <= RATE_WINDOW_MS ? previous.count + 1 : 1;
  attempts.set(key, {
    count,
    lastAttempt: now,
    lockedUntil: count >= max ? now + RATE_WINDOW_MS : undefined,
  });
}

/**
 * Chaves de limite de tentativas: a identidade é canônica (`user:<id>` quando o usuário
 * existe, então e-mail e CPF contam juntos) e o IP tem um teto próprio.
 */
export function rateKeys(scope: string, req: Request, id: { input: string }, user?: UserRecord) {
  return {
    identity: `${scope}:${user ? `user:${user.id}` : `id:${id.input}`}`,
    ip: `${scope}:ip:${clientIp(req)}`,
  };
}

export function lockStatus(keys: { identity: string; ip: string }): number {
  return Math.max(lockedSeconds(keys.identity), lockedSeconds(keys.ip));
}

export function recordFailure(keys: { identity: string; ip: string }): void {
  recordAttempt(keys.identity, MAX_FAILURES_PER_IDENTITY);
  recordAttempt(keys.ip, MAX_FAILURES_PER_IP);
}

/** Login/reauth bem-sucedido zera o contador da identidade. */
export function clearAttempts(key: string): void {
  attempts.delete(key);
}

/** Remove contadores vencidos e sem bloqueio ativo. */
export function sweepAttempts(now: number): void {
  for (const [key, info] of attempts) {
    const isLocked = info.lockedUntil !== undefined && info.lockedUntil > now;
    if (!isLocked && now - info.lastAttempt > RATE_WINDOW_MS) attempts.delete(key);
  }
}
