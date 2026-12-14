import type { Dispatch, SetStateAction } from 'react';
import type {
  Client,
  Instrument,
  Order,
  Payment,
  StockItem,
  StockMovement,
  SyncStatus,
  ToastMessage,
  UserRole,
} from '../../types';
import type { RolePermissions } from '../../utils/permissions';

/** Estado e utilitários que o DataProvider entrega aos hooks de ação. */
export interface DataStore {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  /** Autor dos eventos da timeline (usuário logado + papel). */
  actor: string;
  currentRole: UserRole;
  permissions: RolePermissions;
  syncStatus: SyncStatus;
  markOfflineChange: () => void;
  setActiveOrderId: (id: string | null) => void;
  setOrderSheetFocus: (focus: 'pagamento' | null) => void;
  clients: Client[];
  payments: Payment[];
  /** Leitura síncrona: várias ações no mesmo clique enxergam o valor já atualizado. */
  ordersRef: { current: Order[] };
  stockRef: { current: StockItem[] };
  mutateOrders: (fn: (prev: Order[]) => Order[]) => void;
  mutateOrder: (orderId: string, fn: (order: Order) => Order) => void;
  commitOrder: (updated: Order) => void;
  mutateStock: (fn: (prev: StockItem[]) => StockItem[]) => void;
  /** Avisa e devolve false quando o papel atual não pode executar a ação. */
  denyUnless: (allowed: boolean, action: string) => boolean;
  setClients: Dispatch<SetStateAction<Client[]>>;
  setInstruments: Dispatch<SetStateAction<Instrument[]>>;
  setPayments: Dispatch<SetStateAction<Payment[]>>;
  setStockMovements: Dispatch<SetStateAction<StockMovement[]>>;
}

/** Store + baixas de estoque, usados pelas ações de OS e de cadastro. */
export interface ActionStore extends DataStore {
  applyStockDelta: (stockItemId: string, delta: number, reason: string, orderId?: string) => void;
  deductParts: (order: Order, reason: string) => void;
}
