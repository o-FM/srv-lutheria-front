import { describe, expect, it } from 'vitest';
import {
  INSTRUMENT_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PHOTO_TAG_LABEL,
  STATUS_FLOW,
  STATUS_LABEL,
  STATUS_SHORT_LABEL,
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
