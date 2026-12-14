import { memo } from 'react';
import { IconButton } from '../ui/IconButton';
import { formatBRL, formatShortDate } from '../../utils/format';
import { StatusBadge } from '../ui/StatusBadge';
import { triggerHaptic } from '../../utils/haptics';
import { Guitar, CheckCircle2, Clock, ChevronRight, MessageCircle } from 'lucide-react';
import { openWhatsApp } from '../../utils/whatsapp';
import type { Client, Instrument, Order, ToastMessage, UserRole } from '../../types';

interface OrderCardProps {
  ord: Order;
  client: Client | undefined;
  inst: Instrument | undefined;
  currentRole: UserRole;
  setActiveOrderId: (id: string | null) => void;
  advanceOrderStatus: (orderId: string) => void;
  deliverOrder: (orderId: string, note?: string) => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

/**
 * Card de OS da lista. Memoizado: recebe só dados e callbacks estáveis (sem contexto),
 * então mudar uma OS re-renderiza apenas o card dela.
 */
export const OrderCard = memo(function OrderCard({
  ord,
  client,
  inst,
  currentRole,
  setActiveOrderId,
  advanceOrderStatus,
  deliverOrder,
  showToast,
}: OrderCardProps) {
  const doneCount = ord.services.filter((s) => s.done).length;
  const totalCount = ord.services.length;
  const progressPct = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
  const hasPhoto = ord.photos.length > 0;

  return (
    <div
      className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md space-y-3"
    >
      <button type="button"
        onClick={() => {
          triggerHaptic();
          setActiveOrderId(ord.id);
        }}
        className="w-full text-left cursor-pointer flex items-start justify-between gap-3"
      >
        {/* Left: Thumbnail & Main info */}
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-14 h-14 rounded-xl bg-canvas border border-line-subtle overflow-hidden shrink-0 flex items-center justify-center relative">
            {hasPhoto ? (
              <img
                loading="lazy"
                decoding="async"
                src={ord.photos[0].url}
                alt="Instrumento"
                className="w-full h-full object-cover"
              />
            ) : (
              <Guitar className="w-6 h-6 text-ink-muted" aria-hidden="true" />
            )}
            <span className="absolute bottom-0 right-0 px-1 py-0.2 bg-black/80 text-[9px] font-mono font-bold text-amber-400">
              #{ord.orderNumber}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-bold text-xs text-ink-strong truncate">
                {inst?.brand} {inst?.model}
              </h3>
              <span className="text-[10px] text-ink-muted">· {client?.name}</span>
            </div>
            <p className="text-xs text-ink-soft line-clamp-1 mt-0.5">
              {ord.reportedIssue}
            </p>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-ink-muted">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                Prazo: {formatShortDate(ord.estimatedDeliveryDate)}
              </span>
              <span>·</span>
              <span className="font-mono text-amber-800 dark:text-amber-300 font-semibold">
                {formatBRL(ord.totalAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Status badge */}
        <div className="text-right shrink-0">
          <StatusBadge status={ord.status} />
        </div>
      </button>

      {/* Service Progress Bar */}
      {totalCount > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] text-ink-muted">
            <span>
              Checklist: {doneCount}/{totalCount} serviços
            </span>
            <span>{Math.round(progressPct)}%</span>
          </div>
          <div className="w-full bg-canvas h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-amber-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Fast Action Buttons on Card */}
      <div className="pt-2 border-t border-line-subtle flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic();
            setActiveOrderId(ord.id);
          }}
          className="min-h-target px-4 rounded-lg bg-surface-2 hover:bg-surface-3 text-xs font-semibold text-ink-soft transition-colors"
        >
          Ver Detalhes
        </button>

        <div className="flex items-center gap-1.5">
          <IconButton
            tone="whatsapp"
            icon={MessageCircle}
            label={`WhatsApp de ${client?.name ?? 'cliente'} (OS #${ord.orderNumber})`}
            onClick={() => {
              if (!openWhatsApp(client?.phone)) {
                showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
              }
            }}
          />

          {currentRole === 'luthier' ? (
            ord.status !== 'entregue' && (
              <button
                type="button"
                onClick={() => advanceOrderStatus(ord.id)}
                className="flex items-center gap-1 min-h-target px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold shadow-sm active:scale-95 transition-all"
              >
                <span>Avançar</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )
          ) : ord.status === 'pronto' ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                deliverOrder(ord.id, 'Entregue no balcão de atendimento');
              }}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Entregar</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
});
