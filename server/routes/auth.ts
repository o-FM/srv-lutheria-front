import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { getRolePermissions, type RolePermissions } from '../../src/utils/permissions';
import { isValidEmail } from '../../src/utils/cpfValidator';
import {
  MAX_IDENTIFIER_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_RECOVERY_REQUESTS_PER_IP,
  MIN_PASSWORD_LENGTH,
  MINUTE_MS,
  REAUTH_TICKET_TTL_MS,
} from '../config';
import {
  findUserById,
  findUserByIdentifier,
  hashPassword,
  isEmailTaken,
  parseIdentifier,
  replaceUser,
  sanitizeUser,
  verifyPassword,
  type UserRecord,
} from '../users';
import {
  REAUTH_ACTIONS,
  consumeTicket,
  createSession,
  deleteSession,
  endOtherSessions,
  getSessionFromReq,
  saveReauthTicket,
  type ReauthAction,
  type ReauthTicket,
} from '../sessions';
import { clearAttempts, clientIp, lockStatus, lockedSeconds, rateKeys, recordAttempt, recordFailure } from '../rateLimit';
import { getAuditLogs, logAudit } from '../audit';
import { asyncHandler } from '../http';

type PermissionFlag = {
  [K in keyof RolePermissions]: RolePermissions[K] extends boolean ? K : never;
}[keyof RolePermissions];

// Ação de domínio → permissão exigida (mesmos nomes de ROLE_PERMISSIONS).
const ACTION_POLICY: Record<string, PermissionFlag> = {
  VIEW_FINANCIALS: 'canViewFinancialTotals',
  MANAGE_STOCK: 'canManageInventory',
  WORKBENCH_EXECUTION: 'canExecuteBenchLabor',
  VIEW_AUDIT_LOGS: 'canViewAuditLogs',
  RESET_DEMO_DATA: 'canResetDemoData',
  MODIFY_PRICING: 'canModifyPricingAndParts',
  APPROVE_QUOTE: 'canApproveClientQuote',
  OPEN_ORDER: 'canOpenOrder',
  REGISTER_CLIENT: 'canRegisterClient',
  REGISTER_ENTRY_PHOTO: 'canRegisterEntryPhoto',
  REGISTER_DELIVERY: 'canRegisterDelivery',
};

/** Rotas do mock de autenticação, montadas em /api/auth. */
export const authRouter = Router();

// 1. POST /api/auth/login
authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { identifier, password, rememberMe } = req.body ?? {};
    const id = parseIdentifier(identifier);
    if (!id || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'E-mail ou CPF e senha são obrigatórios.' });
    }

    const user = findUserByIdentifier(id);
    const keys = rateKeys('login', req, id, user);
    const remainingSeconds = lockStatus(keys);
    if (remainingSeconds > 0) {
      res.setHeader('Retry-After', remainingSeconds);
      return res.status(429).json({
        error: `Conta bloqueada temporariamente por muitas tentativas inválidas. Tente novamente em ${Math.ceil(
          remainingSeconds / 60
        )} minutos.`,
        locked: true,
        remainingSeconds,
      });
    }

    if (!(await verifyPassword(user, password)) || !user) {
      recordFailure(keys);
      const isNowLocked = lockStatus(keys) > 0;
      logAudit(
        'LOGIN',
        isNowLocked ? 'BLOCKED' : 'FAILED',
        id.input,
        req,
        user,
        user ? 'Senha inválida' : 'Usuário não localizado'
      );
      return res.status(401).json({ error: 'E-mail/CPF ou senha incorretos.' });
    }

    clearAttempts(keys.identity);
    const session = createSession(user, rememberMe === true ? 24 * 60 * MINUTE_MS : 2 * 60 * MINUTE_MS);
    logAudit('LOGIN', 'SUCCESS', id.input, req, user);

    return res.json({
      token: session.id,
      user: sanitizeUser(user),
      expiresAt: session.expiresAt,
    });
  })
);

// 2. POST /api/auth/reauthenticate
// Reautenticação com e-mail/CPF + senha antes de trocar de perfil ou alterar dados sensíveis
authRouter.post(
  '/reauthenticate',
  asyncHandler(async (req, res) => {
    const session = getSessionFromReq(req);
    if (!session) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    }

    const { identifier, password, actionType, targetRole } = req.body ?? {};
    const id = parseIdentifier(identifier);
    if (!id || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Credenciais e tipo de ação são obrigatórios.' });
    }
    if (!REAUTH_ACTIONS.includes(actionType)) {
      return res.status(400).json({ error: 'Tipo de ação inválido.' });
    }
    const action = actionType as ReauthAction;

    // Troca de perfil: as credenciais são do usuário DESTINO (e do papel pedido).
    // Dados sensíveis: as credenciais precisam ser do usuário da sessão.
    const candidate = findUserByIdentifier(id);
    const expectedUser =
      action === 'SWITCH_PROFILE'
        ? candidate && (!targetRole || candidate.role === targetRole)
          ? candidate
          : undefined
        : candidate?.id === session.userId
        ? candidate
        : undefined;

    const keys = rateKeys('reauth', req, id, expectedUser);
    const remainingSeconds = lockStatus(keys);
    if (remainingSeconds > 0) {
      return res.status(429).json({
        error: `Muitas tentativas. Aguarde ${Math.ceil(remainingSeconds / 60)} minutos.`,
        locked: true,
      });
    }

    if (!(await verifyPassword(expectedUser, password)) || !expectedUser) {
      recordFailure(keys);
      logAudit(
        'REAUTH',
        'FAILED',
        id.input,
        req,
        expectedUser,
        `Ação: ${action} - ${expectedUser ? 'Senha incorreta' : 'Usuário incompatível'}`
      );
      return res.status(401).json({ error: 'E-mail/CPF ou senha incorretos.' });
    }

    clearAttempts(keys.identity);

    const ticket: ReauthTicket = {
      ticket: 'reauth_' + crypto.randomBytes(24).toString('hex'),
      sessionId: session.id,
      userId: expectedUser.id,
      actionType: action,
      createdAt: Date.now(),
      expiresAt: Date.now() + REAUTH_TICKET_TTL_MS,
    };
    saveReauthTicket(ticket);

    logAudit('REAUTH', 'SUCCESS', id.input, req, expectedUser, `Janela de 5 min aberta para: ${action}`);

    return res.json({
      success: true,
      ticket: ticket.ticket,
      targetUser: sanitizeUser(expectedUser),
      expiresInSeconds: REAUTH_TICKET_TTL_MS / 1000,
    });
  })
);

// 3. POST /api/auth/switch-profile
// Troca de perfil no servidor: exige sessão e ticket emitido para esta mesma sessão
authRouter.post('/switch-profile', (req: Request, res: Response) => {
  const currentSession = getSessionFromReq(req);
  if (!currentSession) {
    return res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
  }

  const reauth = consumeTicket(req.body?.ticket, 'SWITCH_PROFILE', currentSession);
  if (!reauth) {
    return res.status(403).json({ error: 'Reautenticação inválida ou expirada. Confirme sua senha novamente.' });
  }

  const targetUser = findUserById(reauth.userId);
  if (!targetUser) {
    return res.status(404).json({ error: 'Usuário alvo não encontrado.' });
  }

  deleteSession(currentSession.id);
  const newSession = createSession(targetUser, 2 * 60 * MINUTE_MS);

  logAudit('PROFILE_SWITCH', 'SUCCESS', targetUser.email, req, targetUser, `Perfil alterado para ${targetUser.role}`);

  return res.json({
    token: newSession.id,
    user: sanitizeUser(targetUser),
  });
});

// 4. POST /api/auth/sensitive-update
// Altera e-mail, telefone ou senha; exige ticket de reautenticação desta sessão
authRouter.post(
  '/sensitive-update',
  asyncHandler(async (req, res) => {
    const session = getSessionFromReq(req);
    if (!session) {
      return res.status(401).json({ error: 'Sessão inválida.' });
    }

    const { ticket, email, phone, newPassword } = req.body ?? {};

    // Valida todos os campos antes de consumir o ticket ou alterar qualquer coisa.
    if (email !== undefined && (typeof email !== 'string' || email.length > MAX_IDENTIFIER_LENGTH || !isValidEmail(email))) {
      return res.status(400).json({ error: 'E-mail inválido.' });
    }
    if (phone !== undefined && (typeof phone !== 'string' || phone.trim().length > MAX_PHONE_LENGTH)) {
      return res.status(400).json({ error: 'Telefone inválido.' });
    }
    if (
      newPassword !== undefined &&
      (typeof newPassword !== 'string' ||
        newPassword.length < MIN_PASSWORD_LENGTH ||
        newPassword.length > MAX_PASSWORD_LENGTH)
    ) {
      return res.status(400).json({
        error: `A nova senha precisa ter entre ${MIN_PASSWORD_LENGTH} e ${MAX_PASSWORD_LENGTH} caracteres.`,
      });
    }

    const user = findUserById(session.userId);
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : undefined;
    // O portal liga o cliente ao cadastro pelo e-mail: trocar o e-mail daria acesso às OS de outro cliente.
    if (normalizedEmail && user?.role === 'cliente' && normalizedEmail !== user.email.toLowerCase()) {
      return res.status(403).json({ error: 'Clientes não podem alterar o e-mail. Fale com a oficina.' });
    }
    if (normalizedEmail && isEmailTaken(normalizedEmail, session.userId)) {
      return res.status(409).json({ error: 'Este e-mail já está em uso por outra conta.' });
    }

    const reauth = consumeTicket(ticket, 'SENSITIVE_UPDATE', session);
    if (!reauth) {
      return res.status(403).json({ error: 'Reautenticação inválida ou expirada. Confirme sua senha novamente.' });
    }
    if (!user || user.id !== reauth.userId) {
      return res.status(403).json({ error: 'Reautenticação não corresponde ao usuário da sessão.' });
    }

    // Calcula tudo numa cópia e só então grava (nada fica pela metade se algo falhar).
    let updated: UserRecord = { ...user };
    if (normalizedEmail) updated = { ...updated, email: normalizedEmail };
    if (typeof phone === 'string') updated = { ...updated, phone: phone.trim() };
    if (typeof newPassword === 'string') {
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = await hashPassword(newPassword, salt);
      updated = { ...updated, salt, passwordHash };
    }
    replaceUser(updated);

    // Senha nova encerra as outras sessões do usuário (a atual continua).
    if (typeof newPassword === 'string') {
      endOtherSessions(updated.id, session.id);
    }

    logAudit('SENSITIVE_UPDATE', 'SUCCESS', updated.email, req, updated, 'Dados sensíveis atualizados com reautenticação válida');

    return res.json({
      success: true,
      user: sanitizeUser(updated),
    });
  })
);

// 5. GET /api/auth/me
authRouter.get('/me', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (!session) {
    return res.status(401).json({ error: 'Não autenticado' });
  }
  const user = findUserById(session.userId);
  if (!user) {
    return res.status(401).json({ error: 'Usuário não encontrado' });
  }
  return res.json({ user: sanitizeUser(user) });
});

// 6. POST /api/auth/logout
authRouter.post('/logout', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (session) {
    const user = findUserById(session.userId);
    logAudit('LOGOUT', 'SUCCESS', user?.email || 'unknown', req, user);
    deleteSession(session.id);
  }
  return res.json({ success: true });
});

// 7. POST /api/auth/forgot-password
authRouter.post('/forgot-password', (req: Request, res: Response) => {
  const id = parseIdentifier(req.body?.identifier);
  if (!id) {
    return res.status(400).json({ error: 'Informe seu e-mail ou CPF.' });
  }

  const ipKey = `forgot:ip:${clientIp(req)}`;
  const remainingSeconds = lockedSeconds(ipKey);
  if (remainingSeconds > 0) {
    res.setHeader('Retry-After', remainingSeconds);
    return res.status(429).json({
      error: `Muitas solicitações. Tente novamente em ${Math.ceil(remainingSeconds / 60)} minutos.`,
    });
  }
  recordAttempt(ipKey, MAX_RECOVERY_REQUESTS_PER_IP);

  logAudit('PASSWORD_RECOVERY_REQUEST', 'SUCCESS', id.input, req);

  // Mesma resposta exista ou não a conta (evita enumeração de usuários)
  return res.json({
    message: 'Se a conta existir, um link de recuperação válido por 15 minutos foi gerado para o e-mail cadastrado.',
  });
});

// 8. GET /api/auth/audit-logs (Security review - Admin/Luthier only)
authRouter.get('/audit-logs', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (!session || session.role !== 'luthier') {
    return res.status(403).json({ error: 'Acesso restrito ao Administrador Luthier.' });
  }
  return res.json({ logs: getAuditLogs() });
});

// 9. GET /api/auth/permissions (Server-enforced role permissions)
authRouter.get('/permissions', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (!session) {
    return res.status(401).json({ error: 'Não autenticado' });
  }

  // Mesma tabela usada pela interface (src/utils/permissions.ts): uma única fonte.
  const permissions = { ...getRolePermissions(session.role), isAdmin: session.role === 'luthier' };
  return res.json({ permissions });
});

// 10. POST /api/auth/validate-action (Backend action-level RBAC barrier)
authRouter.post('/validate-action', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (!session) {
    return res.status(401).json({ error: 'Não autenticado' });
  }

  const action: unknown = req.body?.action;
  const flag = typeof action === 'string' ? ACTION_POLICY[action] : undefined;

  // Nega por padrão: ação desconhecida ou papel sem a permissão correspondente.
  if (!flag || !getRolePermissions(session.role)[flag]) {
    const label = typeof action === 'string' ? action.slice(0, 64) : 'inválida';
    logAudit('RBAC_REJECT', 'BLOCKED', session.userId, req, undefined, `Ação bloqueada: ${label}`);
    return res.status(403).json({
      error: flag
        ? `Ação '${label}' não é permitida para o seu perfil.`
        : `Ação '${label}' desconhecida.`,
      allowed: false,
    });
  }

  return res.json({ allowed: true });
});
