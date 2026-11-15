import React, { useEffect, useRef, type ReactNode } from 'react';
import type { ToastMessage, UserRole } from '../types';
import { ToastProvider, useToast } from './ToastContext';
import { CameraProvider } from './CameraContext';
import { UiProvider } from './UiContext';
import { DataProvider } from './DataContext';

interface AppProviderProps {
  children: ReactNode;
  /** Papel do usuário logado. O provider é remontado (key) a cada troca de usuário. */
  initialRole?: UserRole;
  /** Sem usuário logado, nada é gravado no aparelho (o logout apagou os dados). */
  isPersistenceEnabled?: boolean;
  /** Toast exibido uma vez quando o provider monta. */
  initialNotice?: Omit<ToastMessage, 'id'> | null;
  /** Nome do usuário logado, usado como autor dos eventos da timeline. */
  currentUserName?: string;
}

/** Aviso vindo de fora do provider (ex.: troca de perfil), mostrado uma vez ao montar. */
const InitialNotice: React.FC<{ notice: Omit<ToastMessage, 'id'> | null }> = ({ notice }) => {
  const { showToast } = useToast();
  const shownRef = useRef(false);
  useEffect(() => {
    if (!notice || shownRef.current) return;
    shownRef.current = true;
    showToast(notice);
  }, [notice, showToast]);
  return null;
};

/**
 * Estado do app dividido por frequência de mudança, para que um toast não re-renderize a lista de OS:
 * Toast (avisos) → Camera (câmera e leitor) → Ui (navegação, modais, tema, sync) → Data (domínio).
 * Consuma com `useToast`, `useCamera`, `useUi` e `useData`.
 */
export const AppProvider: React.FC<AppProviderProps> = ({
  children,
  initialRole = 'luthier',
  isPersistenceEnabled = true,
  initialNotice = null,
  currentUserName = '',
}) => (
  <ToastProvider>
    <CameraProvider>
      <UiProvider currentRole={initialRole}>
        <DataProvider isPersistenceEnabled={isPersistenceEnabled} currentUserName={currentUserName}>
          <InitialNotice notice={initialNotice} />
          {children}
        </DataProvider>
      </UiProvider>
    </CameraProvider>
  </ToastProvider>
);
