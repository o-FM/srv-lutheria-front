/** Quantos itens uma lista mostra de cada vez (o resto aparece com "Ver mais"). */
export const LIST_PAGE_SIZE = 50;

/** Parte visível de uma lista e quantos itens ficaram de fora. */
export function limitList<T>(items: readonly T[], limit: number): { visible: readonly T[]; hiddenCount: number } {
  return { visible: items.slice(0, limit), hiddenCount: Math.max(0, items.length - limit) };
}
