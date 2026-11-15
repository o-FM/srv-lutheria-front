import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Client, Instrument, Order, Payment, StockItem, StockMovement } from '../types';
import {
  INITIAL_CLIENTS,
  INITIAL_INSTRUMENTS,
  INITIAL_ORDERS,
  INITIAL_STOCK,
  INITIAL_PAYMENTS,
  INITIAL_MOVEMENTS,
} from '../data/seedData';
import { isArray, readJson, writeJson } from '../utils/storage';
import { getRolePermissions } from '../utils/permissions';
import { useToast } from './ToastContext';
import { useUi } from './UiContext';
import type { ActionStore, DataStore } from './data/store';
import { useStockActions } from './data/useStockActions';
import { useOrderStatusActions } from './data/useOrderStatusActions';
import { useOrderEditActions } from './data/useOrderEditActions';
import { useRegistryActions } from './data/useRegistryActions';

export type DataContextValue = {
  clients: Client[];
  instruments: Instrument[];
  orders: Order[];
  stock: StockItem[];
  payments: Payment[];
  stockMovements: StockMovement[];
  /** Índices por id (evitam `.find` dentro de listas). */
  clientById: ReadonlyMap<string, Client>;
  instrumentById: ReadonlyMap<string, Instrument>;
  updateStockQuantity: ReturnType<typeof useStockActions>['updateStockQuantity'];
} & ReturnType<typeof useOrderStatusActions> &
  ReturnType<typeof useOrderEditActions> &
  ReturnType<typeof useRegistryActions>;

const DataContext = createContext<DataContextValue | undefined>(undefined);

interface DataProviderProps {
  children: ReactNode;
  /** Sem usuário logado, nada é gravado no aparelho (o logout apagou os dados). */
  isPersistenceEnabled: boolean;
  /** Nome do usuário logado, usado como autor dos eventos da timeline. */
  currentUserName: string;
}

export const DataProvider: React.FC<DataProviderProps> = ({ children, isPersistenceEnabled, currentUserName }) => {
  const { showToast } = useToast();
  const { currentRole, syncStatus, markOfflineChange, setActiveOrderId, setOrderSheetFocus } = useUi();

  // Carrega do localStorage ou das seeds (JSON corrompido volta para as seeds).
  const [clients, setClients] = useState<Client[]>(() => readJson('luthier_clients', INITIAL_CLIENTS, isArray<Client>));
  const [instruments, setInstruments] = useState<Instrument[]>(() =>
    readJson('luthier_instruments', INITIAL_INSTRUMENTS, isArray<Instrument>)
  );
  const [orders, setOrders] = useState<Order[]>(() => readJson('luthier_orders', INITIAL_ORDERS, isArray<Order>));
  const [stock, setStock] = useState<StockItem[]>(() => readJson('luthier_stock', INITIAL_STOCK, isArray<StockItem>));
  const [payments, setPayments] = useState<Payment[]>(() =>
    readJson('luthier_payments', INITIAL_PAYMENTS, isArray<Payment>)
  );
  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() =>
    readJson('luthier_movements', INITIAL_MOVEMENTS, isArray<StockMovement>)
  );

  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);
  const instrumentById = useMemo(() => new Map(instruments.map((i) => [i.id, i])), [instruments]);

  const permissions = getRolePermissions(currentRole);
  // Autor da timeline: o usuário logado de verdade (o provider é remontado por usuário).
  const actor = currentUserName ? `${currentUserName} (${permissions.roleLabel})` : permissions.roleLabel;

  // Grava no localStorage. Se falhar (cota cheia, storage bloqueado), avisa uma única vez
  // até a próxima gravação bem-sucedida.
  const storageWarnedRef = useRef(false);
  const persist = useCallback(
    (key: string, value: unknown) => {
      if (!isPersistenceEnabled) return;
      if (writeJson(key, value)) {
        storageWarnedRef.current = false;
        return;
      }
      if (storageWarnedRef.current) return;
      storageWarnedRef.current = true;
      showToast({
        title: 'Armazenamento do aparelho cheio',
        description: 'As últimas alterações não foram salvas. Remova fotos ou exporte dados.',
        type: 'error',
        duration: 8000,
      });
    },
    [showToast, isPersistenceEnabled]
  );

  useEffect(() => persist('luthier_clients', clients), [persist, clients]);
  useEffect(() => persist('luthier_instruments', instruments), [persist, instruments]);
  useEffect(() => persist('luthier_orders', orders), [persist, orders]);
  useEffect(() => persist('luthier_stock', stock), [persist, stock]);
  useEffect(() => persist('luthier_payments', payments), [persist, payments]);
  useEffect(() => persist('luthier_movements', stockMovements), [persist, stockMovements]);

  // Leitura síncrona: várias ações no mesmo clique enxergam o valor já atualizado.
  // Toda escrita passa por mutate*, que atualiza o ref na hora (não só depois do render).
  const stockRef = useRef(stock);
  const mutateStock = useCallback((fn: (prev: StockItem[]) => StockItem[]) => {
    stockRef.current = fn(stockRef.current);
    setStock(stockRef.current);
  }, []);

  const ordersRef = useRef(orders);
  const mutateOrders = useCallback((fn: (prev: Order[]) => Order[]) => {
    ordersRef.current = fn(ordersRef.current);
    setOrders(ordersRef.current);
  }, []);

  /** Aplica uma mudança a uma OS a partir da versão mais recente dela. */
  const mutateOrder = useCallback(
    (orderId: string, fn: (order: Order) => Order) => {
      mutateOrders((prev) => prev.map((o) => (o.id === orderId ? fn(o) : o)));
    },
    [mutateOrders]
  );

  const commitOrder = useCallback((updated: Order) => mutateOrder(updated.id, () => updated), [mutateOrder]);

  // Avisa e devolve false quando o papel atual não pode executar a ação.
  const denyUnless = useCallback(
    (allowed: boolean, action: string): boolean => {
      if (allowed) return true;
      showToast({
        title: 'Ação não permitida para o seu perfil',
        description: `${action} é exclusivo do Luthier / Dono.`,
        type: 'warning',
      });
      return false;
    },
    [showToast]
  );

  const store: DataStore = {
    showToast,
    actor,
    currentRole,
    permissions,
    syncStatus,
    markOfflineChange,
    setActiveOrderId,
    setOrderSheetFocus,
    clients,
    payments,
    ordersRef,
    stockRef,
    mutateOrders,
    mutateOrder,
    commitOrder,
    mutateStock,
    denyUnless,
    setClients,
    setInstruments,
    setPayments,
    setStockMovements,
  };
  const { applyStockDelta, deductParts, updateStockQuantity } = useStockActions(store);
  const actionStore: ActionStore = { ...store, applyStockDelta, deductParts };
  const { advanceOrderStatus, deliverOrder, approveQuote, rejectQuote } = useOrderStatusActions(actionStore);
  const { createOrder, addServiceItem, toggleServiceDone, addOrderPhoto } = useOrderEditActions(actionStore);
  const { createClient, createInstrument, recordPayment, resetToDefaults } = useRegistryActions(actionStore);

  const value = useMemo<DataContextValue>(
    () => ({
      clients,
      instruments,
      orders,
      stock,
      payments,
      stockMovements,
      clientById,
      instrumentById,
      updateStockQuantity,
      advanceOrderStatus,
      deliverOrder,
      approveQuote,
      rejectQuote,
      createOrder,
      addServiceItem,
      toggleServiceDone,
      addOrderPhoto,
      createClient,
      createInstrument,
      recordPayment,
      resetToDefaults,
    }),
    [
      clients,
      instruments,
      orders,
      stock,
      payments,
      stockMovements,
      clientById,
      instrumentById,
      updateStockQuantity,
      advanceOrderStatus,
      deliverOrder,
      approveQuote,
      rejectQuote,
      createOrder,
      addServiceItem,
      toggleServiceDone,
      addOrderPhoto,
      createClient,
      createInstrument,
      recordPayment,
      resetToDefaults,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData deve ser usado dentro de DataProvider');
  return ctx;
}
