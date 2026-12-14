/**
 * Dados da oficina usados em mensagens e no portal. Valores de demonstração:
 * na integração com o backend passam a vir da configuração do tenant.
 */

/** WhatsApp da oficina (só dígitos, com DDD). */
export const WORKSHOP_WHATSAPP = '11987654321';

/** Endereço público do portal de acompanhamento. */
export const PORTAL_BASE_URL = 'https://luthieria.app/os/';

/** Link do portal para o token de acompanhamento da OS. */
export function portalUrl(trackingToken: string): string {
  return `${PORTAL_BASE_URL}${trackingToken}`;
}
