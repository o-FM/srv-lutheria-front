import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { SyncStatus, UserRole } from '../types';
import { readString, writeString } from '../utils/storage';
import { triggerHaptic } from '../utils/haptics';
import { useToast } from './ToastContext';

/** Duração da sincronização simulada ao voltar do modo offline. */
const SIMULATED_SYNC_MS = 1200;
const MAX_RECENT_SEARCHES = 6;
const DEFAULT_RECENT_SEARCHES = ['Stratocaster', 'Lucas Silveira', 'OS 1042', 'Cavalete'];

export interface UiContextValue {
  /** Papel do usuário logado (o provider é remontado a cada troca de usuário). */
  currentRole: UserRole;
  syncStatus: SyncStatus;
  offlineQueueCount: number;
  toggleSyncStatus: () => void;
  /** Conta uma alteração feita offline (fila simulada). */
  markOfflineChange: () => void;

  activeTab: string;
  setActiveTab: (tab: string) => void;
  recentSearches: string[];
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;

  activeOrderId: string | null;
  setActiveOrderId: (id: string | null) => void;
  /** Pedido para a OS aberta mostrar o formulário de pagamento (consumido pelo sheet). */
  orderSheetFocus: 'pagamento' | null;
  setOrderSheetFocus: (focus: 'pagamento' | null) => void;
  /** Ficha de cliente aberta na aba Clientes (também usada pela busca global). */
  activeClientId: string | null;
  setActiveClientId: (id: string | null) => void;

  isNewOrderWizardOpen: boolean;
  setIsNewOrderWizardOpen: (open: boolean) => void;
  /** Cliente pré-selecionado ao abrir o wizard pela ficha do cliente (começa no passo 2). */
  newOrderPrefillClientId: string | null;
  /** Abre o wizard; com cliente, já no passo 2. */
  openNewOrderWizard: (prefillClientId?: string) => void;
  isWorkbenchModeOpen: boolean;
  setIsWorkbenchModeOpen: (open: boolean) => void;

  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const UiContext = createContext<UiContextValue | undefined>(undefined);

// Tema: preferência salva ou a do sistema (mesma regra de public/theme-init.js, aplicada antes da 1ª pintura).
function initialDarkMode(): boolean {
  const saved = readString('luthier_dark_mode');
  if (saved === 'true' || saved === 'false') return saved === 'true';
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
}

export const UiProvider: React.FC<{ children: ReactNode; currentRole: UserRole }> = ({
  children,
  currentRole,
}) => {
  const { showToast } = useToast();

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('online');
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [activeTab, setActiveTab] = useState('hoje');
  const [recentSearches, setRecentSearches] = useState<string[]>(DEFAULT_RECENT_SEARCHES);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [orderSheetFocus, setOrderSheetFocus] = useState<'pagamento' | null>(null);
  const [activeClientId, setActiveClientId] = useState<string | null>(null);
  const [isNewOrderWizardOpen, setIsNewOrderWizardOpen] = useState(false);
  const [newOrderPrefillClientId, setNewOrderPrefillClientId] = useState<string | null>(null);
  const [isWorkbenchModeOpen, setIsWorkbenchModeOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(initialDarkMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  // Só a escolha do usuário é gravada; sem ela, o tema segue o do sistema.
  const toggleDarkMode = useCallback(() => {
    const next = !isDarkMode;
    writeString('luthier_dark_mode', String(next));
    setIsDarkMode(next);
    triggerHaptic();
  }, [isDarkMode]);

  const openNewOrderWizard = useCallback((prefillClientId?: string) => {
    setNewOrderPrefillClientId(prefillClientId ?? null);
    setIsNewOrderWizardOpen(true);
  }, []);

  const addRecentSearch = useCallback((query: string) => {
    if (!query.trim()) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== query.toLowerCase());
      return [query, ...filtered].slice(0, MAX_RECENT_SEARCHES);
    });
  }, []);

  const clearRecentSearches = useCallback(() => setRecentSearches([]), []);

  const markOfflineChange = useCallback(() => setOfflineQueueCount((c) => c + 1), []);

  // Sincronização simulada: offline → sincronizando → online (com timer limpo ao desmontar).
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(syncTimerRef.current), []);

  const toggleSyncStatus = useCallback(() => {
    triggerHaptic();
    if (syncStatus === 'online') {
      setSyncStatus('offline');
      showToast({
        title: 'Modo Offline Ativado',
        description: 'Ações da oficina serão enfileiradas e salvas localmente.',
        type: 'info',
      });
      return;
    }
    if (syncStatus === 'offline') {
      setSyncStatus('sincronizando');
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        setSyncStatus('online');
        setOfflineQueueCount(0);
        showToast({
          title: 'Sincronização Concluída',
          description: 'Todas as ordens e fotos foram sincronizadas com sucesso.',
          type: 'success',
        });
      }, SIMULATED_SYNC_MS);
      return;
    }
    setSyncStatus('online');
  }, [syncStatus, showToast]);

  const value = useMemo(
    () => ({
      currentRole,
      syncStatus,
      offlineQueueCount,
      toggleSyncStatus,
      markOfflineChange,
      activeTab,
      setActiveTab,
      recentSearches,
      addRecentSearch,
      clearRecentSearches,
      isSearchOpen,
      setIsSearchOpen,
      activeOrderId,
      setActiveOrderId,
      orderSheetFocus,
      setOrderSheetFocus,
      activeClientId,
      setActiveClientId,
      isNewOrderWizardOpen,
      setIsNewOrderWizardOpen,
      newOrderPrefillClientId,
      openNewOrderWizard,
      isWorkbenchModeOpen,
      setIsWorkbenchModeOpen,
      isDarkMode,
      toggleDarkMode,
    }),
    [
      currentRole,
      syncStatus,
      offlineQueueCount,
      toggleSyncStatus,
      markOfflineChange,
      activeTab,
      recentSearches,
      addRecentSearch,
      clearRecentSearches,
      isSearchOpen,
      activeOrderId,
      orderSheetFocus,
      activeClientId,
      isNewOrderWizardOpen,
      newOrderPrefillClientId,
      openNewOrderWizard,
      isWorkbenchModeOpen,
      isDarkMode,
      toggleDarkMode,
    ]
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
};

export function useUi(): UiContextValue {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi deve ser usado dentro de UiProvider');
  return ctx;
}
