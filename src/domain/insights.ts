import type { Order, Payment, StockItem } from '../types';
import { addDays } from '../utils/dates';

/** Janela do filtro "semana" da agenda. */
const AGENDA_WEEK_DAYS = 7;

export type AgendaFilter = 'hoje' | 'semana' | 'todos';

const CLOSED_STATUSES: readonly Order['status'][] = ['entregue', 'cancelado'];

/**
 * OS com prazo na janela, sem entregues/canceladas, ordenadas por prazo.
 * "hoje" e "semana" incluem as atrasadas (prazo vencido também é para resolver).
 * Datas no formato AAAA-MM-DD, comparadas como texto.
 */
export function agendaOrders(orders: readonly Order[], filter: AgendaFilter, today: string): Order[] {
  const limit =
    filter === 'hoje'
      ? today
      : filter === 'semana'
        ? addDays(AGENDA_WEEK_DAYS, new Date(`${today}T12:00:00`))
        : null;
  return orders
    .filter((o) => !CLOSED_STATUSES.includes(o.status))
    .filter((o) => limit === null || o.estimatedDeliveryDate <= limit)
    .sort((a, b) => a.estimatedDeliveryDate.localeCompare(b.estimatedDeliveryDate));
}

export interface FinancialSummary {
  total: number;
  count: number;
  averageTicket: number;
  /** Forma de pagamento mais usada (pela contagem) e a participação em %. */
  topMethod: { method: Payment['method']; share: number } | null;
}

/** Pagamentos concluídos do mês `AAAA-MM`. */
export function financialSummary(payments: readonly Payment[], month: string): FinancialSummary {
  const inMonth = payments.filter((p) => p.status === 'concluido' && p.date.startsWith(month));
  const total = inMonth.reduce((sum, p) => sum + p.amount, 0);
  const count = inMonth.length;

  const byMethod = new Map<Payment['method'], number>();
  for (const p of inMonth) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + 1);
  let best: { method: Payment['method']; n: number } | null = null;
  for (const [method, n] of byMethod) {
    if (!best || n > best.n) best = { method, n };
  }
  const topMethod = best ? { method: best.method, share: Math.round((best.n / count) * 100) } : null;

  return { total, count, averageTicket: count ? total / count : 0, topMethod };
}

const PRIORITY_RANK: Record<Order['priority'], number> = { urgente: 0, alta: 1, normal: 2, baixa: 3 };

/** Urgente → alta → normal; empate pelo prazo mais próximo. Não altera a lista. */
export function byPriority(orders: readonly Order[]): Order[] {
  return [...orders].sort(
    (a, b) =>
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      a.estimatedDeliveryDate.localeCompare(b.estimatedDeliveryDate)
  );
}

/** Estoque no mínimo ou abaixo (mesma regra do contador da tab bar). */
export function isLowStock(item: Pick<StockItem, 'currentQuantity' | 'minQuantity'>): boolean {
  return item.currentQuantity <= item.minQuantity;
}
