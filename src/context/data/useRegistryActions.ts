import { useCallback } from 'react';
import type { Client, Instrument, Payment, Photo } from '../../types';
import { formatBRL } from '../../utils/format';
import { newId } from '../../utils/ids';
import { todayDate } from '../../utils/dates';
import { BUSINESS_DATA_KEYS, removeKeys } from '../../utils/storage';
import { INITIAL_CLIENTS, INITIAL_INSTRUMENTS, INITIAL_ORDERS, INITIAL_STOCK, INITIAL_PAYMENTS, INITIAL_MOVEMENTS } from '../../data/seedData';
import { triggerHaptic } from '../../utils/haptics';
import { celebrate } from '../../utils/celebrate';
import type { ActionStore } from './store';

/** Cadastros e financeiro: clientes, instrumentos, pagamentos e reset da demo. */
export function useRegistryActions(store: ActionStore) {
  const { showToast, actor, permissions, payments, mutateOrders, mutateOrder, mutateStock, denyUnless, setClients, setInstruments, setPayments, setStockMovements } = store;

  const createClient = useCallback(
    (clientData: Omit<Client, 'id' | 'createdAt'>) => {
      triggerHaptic();
      const newClient: Client = {
        ...clientData,
        id: newId('cli'),
        createdAt: todayDate(),
      };
      setClients((prev) => [newClient, ...prev]);
      showToast({
        title: `Cliente ${newClient.name} cadastrado`,
        type: 'success',
      });
      return newClient;
    },
    [showToast, setClients]
  );

  const createInstrument = useCallback(
    (instrumentData: Omit<Instrument, 'id' | 'createdAt' | 'photos'>, photos: Photo[] = []) => {
      triggerHaptic();
      const newInst: Instrument = {
        ...instrumentData,
        id: newId('inst'),
        photos,
        createdAt: todayDate(),
      };
      setInstruments((prev) => [newInst, ...prev]);
      showToast({
        title: `${newInst.brand} ${newInst.model} registrado`,
        type: 'success',
      });
      return newInst;
    },
    [showToast, setInstruments]
  );

  const recordPayment = useCallback(
    (paymentData: Omit<Payment, 'id' | 'receiptNumber'>) => {
      triggerHaptic();
      if (!permissions.canRegisterDelivery) {
        showToast({ title: 'Ação não permitida para o seu perfil', type: 'warning' });
        return null;
      }
      const receiptNumber = 'REC-2026-' + (payments.length + 100);
      const newPayment: Payment = {
        ...paymentData,
        id: newId('pay'),
        receiptNumber,
      };

      setPayments((prev) => [newPayment, ...prev]);

      // update order's paidAmount
      mutateOrder(paymentData.orderId, (order) => ({
        ...order,
        paidAmount: (order.paidAmount || 0) + paymentData.amount,
        timeline: [
          {
            id: newId('tl'),
            timestamp: paymentData.date,
            type: 'payment_received',
            title: `Pagamento recebido: ${formatBRL(paymentData.amount)} (${paymentData.method.toUpperCase()})`,
            description: `Recibo gerado: ${receiptNumber}`,
            user: actor,
          },
          ...order.timeline,
        ],
      }));

      celebrate({ particleCount: 40,
          spread: 50,
          origin: { y: 0.7 },
        });

      showToast({
        title: `Pagamento de ${formatBRL(paymentData.amount)} registrado!`,
        description: `Recibo #${receiptNumber} pronto para envio.`,
        type: 'success',
      });

      return newPayment;
    },
    [payments.length, actor, showToast, permissions.canRegisterDelivery, mutateOrder, setPayments]
  );

  const resetToDefaults = useCallback(() => {
    if (!denyUnless(permissions.canResetDemoData, 'Restaurar dados de demonstração')) return;
    removeKeys(BUSINESS_DATA_KEYS);
    setClients(INITIAL_CLIENTS);
    setInstruments(INITIAL_INSTRUMENTS);
    mutateOrders(() => INITIAL_ORDERS);
    mutateStock(() => INITIAL_STOCK);
    setPayments(INITIAL_PAYMENTS);
    setStockMovements(INITIAL_MOVEMENTS);
    showToast({
      title: 'Dados restaurados para o padrão de demonstração!',
      type: 'info',
    });
  }, [showToast, denyUnless, permissions.canResetDemoData, mutateOrders, mutateStock, setClients, setInstruments, setPayments, setStockMovements]);

  return { createClient, createInstrument, recordPayment, resetToDefaults };
}
