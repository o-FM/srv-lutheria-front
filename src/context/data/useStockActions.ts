import { useCallback } from 'react';
import type { Order, StockMovement } from '../../types';
import { newId } from '../../utils/ids';
import { nowTimestamp } from '../../utils/dates';
import { partsToDeduct } from '../../domain/orderRules';
import type { DataStore } from './store';

/** Movimentos de estoque: baixa automática das OS e ajuste manual. */
export function useStockActions(store: DataStore) {
  const { showToast, permissions, stockRef, mutateStock, denyUnless, setStockMovements } = store;

  // Movimento de estoque (uso interno: baixas automáticas das transições de OS).
  const applyStockDelta = useCallback(
    (stockItemId: string, delta: number, reason: string, orderId?: string) => {
      const item = stockRef.current.find((s) => s.id === stockItemId);
      if (!item) {
        showToast({ title: 'Item de estoque não encontrado', type: 'warning' });
        return;
      }

      const newQty = Math.max(0, item.currentQuantity + delta);
      const applied = newQty - item.currentQuantity;

      if (delta < 0 && applied !== delta) {
        showToast({
          title: `Estoque insuficiente: ${item.name}`,
          description: `Pedido: ${Math.abs(delta)} · Disponível: ${item.currentQuantity}. Baixadas ${Math.abs(applied)}.`,
          type: 'warning',
        });
      }

      if (applied === 0 && delta !== 0) return;

      const updatedItem = { ...item, currentQuantity: newQty };
      mutateStock((prev) => prev.map((s) => (s.id === stockItemId ? updatedItem : s)));

      const movement: StockMovement = {
        id: newId('mov'),
        stockItemId,
        stockItemName: item.name,
        date: nowTimestamp(),
        type: applied > 0 ? 'entrada' : applied < 0 ? 'saida' : 'ajuste',
        quantity: Math.abs(applied),
        orderId,
        reason,
      };
      setStockMovements((prev) => [movement, ...prev]);
    },
    [showToast, mutateStock, stockRef, setStockMovements]
  );

  // Ajuste manual de estoque (tela de Estoque): exige permissão.
  const updateStockQuantity = useCallback(
    (stockItemId: string, delta: number, reason: string, orderId?: string) => {
      if (!denyUnless(permissions.canManageInventory, 'Movimentar estoque')) return;
      applyStockDelta(stockItemId, delta, reason, orderId);
    },
    [denyUnless, permissions.canManageInventory, applyStockDelta]
  );

  const deductParts = useCallback(
    (order: Order, reason: string) => {
      partsToDeduct(order).forEach((part) =>
        applyStockDelta(part.stockItemId, -part.quantity, reason, order.id)
      );
    },
    [applyStockDelta]
  );

  return { applyStockDelta, updateStockQuantity, deductParts };
}
