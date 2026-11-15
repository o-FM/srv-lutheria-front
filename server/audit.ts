import crypto from 'crypto';
import type { Request } from 'express';
import { MAX_AUDIT_DETAILS } from './config';
import { maskIdentifier, type UserRecord } from './users';
import { clientIp } from './rateLimit';

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  userId?: string;
  userRole?: string;
  maskedIdentifier: string;
  result: 'SUCCESS' | 'FAILED' | 'BLOCKED';
  ip: string;
  details?: string;
}

const auditLogs: AuditLog[] = [];

export function logAudit(
  action: string,
  result: 'SUCCESS' | 'FAILED' | 'BLOCKED',
  identifier: string,
  req: Request,
  user?: UserRecord,
  details?: string
) {
  const log: AuditLog = {
    id: `aud-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    action,
    userId: user?.id,
    userRole: user?.role,
    maskedIdentifier: maskIdentifier(identifier),
    result,
    ip: clientIp(req),
    details: details?.slice(0, MAX_AUDIT_DETAILS),
  };
  auditLogs.unshift(log);
  if (auditLogs.length > 200) auditLogs.pop();
}

/** Últimos registros, do mais recente para o mais antigo. */
export function getAuditLogs(): readonly AuditLog[] {
  return auditLogs;
}
