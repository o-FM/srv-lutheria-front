import { useCallback } from 'react';
import type { Order, OrderStatus } from '../../types';
import { formatBRL } from '../../utils/format';
import { newId } from '../../utils/ids';
import { nowTimestamp, todayDate } from '../../utils/dates';
import { buildPendingQuote, canApproveQuote, canTransition, isPartsDeducted, nextStatus, remainingBalance, revertTransition } from '../../domain/orderRules';
import { triggerHaptic } from '../../utils/haptics';
import { celebrate } from '../../utils/celebrate';
import type { ActionStore } from './store';

const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  recebido: 'Instrumento acolhido na recepção',
  diagnostico: 'Instrumento posicionado na bancada para diagnóstico',
  orcamento: 'Orçamento detalhado elaborado',
  aguardando_aprovacao: 'Orçamento encaminhado para aprovação do cliente',
  em_execucao: 'Mãos à obra! Serviços iniciados na bancada',
  pronto: 'Serviços finalizados, instrumento limpo e pronto para retirada',
  entregue: 'Instrumento entregue ao músico com sucesso',
  cancelado: 'Ordem de serviço cancelada',
};

/** Transições de status da OS: avançar, entregar, aprovar e recusar orçamento. */
export function useOrderStatusActions(store: ActionStore) {
  const { showToast, actor, currentRole, permissions, syncStatus, markOfflineChange, setActiveOrderId, setOrderSheetFocus, ordersRef, mutateOrder, commitOrder, denyUnless, deductParts } = store;

  // Advance Order Status
  const advanceOrderStatus = useCallback(
    (orderId: string, specificStatus?: OrderStatus, note?: string) => {
      triggerHaptic();

      const order = ordersRef.current.find((o) => o.id === orderId);
      if (!order) return;

      const target = specificStatus ?? nextStatus(order.status);
      if (!target) {
        showToast({ title: `OS #${order.orderNumber} já foi finalizada`, type: 'info' });
        return;
      }

      const check = canTransition(order, target, { allowStepBack: currentRole === 'luthier' });
      if (!check.ok) {
        showToast({ title: 'Mudança de status bloqueada', description: check.reason, type: 'warning' });
        return;
      }

      // Entrega com saldo em aberto: primeiro o pagamento (abre a OS no formulário).
      const balance = remainingBalance(order);
      if (target === 'entregue' && balance > 0) {
        showToast({
          title: 'Registre o pagamento antes da entrega',
          description: `Saldo em aberto: ${formatBRL(balance)}.`,
          type: 'warning',
        });
        setActiveOrderId(orderId);
        setOrderSheetFocus('pagamento');
        return;
      }

      const alreadyDeducted = isPartsDeducted(order);
      const deductNow = target === 'em_execucao' && !alreadyDeducted;


      const newTimelineEvent = {
        id: newId('tl'),
        timestamp: nowTimestamp(),
        type: 'status_change' as const,
        title: `Status alterado para ${target.toUpperCase()}`,
        description: note || STATUS_DESCRIPTIONS[target],
        user: actor,
      };

      const updated: Order = {
        ...order,
        status: target,
        completedDate: target === 'pronto' ? todayDate() : order.completedDate,
        deliveredDate: target === 'entregue' ? todayDate() : order.deliveredDate,
        partsDeducted: alreadyDeducted || deductNow,
        quote:
          target === 'aguardando_aprovacao' && !order.quote ? buildPendingQuote(order) : order.quote,
        timeline: [newTimelineEvent, ...order.timeline],
      };
      commitOrder(updated);

      if (deductNow) {
        deductParts(order, `Baixa automática: OS #${order.orderNumber} em execução`);
      }

      if (target === 'pronto' || target === 'entregue') {
        celebrate({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
      }

      // Desfazer só quando a transição não mexeu no estoque.
      const undo = deductNow
        ? {}
        : {
            undoLabel: 'Desfazer',
            undoAction: () => {
              const current = ordersRef.current.find((o) => o.id === orderId);
              const reverted =
                current && revertTransition(current, order, target, newTimelineEvent.id);
              if (!reverted) {
                showToast({
                  title: 'Não foi possível desfazer',
                  description: `A OS #${order.orderNumber} mudou de status depois disso.`,
                  type: 'warning',
                });
                return;
              }
              commitOrder(reverted);
              showToast({
                title: `OS #${order.orderNumber} restaurada`,
                description: `Status voltou para ${order.status}`,
                type: 'info',
              });
            },
          };

      showToast({
        title: `OS #${order.orderNumber} avançou para ${target}`,
        description: deductNow
          ? 'Peças baixadas do estoque. Alteração registrada na linha do tempo.'
          : 'Alteração registrada na linha do tempo.',
        type: 'success',
        ...undo,
      });

      if (syncStatus === 'offline') {
        markOfflineChange();
      }
    },
    [currentRole, actor, showToast, commitOrder, deductParts, syncStatus, markOfflineChange, ordersRef, setActiveOrderId, setOrderSheetFocus]
  );

  const deliverOrder = useCallback(
    (orderId: string, note = 'Entregue ao cliente no balcão') => {
      if (!denyUnless(permissions.canRegisterDelivery, 'Registrar entrega')) return;
      advanceOrderStatus(orderId, 'entregue', note);
    },
    [advanceOrderStatus, denyUnless, permissions.canRegisterDelivery]
  );

  const approveQuote = useCallback(
    (orderId: string) => {
      triggerHaptic();
      if (!permissions.canApproveClientQuote) {
        showToast({
          title: 'Ação não permitida para o seu perfil',
          description: 'A aprovação do orçamento é feita pelo cliente ou pelo Luthier / Dono.',
          type: 'warning',
        });
        return;
      }

      const order = ordersRef.current.find((o) => o.id === orderId);
      if (!order || !order.quote || !canApproveQuote(order)) {
        showToast({
          title: 'Orçamento não pode ser aprovado agora',
          description: 'Só é possível aprovar um orçamento pendente com a OS aguardando aprovação.',
          type: 'warning',
        });
        return;
      }

      const timestamp = nowTimestamp();
      const deductNow = !isPartsDeducted(order);

      const updated: Order = {
        ...order,
        status: 'em_execucao',
        partsDeducted: true,
        quote: { ...order.quote, status: 'aprovado', answeredAt: timestamp },
        timeline: [
          {
            id: newId('tl'),
            timestamp,
            type: 'quote_approved',
            title: 'Orçamento APROVADO pelo cliente',
            description: 'Autorização recebida com sucesso. OS liberada para execução na bancada.',
            user: currentRole === 'cliente' ? `${actor} pelo portal` : actor,
          },
          {
            id: newId('tl-exec'),
            timestamp,
            type: 'status_change',
            title: 'Status: EM EXECUÇÃO',
            description: 'Instrumento pronto para receber os serviços cadastrados.',
            user: 'Sistema Luthieria',
          },
          ...order.timeline,
        ],
      };
      commitOrder(updated);

      if (deductNow) {
        deductParts(order, `Aprovação de orçamento OS #${order.orderNumber}`);
      }

      celebrate({ particleCount: 70, spread: 70, origin: { y: 0.6 } });

      showToast({
        title: 'Orçamento Aprovado!',
        description: 'Status avançado para Em Execução e peças reservadas.',
        type: 'success',
      });
    },
    [commitOrder, deductParts, currentRole, actor, showToast, permissions.canApproveClientQuote, ordersRef]
  );

  const rejectQuote = useCallback(
    (orderId: string, reason: string) => {
      triggerHaptic();
      mutateOrder(orderId, (order) => {
        const timestamp = nowTimestamp();
        return {
          ...order,
          quote: order.quote
            ? {
                ...order.quote,
                status: 'rejeitado',
                answeredAt: timestamp,
                rejectionReason: reason,
              }
            : undefined,
          timeline: [
            {
              id: newId('tl'),
              timestamp,
              type: 'quote_rejected',
              title: 'Orçamento Recusado',
              description: `Motivo: ${reason}`,
              user: currentRole === 'cliente' ? `${actor} pelo portal` : actor,
            },
            ...order.timeline,
          ],
        };
      });

      showToast({
        title: 'Recusa registrada',
        description: 'Você pode reajustar o orçamento com o cliente.',
        type: 'warning',
      });
    },
    [currentRole, actor, showToast, mutateOrder]
  );

  return { advanceOrderStatus, deliverOrder, approveQuote, rejectQuote };
}
