import React from 'react';
import { useListLimit } from '../../hooks/useListLimit';
import { ShowMoreButton } from '../ui/ShowMoreButton';
import { financialSummary as summaryOf } from '../../domain/insights';
import { todayDate } from '../../utils/dates';
import { formatBRL, formatDateTime } from '../../utils/format';
import { PAYMENT_METHOD_LABEL } from '../../domain/orderStatus';
import { useData } from '../../context/DataContext';

/** Financeiro do mês: resumo e pagamentos registrados (só Luthier/Dono chega aqui). */
export const FinanceSection: React.FC = () => {
  const { payments } = useData();
  const month = summaryOf(payments, todayDate().slice(0, 7));
  const { visible: visiblePayments, hiddenCount: hiddenPayments, showMore: showMorePayments } = useListLimit(payments);
  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Revenue Card */}
      <div className="p-4 rounded-3xl bg-surface border border-line-subtle shadow-xl space-y-3">
        <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
          Receitas Realizadas (Mês Atual)
        </span>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl sm:text-3xl font-black font-mono text-ink-strong">
            {formatBRL(month.total)}
          </span>
          <span className="text-xs text-ink-muted">
            {month.count} pagamento{month.count === 1 ? '' : 's'} no mês
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line-subtle text-xs">
          <div>
            <span className="text-[10px] text-ink-muted block">Ticket médio por pagamento</span>
            <span className="font-mono font-bold text-ink">
              {month.count ? formatBRL(month.averageTicket) : '—'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-ink-muted block">Forma Mais Usada</span>
            <span className="font-bold text-amber-700 dark:text-amber-400">
              {month.topMethod
                ? `${PAYMENT_METHOD_LABEL[month.topMethod.method]} (${month.topMethod.share}%)`
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Payments List */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
          Últimos Pagamentos Recebidos
        </span>
        <div className="space-y-2">
          {visiblePayments.map((p) => (
            <div
              key={p.id}
              className="p-3.5 rounded-2xl bg-surface border border-line-subtle flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-ink-strong">{p.clientName}</span>
                  <span className="font-mono text-[10px] text-ink-muted">
                    {p.receiptNumber}
                  </span>
                </div>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  {p.instrumentDescription} · OS #{p.orderNumber}
                </p>
                <span className="text-[10px] text-ink-muted">{formatDateTime(p.date)}</span>
              </div>

              <div className="text-right">
                <span className="font-mono text-sm font-black text-emerald-700 dark:text-emerald-400">
                  {formatBRL(p.amount)}
                </span>
                <span className="text-[10px] uppercase font-bold text-ink-muted block mt-0.5">
                  {PAYMENT_METHOD_LABEL[p.method]}
                </span>
              </div>
            </div>
          ))}
<ShowMoreButton hiddenCount={hiddenPayments} onClick={showMorePayments} />
        </div>
      </div>
    </div>
  );
};
