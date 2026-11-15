import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useToast, useToasts } from '../../context/ToastContext';
import { triggerHaptic } from '../../utils/haptics';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useTopModalDialog } from '../../hooks/useTopModalDialog';
import type { ToastMessage } from '../../types';

/** Tempo na tela: o bastante para ler; com "Desfazer", tempo para alcançar o botão. */
const TOAST_DURATION_MS = 6000;
const TOAST_UNDO_DURATION_MS = 10000;

const ICONS = {
  success: <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" aria-hidden="true" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" aria-hidden="true" />,
  error: <XCircle className="w-5 h-5 text-rose-700 dark:text-rose-500 shrink-0" aria-hidden="true" />,
  info: <Info className="w-5 h-5 text-sky-700 dark:text-sky-400 shrink-0" aria-hidden="true" />,
};

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
  onUndo: (toast: ToastMessage) => void;
}

/** Um toast com o próprio timer, pausado enquanto o mouse ou o foco estão nele. */
const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss, onUndo }) => {
  const [isPaused, setIsPaused] = useState(false);
  const remainingRef = useRef(
    toast.duration ?? (toast.undoAction ? TOAST_UNDO_DURATION_MS : TOAST_DURATION_MS)
  );

  useEffect(() => {
    if (isPaused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAt));
    };
  }, [isPaused, onDismiss, toast.id]);

  const pause = () => setIsPaused(true);
  const resume = () => setIsPaused(false);

  return (
    <div
      // Erro interrompe o leitor de tela; o resto entra na fila (aria-live do container).
      role={toast.type === 'error' ? 'alert' : undefined}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) resume();
      }}
      className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-xl bg-surface/95 text-ink p-3.5 shadow-xl backdrop-blur-md border border-line/60 transition-all duration-200 animate-in fade-in slide-in-from-bottom-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        {ICONS[toast.type ?? 'info']}
        <div className="min-w-0 text-left">
          <p className="text-sm font-semibold line-clamp-3 leading-tight text-ink-strong">{toast.title}</p>
          {toast.description && (
            <p className="text-xs text-ink-soft line-clamp-3 mt-0.5 leading-snug">{toast.description}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {toast.undoAction && (
          <button
            type="button"
            onClick={() => onUndo(toast)}
            className="min-h-11 px-3 text-xs font-bold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 bg-amber-50 dark:bg-amber-950/70 hover:bg-amber-100 dark:hover:bg-amber-900/80 rounded-lg border border-amber-600/50 transition-colors uppercase tracking-wider"
          >
            {toast.undoLabel || 'Desfazer'}
          </button>
        )}
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="size-11 flex items-center justify-center text-ink-muted hover:text-ink-strong rounded-lg transition-colors"
          aria-label="Fechar notificação"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { dismissToast } = useToast();
  const toasts = useToasts();
  // Com um <dialog> modal aberto, o resto da página fica inerte (inclusive popovers):
  // os toasts vão para dentro do modal do topo, para seguirem visíveis e clicáveis.
  const topModal = useTopModalDialog();

  const handleUndo = (toast: ToastMessage) => {
    triggerHaptic();
    toast.undoAction?.();
    dismissToast(toast.id);
  };

  // Sempre montado: a região aria-live precisa existir antes do primeiro toast.
  return createPortal(
    <div
      aria-live="polite"
      className="fixed bottom-20 left-0 right-0 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none md:bottom-6 md:right-6 md:left-auto md:w-96"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} onUndo={handleUndo} />
      ))}
    </div>,
    topModal ?? document.body
  );
};
