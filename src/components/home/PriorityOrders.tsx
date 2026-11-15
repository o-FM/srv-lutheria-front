import React from 'react';
import { byPriority } from '../../domain/insights';
import { formatShortDate } from '../../utils/format';
import { StatusBadge } from '../ui/StatusBadge';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  Guitar,
  Clock,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import type { Order } from '../../types';

/** Lista "Prioridades & Prazos" da Home, com a ação de 1 toque de cada papel. */
export const PriorityOrders: React.FC<{ activeOrders: Order[] }> = ({ activeOrders }) => {
  const { currentRole, setActiveTab, setActiveOrderId } = useUi();
  const { advanceOrderStatus, deliverOrder, instrumentById, clientById } = useData();
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
          Prioridades & Prazos da Semana ({activeOrders.length})
        </span>
        <button
          type="button"
          onClick={() => setActiveTab('os')}
          className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
        >
          Ver Todas
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="space-y-2.5">
        {byPriority(activeOrders).slice(0, 4).map((ord) => {
          const inst = instrumentById.get(ord.instrumentId);
          const client = clientById.get(ord.clientId);
          const doneServices = ord.services.filter((s) => s.done).length;

          return (
            <div
              key={ord.id}
              className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md space-y-2.5"
            >
              <button type="button"
                onClick={() => {
                  triggerHaptic();
                  setActiveOrderId(ord.id);
                }}
                className="w-full text-left cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-canvas border border-line-subtle overflow-hidden shrink-0 flex items-center justify-center">
                    {ord.photos[0] ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={ord.photos[0].url}
                        alt="Foto"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Guitar className="w-5 h-5 text-ink-muted" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                        OS #{ord.orderNumber}
                      </span>
                      <span className="text-xs font-bold text-ink-strong truncate">
                        {inst?.brand} {inst?.model}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted truncate mt-0.5">
                      {client?.name} · {ord.reportedIssue}
                    </p>
                  </div>
                </div>

                <StatusBadge status={ord.status} className="shrink-0" />
              </button>

              {/* Footer with 1-touch advance */}
              <div className="pt-2 border-t border-line-subtle/80 flex items-center justify-between text-xs">
                <span className="text-ink-muted text-[11px] flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  Prazo: {formatShortDate(ord.estimatedDeliveryDate)} · {doneServices}/{ord.services.length} serviços
                </span>

                {currentRole === 'luthier' ? (
                  <button
                    type="button"
                    onClick={() => advanceOrderStatus(ord.id)}
                    className="min-h-target px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                  >
                    <span>Avançar</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : ord.status === 'pronto' ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      deliverOrder(ord.id, 'Entregue no balcão de atendimento');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Entregar</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      setActiveOrderId(ord.id);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-ink font-semibold text-xs flex items-center gap-1 active:scale-95 transition-all"
                  >
                    <span>Detalhes</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
