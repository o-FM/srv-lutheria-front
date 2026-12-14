import type { Options } from 'canvas-confetti';

/**
 * Confete de comemoração (OS pronta, entregue, orçamento aprovado, pagamento).
 * A biblioteca é carregada só na primeira vez; respeita `prefers-reduced-motion`.
 */
export function celebrate(options: Options): void {
  import('canvas-confetti')
    .then(({ default: confetti }) => confetti({ disableForReducedMotion: true, ...options }))
    .catch(() => {
      // Animação é opcional: falha ao carregar não afeta a ação.
    });
}
