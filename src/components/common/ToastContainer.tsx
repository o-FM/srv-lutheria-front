import React from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useTopModalDialog } from '../../hooks/useTopModalDialog';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast, triggerHaptic } = useApp();
  // Com um <dialog> modal aberto, o resto da página fica inerte (inclusive popovers):
  // os toasts vão para dentro do modal do topo, para seguirem visíveis e clicáveis.
  const topModal = useTopModalDialog();

  return createPortal(
    <div
      aria-live="polite"
      className="fixed bottom-20 left-0 right-0 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none md:bottom-6 md:right-6 md:left-auto md:w-96"
    >
      {toasts.map((toast) => {
        const icons = {
          success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
          warning: <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />,
          error: <XCircle className="w-5 h-5 text-rose-500 shrink-0" />,
          info: <Info className="w-5 h-5 text-blue-500 shrink-0" />,
        };

        const icon = toast.type ? icons[toast.type] : icons.info;

        return (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className="pointer-events-auto flex w-full items-center justify-between gap-3 rounded-xl bg-stone-900/95 dark:bg-stone-900/95 text-stone-100 p-3.5 shadow-xl backdrop-blur-md border border-stone-700/60 transition-all duration-200 animate-in fade-in slide-in-from-bottom-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              {icon}
              <div className="min-w-0 text-left">
                <p className="text-sm font-semibold truncate leading-tight text-white">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="text-xs text-stone-300 truncate mt-0.5 leading-snug">
                    {toast.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    toast.undoAction?.();
                    dismissToast(toast.id);
                  }}
                  className="px-2.5 py-1 text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-950/70 hover:bg-amber-900/80 rounded-md border border-amber-600/50 transition-colors uppercase tracking-wider"
                >
                  {toast.undoLabel || 'Desfazer'}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-1 text-stone-400 hover:text-white rounded-lg transition-colors"
                aria-label="Fechar notificação"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>,
    topModal ?? document.body
  );
};
