import React from 'react';
import { useListLimit } from '../../../hooks/useListLimit';
import { ShowMoreButton } from '../../ui/ShowMoreButton';
import { Clock } from 'lucide-react';
import type { Order } from '../../../types';
import { formatDateTime } from '../../../utils/format';

/** Aba Linha do Tempo: eventos da OS, do mais recente para o mais antigo. */
export const TimelineTab: React.FC<{ order: Order }> = ({ order }) => {
  const { visible: visibleEvents, hiddenCount: hiddenEvents, showMore: showMoreEvents } = useListLimit(order.timeline);
  return (
  <div className="space-y-3">
    <span className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
      Linha do Tempo de Acontecimentos
    </span>

    <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-2">
      {visibleEvents.map((event) => (
        <div key={event.id} className="flex items-start gap-3 relative">
          <div className="w-7 h-7 rounded-full bg-surface-2 border-2 border-line flex items-center justify-center shrink-0 z-10 text-amber-700 dark:text-amber-400">
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="flex-1 p-3 rounded-xl bg-canvas border border-line-subtle">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-ink-strong">{event.title}</p>
              <span className="text-[10px] text-ink-muted">{formatDateTime(event.timestamp)}</span>
            </div>
            {event.description && (
              <p className="text-xs text-ink-soft mt-0.5">{event.description}</p>
            )}
            <span className="text-[10px] text-amber-800 dark:text-amber-500/90 font-semibold block mt-1">
              Responsável: {event.user}
            </span>
          </div>
        </div>
      ))}
<ShowMoreButton hiddenCount={hiddenEvents} onClick={showMoreEvents} />
    </div>
  </div>
  );
};
