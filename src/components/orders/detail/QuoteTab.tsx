import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, Plus } from 'lucide-react';
import type { Client, Instrument, Order } from '../../../types';
import { formatBRL } from '../../../utils/format';
import { nowTimestamp } from '../../../utils/dates';
import { PAYMENT_METHOD_LABEL } from '../../../domain/orderStatus';
import { canApproveQuote, remainingBalance } from '../../../domain/orderRules';
import { computeOrderTotals } from '../../../domain/totals';
import { useToast } from '../../../context/ToastContext';
import { useData } from '../../../context/DataContext';
import { usePermissions } from '../../../hooks/usePermissions';
import { TextField } from '../../ui/Field';

interface QuoteTabProps {
  order: Order;
  client: Client | undefined;
  instrument: Instrument | undefined;
  onShareWhatsApp: () => void;
  /** Abre já com o formulário de pagamento (entrega bloqueada por saldo em outra tela). */
  openPaymentOnMount: boolean;
}

/** Aba Orçamento: valores, aprovação e registro de pagamento. */
export const QuoteTab: React.FC<QuoteTabProps> = ({
  order,
  client,
  instrument,
  onShareWhatsApp,
  openPaymentOnMount,
}) => {
  const { showToast } = useToast();
  const { approveQuote, recordPayment } = useData();
  const permissions = usePermissions();
  const balanceDue = remainingBalance(order);
  const totals = computeOrderTotals(order.services, order.quote?.discount ?? 0);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(openPaymentOnMount);
  const [paymentAmount, setPaymentAmount] = useState(() => (openPaymentOnMount ? balanceDue.toFixed(2) : ''));
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'cartao_credito' | 'dinheiro'>('pix');

  const handleSavePayment = () => {
    const val = parseFloat(paymentAmount.replace(',', '.'));
    if (!val || val <= 0) {
      showToast({ title: 'Informe um valor válido', type: 'warning' });
      return;
    }
    if (val > balanceDue) {
      showToast({
        title: 'Valor maior que o saldo',
        description: `Saldo em aberto: ${formatBRL(balanceDue)}.`,
        type: 'warning',
      });
      setPaymentAmount(balanceDue.toFixed(2));
      return;
    }
    recordPayment({
      orderId: order.id,
      clientId: order.clientId,
      orderNumber: order.orderNumber,
      clientName: client?.name || 'Cliente',
      instrumentDescription: `${instrument?.brand} ${instrument?.model}`,
      amount: val,
      method: paymentMethod,
      date: nowTimestamp(),
      status: 'concluido',
    });
    setIsPaymentModalOpen(false);
    setPaymentAmount('');
  };

  return (
  <div className="space-y-4">
    {/* Quote Breakdown Card */}
    <div className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Detalhamento Financeiro
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
            order.quote?.status === 'aprovado'
              ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
              : order.quote?.status === 'rejeitado'
              ? 'bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
              : 'bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
          }`}
        >
          {order.quote?.status || 'Pendente'}
        </span>
      </div>

      <div className="space-y-1.5 text-xs pt-1 border-t border-line-subtle">
        {/* Composição de preço (mão de obra, peças, desconto) só para quem precifica.
            O balcão vê total, pago e saldo, que precisa para cobrar na entrega. */}
        {permissions.canViewFinancialTotals && (
        <>
        <div className="flex justify-between text-ink-soft">
          <span>Mão de Obra ({order.services.length} serviços):</span>
          <span className="font-semibold">{formatBRL(totals.laborTotal)}</span>
        </div>
        <div className="flex justify-between text-ink-soft">
          <span>Peças & Insumos Utilizados:</span>
          <span className="font-semibold">{formatBRL(totals.partsTotal)}</span>
        </div>
        {totals.discount > 0 ? (
          <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
            <span>Desconto Aplicado:</span>
            <span>- {formatBRL(totals.discount)}</span>
          </div>
        ) : null}
        </>
        )}
        <div className="flex justify-between text-base font-bold text-ink-strong pt-2 border-t border-line-subtle">
          <span>Valor Total da OS:</span>
          <span className="text-amber-700 dark:text-amber-400 font-mono">
            {formatBRL(totals.grandTotal)}
          </span>
        </div>
        <div className="flex justify-between text-xs text-ink-muted pt-1">
          <span>Valor Pago até agora:</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
            {formatBRL((order.paidAmount || 0))}
          </span>
        </div>
        <div className="flex justify-between text-xs text-ink-muted">
          <span>Saldo Restante:</span>
          <span className="text-rose-700 dark:text-rose-400 font-mono font-semibold">
            {formatBRL(balanceDue)}
          </span>
        </div>
      </div>

      {/* Quote Action Buttons */}
      <div className="pt-2 border-t border-line-subtle flex gap-2">
        <button
          type="button"
          onClick={onShareWhatsApp}
          className="flex-1 min-h-target px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95"
        >
          <MessageCircle className="w-4 h-4" />
          Enviar Orçamento WhatsApp
        </button>

        {permissions.canApproveClientQuote && canApproveQuote(order) && (
          <button
            type="button"
            onClick={() => approveQuote(order.id)}
            className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-1 active:scale-95"
          >
            <CheckCircle2 className="w-4 h-4" />
            Aprovar
          </button>
        )}
      </div>
    </div>

    {/* Payments Section */}
    <div className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Pagamentos Registrados
        </span>
        <button
          type="button"
          onClick={() => {
            setPaymentAmount(balanceDue > 0 ? balanceDue.toFixed(2) : '');
            setIsPaymentModalOpen(true);
          }}
          className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 font-semibold hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Registrar Pagamento
        </button>
      </div>

      {isPaymentModalOpen && (
        <div className="p-3 rounded-xl bg-surface border border-line space-y-2.5 animate-in fade-in">
          <div>
            <TextField label="Valor (R$)"
              type="number"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
            />
          </div>
          <fieldset className="min-w-0">
            <legend className="text-[10px] uppercase font-bold text-ink-muted block mb-1">
              Forma de Pagamento
            </legend>
            <div className="grid grid-cols-3 gap-1">
              {(['pix', 'cartao_credito', 'dinheiro'] as const).map((m) => (
                <button aria-pressed={paymentMethod === m}
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-1.5 text-xs font-semibold rounded-lg capitalize border ${
                    paymentMethod === m
                      ? 'bg-amber-600 text-stone-950 border-amber-500'
                      : 'bg-canvas text-ink-muted border-line-subtle'
                  }`}
                >
                  {PAYMENT_METHOD_LABEL[m]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(false)}
              className="flex-1 py-2 rounded-lg bg-surface-2 text-xs font-semibold text-ink-soft"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSavePayment}
              className="flex-1 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
            >
              Confirmar Pagamento
            </button>
          </div>
        </div>
      )}
    </div>
  </div>
  );
};
