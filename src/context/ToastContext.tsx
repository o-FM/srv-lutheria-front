import React, { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ToastMessage } from '../types';
import { newId } from '../utils/ids';

export interface ToastActions {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

// Ações e lista em contextos separados: quem só dispara toasts não re-renderiza a cada toast.
const ToastActionsContext = createContext<ToastActions | undefined>(undefined);
const ToastListContext = createContext<ToastMessage[] | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // A remoção automática fica no ToastContainer (pausa com mouse/foco, 6 s ou 10 s com Desfazer).
  const showToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    setToasts((prev) => [...prev, { ...toast, id: newId('toast') }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const actions = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastListContext.Provider value={toasts}>{children}</ToastListContext.Provider>
    </ToastActionsContext.Provider>
  );
};

export function useToast(): ToastActions {
  const ctx = useContext(ToastActionsContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de ToastProvider');
  return ctx;
}

/** Lista de toasts visíveis (só o ToastContainer precisa). */
export function useToasts(): ToastMessage[] {
  const ctx = useContext(ToastListContext);
  if (!ctx) throw new Error('useToasts deve ser usado dentro de ToastProvider');
  return ctx;
}
