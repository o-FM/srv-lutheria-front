import React from 'react';
import { Camera, CheckCircle2, ChevronRight, Clock, Hammer, MessageCircle } from 'lucide-react';
import type { Order, UserRole } from '../../../types';
import { triggerHaptic } from '../../../utils/haptics';
import { useData } from '../../../context/DataContext';
import { IconButton } from '../../ui/IconButton';

interface ActionBarProps {
  order: Order;
  currentRole: UserRole;
  /** Rótulo da próxima etapa (vazio quando a OS já foi concluída). */
  nextStepLabel: string | undefined;
  onAddPhoto: () => void;
  onShareWhatsApp: () => void;
}

/** Barra fixa no rodapé (zona do polegar): foto rápida e a ação principal de cada papel. */
export const ActionBar: React.FC<ActionBarProps> = ({
  order,
  currentRole,
  nextStepLabel,
  onAddPhoto,
  onShareWhatsApp,
}) => {
  const { advanceOrderStatus, deliverOrder } = useData();
  return (
    <div className="p-3 border-t border-line-subtle bg-canvas flex items-center gap-2">
      <button
        type="button"
        onClick={onAddPhoto}
        className="p-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink"
        title={currentRole === 'atendente' ? 'Tirar foto de entrada / balcão' : 'Tirar foto rápida da bancada'}
      >
        <Camera className="w-5 h-5 text-amber-700 dark:text-amber-400" />
      </button>

      {currentRole === 'luthier' ? (
        <button
          type="button"
          onClick={() => advanceOrderStatus(order.id)}
          className="flex-1 min-h-14 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-950/60 active:scale-95 transition-all"
        >
          <span>AVANÇAR STATUS ({nextStepLabel || 'CONCLUÍDO'})</span>
          <ChevronRight className="w-4 h-4 stroke-[3]" />
        </button>
      ) : (
        /* ATENDENTE / RECEPÇÃO: Foco em Entrada e Entrega */
        order.status === 'pronto' ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic();
              deliverOrder(order.id, 'Entregue ao cliente no balcão de recepção');
            }}
            className="flex-1 min-h-14 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/80 active:scale-95 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>REGISTRAR ENTREGA AO CLIENTE</span>
          </button>
        ) : order.status === 'entregue' ? (
          <div className="flex-1 py-3 px-4 rounded-xl bg-surface border border-line-subtle text-ink-muted text-xs font-bold flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>INSTRUMENTO JÁ ENTREGUE AO CLIENTE</span>
          </div>
        ) : order.status === 'recebido' ? (
          <div className="flex-1 flex gap-2">
            <div className="flex-1 py-3 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 truncate">
              <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span className="truncate">ENTRADA REGISTRADA · BANCADA PENDENTE</span>
            </div>
            <IconButton
              tone="whatsapp"
              icon={MessageCircle}
              label="Avisar cliente pelo WhatsApp"
              onClick={onShareWhatsApp}
            />
          </div>
        ) : order.status === 'aguardando_aprovacao' ? (
          <button
            type="button"
            onClick={onShareWhatsApp}
            className="flex-1 min-h-14 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 active:scale-95 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>NOTIFICAR ORÇAMENTO VIA WHATSAPP</span>
          </button>
        ) : (
          <div className="flex-1 flex gap-2">
            <div className="flex-1 py-3 px-3 rounded-xl bg-surface border border-line-subtle text-ink-muted text-[11px] font-bold flex items-center justify-center gap-1.5 truncate">
              <Hammer className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
              <span className="truncate">EM ANDAMENTO NA BANCADA (LUTHIER)</span>
            </div>
            <IconButton
              tone="whatsapp"
              icon={MessageCircle}
              label="Atualizar cliente pelo WhatsApp"
              onClick={onShareWhatsApp}
            />
          </div>
        )
      )}
    </div>
  );
};
