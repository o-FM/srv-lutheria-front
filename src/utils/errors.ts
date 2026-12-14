/** Mensagem segura de um erro capturado (`catch (err: unknown)`), com texto padrão em pt-BR. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
