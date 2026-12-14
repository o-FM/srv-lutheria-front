import { useCallback } from 'react';
import type { Order, OrderStatus, Photo, ServiceItem } from '../../types';
import { newId } from '../../utils/ids';
import { addDays, nowTimestamp, todayDate } from '../../utils/dates';
import { computeOrderTotals } from '../../domain/totals';
import { DEFAULT_PAYMENT_TERMS } from '../../domain/orderRules';
import { triggerHaptic } from '../../utils/haptics';
import type { ActionStore } from './store';

/** Criação e edição da OS: abrir, serviços e fotos. */
export function useOrderEditActions(store: ActionStore) {
  const { showToast, actor, permissions, syncStatus, markOfflineChange, clients, ordersRef, mutateOrders, mutateOrder, denyUnless } = store;

  const createOrder = useCallback(
    (orderData: Partial<Order>, clientId: string, instrumentId: string) => {
      triggerHaptic();
      const nextNumber = Math.max(...ordersRef.current.map((o) => o.orderNumber), 1040) + 1;
      const client = clients.find((c) => c.id === clientId);
      const tokenInitials = client ? client.name.split(' ').map((n) => n[0]).join('').slice(0, 2) : 'OS';
      const clientTrackingToken = `${tokenInitials}-${nextNumber}-${Math.floor(10 + Math.random() * 90)}`;

      const services = orderData.services || [];
      const totals = computeOrderTotals(services);
      const totalAmount = totals.grandTotal;

      const newOrder: Order = {
        id: 'ord-' + nextNumber,
        orderNumber: nextNumber,
        clientId,
        instrumentId,
        status: (orderData.status as OrderStatus) || 'recebido',
        priority: orderData.priority || 'normal',
        reportedIssue: orderData.reportedIssue || 'Revisão e regulagem geral',
        diagnosisNotes: orderData.diagnosisNotes || '',
        entryDate: todayDate(),
        estimatedDeliveryDate:
          orderData.estimatedDeliveryDate ||
          addDays(5),
        services,
        quote: {
          id: 'qt-' + nextNumber,
          orderId: 'ord-' + nextNumber,
          ...totals,
          status: 'pendente',
          paymentTerms: DEFAULT_PAYMENT_TERMS,
        },
        photos: orderData.photos || [],
        timeline: [
          {
            id: newId('tl'),
            timestamp: nowTimestamp(),
            type: 'status_change',
            title: 'Ordem de Serviço Aberta',
            description: `OS #${nextNumber} criada na recepção com previsão de 5 dias úteis.`,
            user: actor,
          },
        ],
        technicianNotes: orderData.technicianNotes || '',
        totalAmount,
        paidAmount: 0,
        clientTrackingToken,
      };

      mutateOrders((prev) => [newOrder, ...prev]);

      if (syncStatus === 'offline') {
        markOfflineChange();
      }

      showToast({
        title: `OS #${nextNumber} aberta com sucesso!`,
        description: 'Pronta para diagnóstico e envio de link ao cliente.',
        type: 'success',
      });

      return newOrder;
    },
    [clients, actor, syncStatus, showToast, mutateOrders, ordersRef, markOfflineChange]
  );

  const addServiceItem = useCallback(
    (orderId: string, serviceData: Omit<ServiceItem, 'id'>) => {
      if (!denyUnless(permissions.canModifyPricingAndParts, 'Alterar serviços e preços')) return;
      const newService: ServiceItem = {
        ...serviceData,
        id: newId('srv'),
      };

      mutateOrder(orderId, (order) => {
        const updatedServices = [...order.services, newService];
        // totalAmount é sempre o total já com desconto (antes ignorava o desconto).
        const totals = computeOrderTotals(updatedServices, order.quote?.discount ?? 0);

        return {
          ...order,
          services: updatedServices,
          totalAmount: totals.grandTotal,
          quote: order.quote ? { ...order.quote, ...totals } : order.quote,
        };
      });
    },
    [denyUnless, permissions.canModifyPricingAndParts, mutateOrder]
  );

  const toggleServiceDone = useCallback(
    (orderId: string, serviceId: string) => {
      triggerHaptic();
      mutateOrder(orderId, (order) => ({
        ...order,
        services: order.services.map((s) => (s.id === serviceId ? { ...s, done: !s.done } : s)),
      }));
    },
    [mutateOrder]
  );

  const addOrderPhoto = useCallback(
    (orderId: string, photoData: Omit<Photo, 'id' | 'timestamp'>) => {
      const newPhoto: Photo = {
        ...photoData,
        id: newId('ph'),
        timestamp: nowTimestamp(),
      };

      mutateOrder(orderId, (order) => ({
        ...order,
        photos: [newPhoto, ...order.photos],
        timeline: [
          {
            id: newId('tl'),
            timestamp: newPhoto.timestamp,
            type: 'photo_added',
            title: `Nova foto adicionada: ${newPhoto.tag}`,
            description: newPhoto.caption,
            user: actor,
          },
          ...order.timeline,
        ],
      }));

      showToast({
        title: 'Foto registrada com sucesso',
        description: 'Disponível na galeria e no portal do cliente.',
        type: 'success',
      });
    },
    [actor, showToast, mutateOrder]
  );

  return { createOrder, addServiceItem, toggleServiceDone, addOrderPhoto };
}
