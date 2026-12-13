// Configuração do servidor mock (variáveis de ambiente e limites).
import { readBackendConfig } from './backend';

// `npm start` passa --production; NODE_ENV=production também vale.
export const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
export const HOST = process.env.HOST ?? '127.0.0.1';
export const PORT = Number(process.env.PORT ?? 3000);

// Os usuários demo têm senhas públicas (README/CLAUDE.md): nunca em produção sem opt-in explícito.
if (isProd && process.env.ENABLE_DEMO_AUTH !== 'true') {
  throw new Error(
    'Usuários demo não podem subir em produção. Defina ENABLE_DEMO_AUTH=true só para demonstrações controladas.'
  );
}

// Backend real (srv-lutheria): BACKEND_URL liga o proxy /backend/*; sem ela, só o mock.
export const BACKEND = readBackendConfig(process.env);

export const MINUTE_MS = 60 * 1000;
export const RATE_WINDOW_MS = 15 * MINUTE_MS;
export const MAX_FAILURES_PER_IDENTITY = 5;
export const MAX_FAILURES_PER_IP = 20;
export const MAX_RECOVERY_REQUESTS_PER_IP = 5;
export const REAUTH_TICKET_TTL_MS = 5 * MINUTE_MS;
export const SWEEP_INTERVAL_MS = MINUTE_MS;
export const MAX_IDENTIFIER_LENGTH = 254;
export const MAX_PHONE_LENGTH = 20;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_AUDIT_DETAILS = 200;
export const PBKDF2_ITERATIONS = 10000;
