import type { InstrumentType, OrderStatus, Payment, PhotoTag } from '../types';

/** Fluxo normal de uma OS, na ordem. `cancelado` fica fora do fluxo. */
export const STATUS_FLOW: readonly OrderStatus[] = [
  'recebido',
  'diagnostico',
  'orcamento',
  'aguardando_aprovacao',
  'em_execucao',
  'pronto',
  'entregue',
];

/** Rótulo para listas, badges e mensagens. */
export const STATUS_LABEL: Record<OrderStatus, string> = {
  recebido: 'Recebido',
  diagnostico: 'Diagnóstico',
  orcamento: 'Orçamento',
  aguardando_aprovacao: 'Aguardando aprovação',
  em_execucao: 'Em execução',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

/** Rótulo curto para stepper, chips e colunas do Kanban. */
export const STATUS_SHORT_LABEL: Record<OrderStatus, string> = {
  ...STATUS_LABEL,
  aguardando_aprovacao: 'Aprovação',
};

export const INSTRUMENT_TYPE_LABEL: Record<InstrumentType, string> = {
  violao_aco: 'Violão aço',
  violao_nylon: 'Violão nylon',
  guitarra: 'Guitarra',
  baixo: 'Baixo',
  cavaquinho: 'Cavaquinho',
  viola: 'Viola',
  violino: 'Violino',
  outro: 'Outro',
};

export const PHOTO_TAG_LABEL: Record<PhotoTag, string> = {
  entrada: 'Entrada',
  diagnostico: 'Diagnóstico',
  bancada: 'Em andamento',
  finalizado: 'Antes & depois',
  detalhe_defeito: 'Defeito',
};

export const PAYMENT_METHOD_LABEL: Record<Payment['method'], string> = {
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
};
