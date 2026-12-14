import { describe, expect, it } from 'vitest';
import type { Order, OrderStatus, Payment, StockItem } from '../types';
import { agendaOrders, byPriority, financialSummary, isLowStock } from './insights';

function order(id: string, deadline: string, status: OrderStatus = 'em_execucao', priority: Order['priority'] = 'normal'): Order {
  return {
    id,
    orderNumber: Number(id.replace(/\D/g, '')) || 1,
    clientId: 'c',
    instrumentId: 'i',
    status,
    priority,
    reportedIssue: '',
    diagnosisNotes: '',
    entryDate: '2026-11-01',
    estimatedDeliveryDate: deadline,
    services: [],
    photos: [],
    timeline: [],
    totalAmount: 0,
    paidAmount: 0,
    clientTrackingToken: 't',
  };
}

function payment(amount: number, method: Payment['method'], date: string): Payment {
  return {
    id: `p-${amount}-${date}`,
    orderId: 'o',
    clientId: 'c',
    orderNumber: 1,
    clientName: '',
    instrumentDescription: '',
    amount,
    method,
    date,
    receiptNumber: 'R',
    status: 'concluido',
  };
}

const TODAY = '2026-11-15';

describe('agendaOrders', () => {
  const orders = [
    order('o1', '2026-11-20'),
    order('o2', '2026-11-15'),
    order('o3', '2026-11-10'), // atrasada
    order('o4', '2026-12-30'),
    order('o5', '2026-11-15', 'entregue'),
    order('o6', '2026-11-16', 'cancelado'),
  ];

  it('"hoje" traz o que vence hoje e o que já venceu', () => {
    expect(agendaOrders(orders, 'hoje', TODAY).map((o) => o.id)).toEqual(['o3', 'o2']);
  });

  it('"semana" vai até 7 dias à frente, ordenado por prazo', () => {
    expect(agendaOrders(orders, 'semana', TODAY).map((o) => o.id)).toEqual(['o3', 'o2', 'o1']);
  });

  it('"todos" ignora o prazo, mas nunca mostra entregue ou cancelada', () => {
    expect(agendaOrders(orders, 'todos', TODAY).map((o) => o.id)).toEqual(['o3', 'o2', 'o1', 'o4']);
  });
});

describe('financialSummary', () => {
  const payments = [
    payment(100, 'pix', '2026-11-02 10:00'),
    payment(300, 'pix', '2026-11-10 12:00'),
    payment(200, 'dinheiro', '2026-11-12 09:00'),
    payment(999, 'pix', '2026-10-30 18:00'), // outro mês
  ];

  it('soma só o mês pedido e calcula o ticket médio pela quantidade de pagamentos', () => {
    const s = financialSummary(payments, '2026-11');
    expect(s.total).toBe(600);
    expect(s.count).toBe(3);
    expect(s.averageTicket).toBe(200);
  });

  it('forma mais usada pela contagem, com a participação em %', () => {
    expect(financialSummary(payments, '2026-11').topMethod).toEqual({ method: 'pix', share: 67 });
  });

  it('sem pagamentos no mês, zera sem dividir por zero', () => {
    expect(financialSummary(payments, '2026-09')).toEqual({ total: 0, count: 0, averageTicket: 0, topMethod: null });
  });
});

describe('byPriority', () => {
  it('urgente antes de alta antes de normal; empate pelo prazo', () => {
    const list = [
      order('o1', '2026-11-20', 'em_execucao', 'normal'),
      order('o2', '2026-11-25', 'em_execucao', 'urgente'),
      order('o3', '2026-11-18', 'em_execucao', 'alta'),
      order('o4', '2026-11-19', 'em_execucao', 'urgente'),
    ];
    expect(byPriority(list).map((o) => o.id)).toEqual(['o4', 'o2', 'o3', 'o1']);
  });

  it('não altera a lista recebida', () => {
    const list = [order('o1', '2026-11-20', 'em_execucao', 'normal'), order('o2', '2026-11-19', 'em_execucao', 'alta')];
    byPriority(list);
    expect(list.map((o) => o.id)).toEqual(['o1', 'o2']);
  });
});

describe('isLowStock', () => {
  it('é baixo no mínimo ou abaixo dele', () => {
    const item = { currentQuantity: 2, minQuantity: 2 } as StockItem;
    expect(isLowStock(item)).toBe(true);
    expect(isLowStock({ ...item, currentQuantity: 3 })).toBe(false);
  });
});
