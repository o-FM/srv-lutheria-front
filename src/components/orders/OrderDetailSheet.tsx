import { IconButton } from '../ui/IconButton';
import React, { useState, useEffect } from 'react';
import { portalUrl } from '../../config/workshop';
import { STATUS_FLOW, STATUS_LABEL, STATUS_SHORT_LABEL } from '../../domain/orderStatus';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { X, MessageCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import { useConfirm } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { openWhatsApp } from '../../utils/whatsapp';
import { ServicesTab } from './detail/ServicesTab';
import { PhotosTab } from './detail/PhotosTab';
import { QuoteTab } from './detail/QuoteTab';
import { TimelineTab } from './detail/TimelineTab';
import { ActionBar } from './detail/ActionBar';

const STATUS_STEPS: { status: OrderStatus; label: string }[] = STATUS_FLOW.map((status) => ({
  status,
  label: STATUS_SHORT_LABEL[status],
}));

const SHEET_TITLE_ID = 'order-sheet-title';

/** Sempre montado: o `<dialog>` precisa existir ao fechar para devolver o foco. */
export const OrderDetailSheet: React.FC = () => {
  const { activeOrderId, setActiveOrderId } = useUi();
  const { orders } = useData();
  const order = activeOrderId ? orders.find((o) => o.id === activeOrderId) : undefined;

  return (
    <Modal
      open={!!order}
      onClose={() => setActiveOrderId(null)}
      title={order ? `OS #${order.orderNumber}` : 'Ordem de serviço'}
      variant="sheet"
      fullHeight
      hideHeader
      labelledById={SHEET_TITLE_ID}
    >
      {order && <OrderDetailContent key={order.id} order={order} />}
    </Modal>
  );
};

const OrderDetailContent: React.FC<{ order: Order }> = ({ order }) => {
  const { showToast } = useToast();
  const { openCamera } = useCamera();
  const { setActiveOrderId, currentRole, orderSheetFocus, setOrderSheetFocus } = useUi();
  const { instrumentById, clientById, advanceOrderStatus, addOrderPhoto, deliverOrder } = useData();
  const [confirm, confirmDialog] = useConfirm();

  const [activeTab, setActiveTab] = useState<'servicos' | 'fotos' | 'orcamento' | 'historico'>('servicos');
  // Cada pedido de "abrir no pagamento" remonta a aba Orçamento (key) com o formulário aberto.
  const [paymentRequest, setPaymentRequest] = useState(0);

  // Entrega bloqueada por saldo (Home, lista ou bancada): abre direto no pagamento.
  useEffect(() => {
    if (orderSheetFocus !== 'pagamento') return;
    setOrderSheetFocus(null);
    // oxlint-disable-next-line react/set-state-in-effect -- consome um pedido único do contexto (abrir direto no pagamento) vindo de outra tela.
    setActiveTab('orcamento');
    setPaymentRequest((n) => n + 1);
  }, [orderSheetFocus, setOrderSheetFocus]);

  const instrument = instrumentById.get(order.instrumentId);
  const client = clientById.get(order.clientId);

  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.status === order.status);

  const handleAddPhoto = () => {
    triggerHaptic();
    const isAtendente = currentRole === 'atendente';
    const tag = isAtendente ? 'entrada' : 'bancada';
    const defaultCaption = isAtendente
      ? 'Foto de entrada / avarias no balcão'
      : 'Foto registrada na bancada';

    openCamera((url, caption, chosenTag) => {
      addOrderPhoto(order.id, {
        url,
        tag: chosenTag,
        caption: caption || defaultCaption,
      });
    }, tag);
  };

  const handleStepClick = async (targetStatus: OrderStatus) => {
    triggerHaptic();
    if (currentRole === 'luthier') {
      // Voltar etapa pede confirmação (toque errado no stepper). Pular é bloqueado pela regra.
      const targetIndex = STATUS_STEPS.findIndex((s) => s.status === targetStatus);
      if (targetIndex < currentStepIndex) {
        const ok = await confirm({
          title: `Voltar para ${STATUS_LABEL[targetStatus]}?`,
          description: `A OS #${order.orderNumber} sai de ${STATUS_LABEL[order.status]} e volta uma etapa. A mudança fica registrada na linha do tempo.`,
          confirmLabel: 'Voltar etapa',
        });
        if (!ok) return;
      }
      advanceOrderStatus(order.id, targetStatus);
      return;
    }

    // Atendente: entrega quando está pronto (com saldo, o pagamento vem antes)
    if (targetStatus === 'entregue' && order.status === 'pronto') {
      deliverOrder(order.id, 'Entregue ao cliente no balcão de recepção');
      return;
    }

    showToast({
      title: 'Etapa Técnica Reservada',
      description: 'Diagnóstico e execução de bancada são exclusivas do Luthier / Dono.',
      type: 'info',
    });
  };

  const handleShareWhatsApp = () => {
    triggerHaptic();
    // Texto puro: openWhatsApp codifica uma única vez.
    const message = `Olá ${client?.name}! Aqui é da Oficina Luthier.\n\nAtualização sobre seu ${instrument?.brand} ${instrument?.model} (OS #${order.orderNumber}):\nStatus atual: *${STATUS_LABEL[order.status].toUpperCase()}*.\n\nAcompanhe fotos e detalhes pelo link do portal:\n${portalUrl(order.clientTrackingToken)}\n\nQualquer dúvida, estamos à disposição na bancada!`;
    if (!openWhatsApp(client?.phone, message)) {
      showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
    }
  };

  return (
    <>
      {confirmDialog}
        {/* Header */}
        <div className="px-4 py-3 bg-canvas/90 border-b border-line-subtle flex items-center justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-black text-amber-700 dark:text-amber-500">
                OS #{order.orderNumber}
              </span>
              <span className="text-xs uppercase font-bold px-2 py-0.5 rounded-full bg-surface-2 text-ink-soft border border-line">
                {order.priority}
              </span>
              {currentRole === 'atendente' ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-800">
                  Recepção · Balcão
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  Bancada & Dono (Admin)
                </span>
              )}
            </div>
            <h2 id={SHEET_TITLE_ID} className="text-base font-bold text-ink-strong truncate mt-0.5">
              {instrument?.brand} {instrument?.model}
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Cliente: {client?.name}
              {client?.phone && (
                <>
                  {' · '}
                  <a
                    href={`tel:${client.phone.replace(/\D/g, '')}`}
                    className="underline decoration-line-strong underline-offset-2 hover:text-amber-800 dark:hover:text-amber-300"
                  >
                    {client.phone}
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <IconButton
              tone="whatsapp"
              icon={MessageCircle}
              label="Conversar com o cliente no WhatsApp"
              onClick={handleShareWhatsApp}
            />
            <IconButton icon={X} label="Fechar" onClick={() => setActiveOrderId(null)} />
          </div>
        </div>

        {/* Status Stepper Scrollable */}
        <div className="px-4 py-2.5 bg-canvas/50 border-b border-line-subtle overflow-x-auto">
          <div className="flex items-center gap-2 min-w-max">
            {STATUS_STEPS.map((step, idx) => {
              const isPast = idx < currentStepIndex;
              const isCurrent = idx === currentStepIndex;
              return (
                <div key={step.status} className="flex items-center gap-1.5">
                  <button aria-current={isCurrent ? 'step' : undefined}
                    type="button"
                    onClick={() => handleStepClick(step.status)}
                    className={`flex items-center gap-1.5 min-h-11 px-3 rounded-lg text-xs font-semibold transition-all ${
                      isCurrent
                        ? 'bg-amber-600 text-stone-950 shadow-md'
                        : isPast
                        ? 'bg-surface-2 text-ink-muted hover:text-ink'
                        : 'bg-surface/60 text-ink-muted'
                    }`}
                  >
                    {isPast && <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />}
                    <span>{step.label}</span>
                  </button>
                  {idx < STATUS_STEPS.length - 1 && (
                    <ChevronRight className="w-3 h-3 text-stone-700 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Tabs Segmented Control */}
        <div role="tablist" aria-label="Seções da OS" className="px-4 pt-2 pb-1 bg-surface border-b border-line-subtle flex gap-1">
          {([
            { id: 'servicos', label: 'Serviços' },
            { id: 'fotos', label: `Fotos (${order.photos.length})` },
            { id: 'orcamento', label: 'Orçamento' },
            { id: 'historico', label: 'Linha do Tempo' },
          ] as const).map((tab) => (
            <button role="tab"
 aria-selected={activeTab === tab.id}
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic();
                setActiveTab(tab.id);
                setPaymentRequest(0);
              }}
              className={`flex-1 min-h-target text-xs font-semibold rounded-lg transition-colors text-center ${
                activeTab === tab.id
                  ? 'bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800/80 shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: SERVIÇOS & CHECKLIST */}
          {activeTab === 'servicos' && (
            <ServicesTab order={order} currentRole={currentRole} />
          )}

          {/* TAB 2: FOTOS */}
          {activeTab === 'fotos' && (
            <PhotosTab order={order} onAddPhoto={handleAddPhoto} />
          )}

          {/* TAB 3: ORÇAMENTO & PAGAMENTOS */}
          {activeTab === 'orcamento' && (
            <QuoteTab
              key={paymentRequest}
              order={order}
              client={client}
              instrument={instrument}
              onShareWhatsApp={handleShareWhatsApp}
              openPaymentOnMount={paymentRequest > 0}
            />
          )}

          {/* TAB 4: HISTÓRICO & LINHA DO TEMPO */}
          {activeTab === 'historico' && (
            <TimelineTab order={order} />
          )}
        </div>

        {/* Sticky Thumb-Zone Action Bar */}
        <ActionBar
          order={order}
          currentRole={currentRole}
          nextStepLabel={STATUS_STEPS[currentStepIndex + 1]?.label}
          onAddPhoto={handleAddPhoto}
          onShareWhatsApp={handleShareWhatsApp}
        />
    </>
  );
};
