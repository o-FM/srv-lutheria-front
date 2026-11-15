import crypto from 'crypto';
import { promisify } from 'util';
import { MAX_IDENTIFIER_LENGTH, PBKDF2_ITERATIONS } from './config';

export type Role = 'luthier' | 'atendente' | 'cliente';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  cpfDigits: string; // 11 digits
  phone: string;
  role: Role;
  salt: string;
  passwordHash: string;
}

export const pbkdf2 = promisify(crypto.pbkdf2);

export async function hashPassword(password: string, salt: string): Promise<string> {
  const derived = await pbkdf2(password, salt, PBKDF2_ITERATIONS, 64, 'sha512');
  return derived.toString('hex');
}

// Só para as seeds, na subida do servidor.
export function hashPasswordSync(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, 'sha512').toString('hex');
}

export function seedUser(data: Omit<UserRecord, 'salt' | 'passwordHash'>, password: string): UserRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  return { ...data, salt, passwordHash: hashPasswordSync(password, salt) };
}

// Usado quando o usuário não existe: o tempo de resposta fica igual ao de senha errada.
export const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
export const DUMMY_HASH = hashPasswordSync(crypto.randomBytes(16).toString('hex'), DUMMY_SALT);

/** Confere a senha em tempo constante; sem usuário, compara com um hash fictício. */
export async function verifyPassword(user: UserRecord | undefined, password: string): Promise<boolean> {
  const salt = user?.salt ?? DUMMY_SALT;
  const expected = Buffer.from(user?.passwordHash ?? DUMMY_HASH, 'hex');
  const computed = Buffer.from(await hashPassword(password, salt), 'hex');
  const matches = computed.length === expected.length && crypto.timingSafeEqual(computed, expected);
  return matches && user !== undefined;
}

// Usuários demo (senhas documentadas no CLAUDE.md). Substituídos por cópias imutáveis ao editar.
export const users: UserRecord[] = [
  seedUser(
    {
      id: 'usr-armando',
      name: 'Armando Luthier',
      email: 'armando.luthier@oficina.com',
      cpfDigits: '12345678909',
      phone: '(11) 98765-4321',
      role: 'luthier',
    },
    'Luthier@2026'
  ),
  seedUser(
    {
      id: 'usr-mariana',
      name: 'Mariana Balcão',
      email: 'mariana.balcao@oficina.com',
      cpfDigits: '23456789092',
      phone: '(11) 99123-8877',
      role: 'atendente',
    },
    'Balcao@2026'
  ),
  seedUser(
    {
      id: 'usr-lucas',
      name: 'Lucas Silveira',
      email: 'lucas.silveira@guitar.com',
      cpfDigits: '32165498791',
      phone: '(11) 98765-4321',
      role: 'cliente',
    },
    'Cliente@2026'
  ),
];

/** Normaliza o identificador (e-mail ou CPF). `null` quando ausente, não-string ou longo demais. */
export function parseIdentifier(raw: unknown): { input: string; digits: string; isEmail: boolean } | null {
  if (typeof raw !== 'string') return null;
  const input = raw.trim().toLowerCase();
  if (!input || input.length > MAX_IDENTIFIER_LENGTH) return null;
  return { input, digits: input.replace(/\D/g, ''), isEmail: input.includes('@') };
}

export function findUserByIdentifier(id: { input: string; digits: string; isEmail: boolean }): UserRecord | undefined {
  return users.find((u) => (id.isEmail ? u.email.toLowerCase() === id.input : u.cpfDigits === id.digits));
}

export function replaceUser(updated: UserRecord): void {
  const index = users.findIndex((u) => u.id === updated.id);
  if (index >= 0) users[index] = updated;
}

export function maskIdentifier(id: string): string {
  if (id.includes('@')) {
    const [name, domain] = id.split('@');
    return `${name.slice(0, 2)}***@${domain}`;
  }
  const digits = id.replace(/\D/g, '');
  if (digits.length === 11) {
    return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }
  return '***';
}

export function findUserById(userId: string): UserRecord | undefined {
  return users.find((u) => u.id === userId);
}

/** E-mail já usado por outra conta (ignora a própria). */
export function isEmailTaken(normalizedEmail: string, exceptUserId: string): boolean {
  return users.some((u) => u.id !== exceptUserId && u.email.toLowerCase() === normalizedEmail);
}

// Sanitize user profile output (no passwords or salts, mask CPF)
export function sanitizeUser(u: UserRecord) {
  const cpf = u.cpfDigits;
  const maskedCpf = `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    maskedCpf,
    phone: u.phone,
    role: u.role,
    isAdmin: u.role === 'luthier',
  };
}
