import crypto from 'crypto';
import type { Request } from 'express';
import type { Role, UserRecord } from './users';

export type ReauthAction = 'SWITCH_PROFILE' | 'SENSITIVE_UPDATE';
export const REAUTH_ACTIONS: readonly ReauthAction[] = ['SWITCH_PROFILE', 'SENSITIVE_UPDATE'];

export interface Session {
  id: string;
  userId: string;
  role: Role;
  createdAt: number;
  expiresAt: number;
}

export interface ReauthTicket {
  ticket: string;
  /** Sessão que pediu a reautenticação: o ticket só vale nela. */
  sessionId: string;
  userId: string;
  actionType: ReauthAction;
  createdAt: number;
  expiresAt: number;
}

const sessions = new Map<string, Session>();
const reauthTickets = new Map<string, ReauthTicket>();

// Extract Bearer session token
export function getSessionFromReq(req: Request): Session | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7).trim();
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

export function createSession(user: UserRecord, durationMs: number): Session {
  const session: Session = {
    id: crypto.randomBytes(32).toString('hex'),
    userId: user.id,
    role: user.role,
    createdAt: Date.now(),
    expiresAt: Date.now() + durationMs,
  };
  sessions.set(session.id, session);
  return session;
}

/** Ticket de reautenticação válido para a ação e a sessão; consome (apaga) o ticket. */
export function consumeTicket(raw: unknown, action: ReauthAction, session: Session): ReauthTicket | null {
  if (typeof raw !== 'string') return null;
  const ticket = reauthTickets.get(raw);
  if (!ticket) return null;
  reauthTickets.delete(raw); // uso único, mesmo quando inválido para esta chamada
  const isValid =
    ticket.actionType === action && ticket.sessionId === session.id && Date.now() <= ticket.expiresAt;
  return isValid ? ticket : null;
}

export function deleteSession(sessionId: string): void {
  sessions.delete(sessionId);
}

/** Encerra as outras sessões do usuário (a atual continua). */
export function endOtherSessions(userId: string, keepSessionId: string): void {
  for (const [key, other] of sessions) {
    if (other.userId === userId && key !== keepSessionId) sessions.delete(key);
  }
}

export function saveReauthTicket(ticket: ReauthTicket): void {
  reauthTickets.set(ticket.ticket, ticket);
}

/** Remove sessões e tickets expirados (chamado pela varredura periódica). */
export function sweepSessions(now: number): void {
  for (const [key, session] of sessions) if (session.expiresAt < now) sessions.delete(key);
  for (const [key, ticket] of reauthTickets) if (ticket.expiresAt < now) reauthTickets.delete(key);
}
