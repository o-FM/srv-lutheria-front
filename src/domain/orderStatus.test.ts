import { describe, expect, it } from 'vitest';
import {
  INSTRUMENT_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PHOTO_TAG_LABEL,
  STATUS_FLOW,
  STATUS_LABEL,
  STATUS_SHORT_LABEL,
  countByStatus,
  isActiveOrder,
} from './orderStatus';

const ALL_STATUSES = [...STATUS_FLOW, 'cancelado'] as const;

describe('STATUS_FLOW', () => {
  it('segue a ordem do fluxo da OS, sem cancelado', () => {
    expect(STATUS_FLOW).toEqual([
      'recebido',
      'diagnostico',
      'orcamento',
      'aguardando_aprovacao',
      'em_execucao',
      'pronto',
      'entregue',
    ]);
  });
});

describe('rótulos', () => {
  it('todo status tem rótulo longo e curto', () => {
    for (const status of ALL_STATUSES) {
      expect(STATUS_LABEL[status]).toBeTruthy();
      expect(STATUS_SHORT_LABEL[status]).toBeTruthy();
    }
  });

  it('usa acentos e nunca o valor cru com sublinhado', () => {
    expect(STATUS_LABEL.diagnostico).toBe('Diagnóstico');
    expect(STATUS_LABEL.orcamento).toBe('Orçamento');
    expect(STATUS_LABEL.aguardando_aprovacao).toBe('Aguardando aprovação');
    expect(STATUS_LABEL.em_execucao).toBe('Em execução');
    const all = [
      ...Object.values(STATUS_LABEL),
      ...Object.values(STATUS_SHORT_LABEL),
      ...Object.values(INSTRUMENT_TYPE_LABEL),
      ...Object.values(PHOTO_TAG_LABEL),
      ...Object.values(PAYMENT_METHOD_LABEL),
    ];
    for (const label of all) expect(label).not.toContain('_');
  });

  it('cobre tipos de instrumento, tags de foto e formas de pagamento', () => {
    expect(INSTRUMENT_TYPE_LABEL.violao_aco).toBe('Violão aço');
    expect(PHOTO_TAG_LABEL.detalhe_defeito).toBe('Defeito');
    expect(PAYMENT_METHOD_LABEL.cartao_credito).toBe('Cartão de crédito');
  });
});

describe('countByStatus', () => {
  it('conta cada status e zera os que não aparecem', () => {
    const counts = countByStatus([
      { status: 'pronto' },
      { status: 'pronto' },
      { status: 'em_execucao' },
    ]);
    expect(counts.pronto).toBe(2);
    expect(counts.em_execucao).toBe(1);
    expect(counts.recebido).toBe(0);
    expect(counts.cancelado).toBe(0);
  });

  it('lista vazia devolve tudo zerado', () => {
    expect(Object.values(countByStatus([])).every((n) => n === 0)).toBe(true);
  });
});

describe('isActiveOrder', () => {
  it('entregue e cancelado não estão ativos; o resto está', () => {
    expect(isActiveOrder({ status: 'entregue' })).toBe(false);
    expect(isActiveOrder({ status: 'cancelado' })).toBe(false);
    expect(isActiveOrder({ status: 'recebido' })).toBe(true);
    expect(isActiveOrder({ status: 'pronto' })).toBe(true);
  });
});
