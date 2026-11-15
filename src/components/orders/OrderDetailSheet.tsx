import { IconButton } from '../ui/IconButton';
import React, { useState, useEffect } from 'react';
import { portalUrl } from '../../config/workshop';
import { formatBRL, formatDateTime } from '../../utils/format';
import { STATUS_FLOW, STATUS_LABEL, STATUS_SHORT_LABEL, PAYMENT_METHOD_LABEL } from '../../domain/orderStatus';
import { TextField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  X,
  MessageCircle,
  Camera,
  CheckCircle2,
  Clock,
  Plus,
  ChevronRight,
  Hammer,
} from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import { useConfirm } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { canApproveQuote, remainingBalance } from '../../domain/orderRules';
import { nowTimestamp } from '../../utils/dates';
import { computeOrderTotals } from '../../domain/totals';
import { openWhatsApp } from '../../utils/whatsapp';
import { usePermissions } from '../../hooks/usePermissions';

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
  const { activeOrderId, setActiveOrderId, currentRole, orderSheetFocus, setOrderSheetFocus } = useUi();
  const { orders, instruments, clients, advanceOrderStatus, toggleServiceDone, addServiceItem, addOrderPhoto, approveQuote, recordPayment, deliverOrder } = useData();
  const permissions = usePermissions();
  const [confirm, confirmDialog] = useConfirm();

  const [activeTab, setActiveTab] = useState<'servicos' | 'fotos' | 'orcamento' | 'historico'>('servicos');
  const [isAddingService, setIsAddingService] = useState(false);
  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServiceLabor, setNewServiceLabor] = useState('120');

  // Payment inline modal
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'cartao_credito' | 'dinheiro'>('pix');

  // Entrega bloqueada por saldo (Home, lista ou bancada): abre direto no pagamento.
  useEffect(() => {
    if (orderSheetFocus !== 'pagamento') return;
    setOrderSheetFocus(null);
    const target = orders.find((o) => o.id === activeOrderId);
    // oxlint-disable-next-line react/set-state-in-effect -- consome um pedido único do contexto (abrir direto no pagamento) vindo de outra tela.
    setActiveTab('orcamento');
    setPaymentAmount(target ? remainingBalance(target).toFixed(2) : '');
    setIsPaymentModalOpen(true);
  }, [orderSheetFocus, setOrderSheetFocus, orders, activeOrderId]);

  const instrument = instruments.find((i) => i.id === order.instrumentId);
  const client = clients.find((c) => c.id === order.clientId);

  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.status === order.status);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceTitle.trim()) return;
    triggerHaptic();
    addServiceItem(order.id, {
      title: newServiceTitle.trim(),
      laborPrice: parseFloat(newServiceLabor) || 0,
      done: false,
      partsUsed: [],
    });
    setNewServiceTitle('');
    setIsAddingService(false);
    showToast({
      title: 'Serviço adicionado à OS',
      type: 'success',
    });
  };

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

  const handleSavePayment = () => {
    const val = parseFloat(paymentAmount.replace(',', '.'));
    if (!val || val <= 0) {
      showToast({ title: 'Informe um valor válido', type: 'warning' });
      return;
    }
    if (val > balanceDue) {
      showToast({
        title: 'Valor maior que o saldo',
        description: `Saldo em aberto: ${formatBRL(balanceDue)}.`,
        type: 'warning',
      });
      setPaymentAmount(balanceDue.toFixed(2));
      return;
    }
    recordPayment({
      orderId: order.id,
      clientId: order.clientId,
      orderNumber: order.orderNumber,
      clientName: client?.name || 'Cliente',
      instrumentDescription: `${instrument?.brand} ${instrument?.model}`,
      amount: val,
      method: paymentMethod,
      date: nowTimestamp(),
      status: 'concluido',
    });
    setIsPaymentModalOpen(false);
    setPaymentAmount('');
  };

  const balanceDue = remainingBalance(order);
  const totals = computeOrderTotals(order.services, order.quote?.discount ?? 0);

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
            <div className="space-y-4">
              {/* Defect Overview */}
              <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle space-y-1">
                <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
                  Defeito Relatado / Queixa
                </span>
                <p className="text-xs text-ink font-medium">
                  {order.reportedIssue}
                </p>
                {order.diagnosisNotes && (
                  <div className="pt-2 border-t border-line-subtle mt-2">
                    <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                      Diagnóstico do Luthier:
                    </span>
                    <p className="text-xs text-ink-soft mt-0.5">{order.diagnosisNotes}</p>
                  </div>
                )}
              </div>

              {/* Checklist */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                    Checklist de Serviços ({order.services.filter((s) => s.done).length}/{order.services.length})
                  </span>
                  {currentRole === 'luthier' ? (
                    <button
                      type="button"
                      onClick={() => setIsAddingService(!isAddingService)}
                      className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1 hover:text-amber-800 dark:hover:text-amber-300"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar Serviço
                    </button>
                  ) : (
                    <span className="text-[10px] text-ink-muted font-medium bg-canvas px-2 py-0.5 rounded-md border border-line-subtle">
                      Bancada Luthier
                    </span>
                  )}
                </div>

                {isAddingService && currentRole === 'luthier' && (
                  <form
                    onSubmit={handleAddService}
                    className="p-3 rounded-2xl bg-canvas border border-line-subtle space-y-2"
                  >
                    <TextField
                      label="Descrição do serviço"
                      type="text"
                      // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
                      autoFocus
                      placeholder="Ex: Troca de captador ponte"
                      value={newServiceTitle}
                      onChange={(e) => setNewServiceTitle(e.target.value)}
                    />
                    <div className="flex items-end gap-2">
                      <TextField
                        label="Mão de obra (R$)"
                        className="flex-1"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={newServiceLabor}
                        onChange={(e) => setNewServiceLabor(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="min-h-target px-4 py-2 bg-amber-600 hover:bg-amber-500 text-stone-950 text-sm font-bold rounded-xl"
                      >
                        Salvar
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {order.services.map((service) => (
                    <button type="button"
                      role="checkbox"
                      aria-checked={service.done}
                      key={service.id}
                      onClick={() => {
                        if (currentRole === 'luthier') {
                          toggleServiceDone(order.id, service.id);
                        } else {
                          triggerHaptic();
                          showToast({
                            title: 'Ação de Bancada',
                            description: 'A execução e marcação dos serviços são realizadas pelo Luthier na bancada.',
                            type: 'info',
                          });
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start justify-between gap-3 ${
                        service.done
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 opacity-80'
                          : 'bg-canvas/70 border-line-subtle text-ink hover:border-line'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-semibold leading-snug ${
                            service.done ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {service.title}
                        </p>
                        {service.partsUsed.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {service.partsUsed.map((p, idx) => (
                              <p key={idx} className="text-[10px] text-amber-800 dark:text-amber-400/90 font-mono">
                                • {p.quantity}x {p.stockItemName} (+R$ {p.unitPrice * p.quantity})
                              </p>
                            ))}
                          </div>
                        )}
                        <span className="text-[11px] font-bold text-amber-800 dark:text-amber-500 mt-1 block">
                          Mão de obra: {formatBRL(service.laborPrice)}
                        </span>
                      </div>

                      <div
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                          service.done
                            ? 'bg-emerald-700 border-emerald-500 text-white'
                            : 'border-line-strong bg-surface'
                        }`}
                      >
                        {service.done && <CheckCircle2 className="w-4 h-4 stroke-[3]" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FOTOS */}
          {activeTab === 'fotos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                  Galeria da OS ({order.photos.length} fotos)
                </span>
                <button
                  type="button"
                  onClick={handleAddPhoto}
                  className="flex items-center gap-1.5 min-h-target px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold shadow-md active:scale-95"
                >
                  <Camera className="w-4 h-4" />
                  Nova Foto
                </button>
              </div>

              {order.photos.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-line-subtle text-center space-y-2">
                  <Camera className="w-8 h-8 text-ink-muted mx-auto" />
                  <p className="text-xs text-ink-muted">Nenhuma foto registrada ainda.</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {order.photos.map((ph) => (
                    <div
                      key={ph.id}
                      className="rounded-2xl overflow-hidden border border-line-subtle bg-canvas space-y-1.5"
                    >
                      <div className="aspect-square relative overflow-hidden">
                        <img
                          src={ph.url}
                          alt={ph.caption}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-bold uppercase text-amber-300">
                          {ph.tag}
                        </span>
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-medium text-ink line-clamp-2">
                          {ph.caption}
                        </p>
                        <span className="text-[10px] text-ink-muted block mt-1">
                          {formatDateTime(ph.timestamp)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ORÇAMENTO & PAGAMENTOS */}
          {activeTab === 'orcamento' && (
            <div className="space-y-4">
              {/* Quote Breakdown Card */}
              <div className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Detalhamento Financeiro
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      order.quote?.status === 'aprovado'
                        ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                        : order.quote?.status === 'rejeitado'
                        ? 'bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                        : 'bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    }`}
                  >
                    {order.quote?.status || 'Pendente'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs pt-1 border-t border-line-subtle">
                  {/* Composição de preço (mão de obra, peças, desconto) só para quem precifica.
                      O balcão vê total, pago e saldo, que precisa para cobrar na entrega. */}
                  {permissions.canViewFinancialTotals && (
                  <>
                  <div className="flex justify-between text-ink-soft">
                    <span>Mão de Obra ({order.services.length} serviços):</span>
                    <span className="font-semibold">{formatBRL(totals.laborTotal)}</span>
                  </div>
                  <div className="flex justify-between text-ink-soft">
                    <span>Peças & Insumos Utilizados:</span>
                    <span className="font-semibold">{formatBRL(totals.partsTotal)}</span>
                  </div>
                  {totals.discount > 0 ? (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Desconto Aplicado:</span>
                      <span>- {formatBRL(totals.discount)}</span>
                    </div>
                  ) : null}
                  </>
                  )}
                  <div className="flex justify-between text-base font-bold text-ink-strong pt-2 border-t border-line-subtle">
                    <span>Valor Total da OS:</span>
                    <span className="text-amber-700 dark:text-amber-400 font-mono">
                      {formatBRL(totals.grandTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-ink-muted pt-1">
                    <span>Valor Pago até agora:</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
                      {formatBRL((order.paidAmount || 0))}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span>Saldo Restante:</span>
                    <span className="text-rose-700 dark:text-rose-400 font-mono font-semibold">
                      {formatBRL(balanceDue)}
                    </span>
                  </div>
                </div>

                {/* Quote Action Buttons */}
                <div className="pt-2 border-t border-line-subtle flex gap-2">
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="flex-1 min-h-target px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar Orçamento WhatsApp
                  </button>

                  {permissions.canApproveClientQuote && canApproveQuote(order) && (
                    <button
                      type="button"
                      onClick={() => approveQuote(order.id)}
                      className="py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-1 active:scale-95"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Aprovar
                    </button>
                  )}
                </div>
              </div>

              {/* Payments Section */}
              <div className="p-4 rounded-2xl bg-canvas border border-line-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Pagamentos Registrados
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentAmount(balanceDue > 0 ? balanceDue.toFixed(2) : '');
                      setIsPaymentModalOpen(true);
                    }}
                    className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 font-semibold hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Pagamento
                  </button>
                </div>

                {isPaymentModalOpen && (
                  <div className="p-3 rounded-xl bg-surface border border-line space-y-2.5 animate-in fade-in">
                    <div>
                      <TextField label="Valor (R$)"
                        type="number"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                      />
                    </div>
                    <fieldset className="min-w-0">
                      <legend className="text-[10px] uppercase font-bold text-ink-muted block mb-1">
                        Forma de Pagamento
                      </legend>
                      <div className="grid grid-cols-3 gap-1">
                        {(['pix', 'cartao_credito', 'dinheiro'] as const).map((m) => (
                          <button aria-pressed={paymentMethod === m}
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`py-1.5 text-xs font-semibold rounded-lg capitalize border ${
                              paymentMethod === m
                                ? 'bg-amber-600 text-stone-950 border-amber-500'
                                : 'bg-canvas text-ink-muted border-line-subtle'
                            }`}
                          >
                            {PAYMENT_METHOD_LABEL[m]}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsPaymentModalOpen(false)}
                        className="flex-1 py-2 rounded-lg bg-surface-2 text-xs font-semibold text-ink-soft"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleSavePayment}
                        className="flex-1 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                      >
                        Confirmar Pagamento
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: HISTÓRICO & LINHA DO TEMPO */}
          {activeTab === 'historico' && (
            <div className="space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
                Linha do Tempo de Acontecimentos
              </span>

              <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-2">
                {order.timeline.map((event) => (
                  <div key={event.id} className="flex items-start gap-3 relative">
                    <div className="w-7 h-7 rounded-full bg-surface-2 border-2 border-line flex items-center justify-center shrink-0 z-10 text-amber-700 dark:text-amber-400">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 p-3 rounded-xl bg-canvas border border-line-subtle">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-ink-strong">{event.title}</p>
                        <span className="text-[10px] text-ink-muted">{formatDateTime(event.timestamp)}</span>
                      </div>
                      {event.description && (
                        <p className="text-xs text-ink-soft mt-0.5">{event.description}</p>
                      )}
                      <span className="text-[10px] text-amber-800 dark:text-amber-500/90 font-semibold block mt-1">
                        Responsável: {event.user}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Thumb-Zone Action Bar */}
        <div className="p-3 border-t border-line-subtle bg-canvas flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddPhoto}
            className="p-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink"
            title={currentRole === 'atendente' ? 'Tirar foto de entrada / balcão' : 'Tirar foto rápida da bancada'}
          >
            <Camera className="w-5 h-5 text-amber-700 dark:text-amber-400" />
          </button>

          {currentRole === 'luthier' ? (
            <button
              type="button"
              onClick={() => advanceOrderStatus(order.id)}
              className="flex-1 min-h-14 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-950/60 active:scale-95 transition-all"
            >
              <span>AVANÇAR STATUS ({STATUS_STEPS[currentStepIndex + 1]?.label || 'CONCLUÍDO'})</span>
              <ChevronRight className="w-4 h-4 stroke-[3]" />
            </button>
          ) : (
            /* ATENDENTE / RECEPÇÃO: Foco em Entrada e Entrega */
            order.status === 'pronto' ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  deliverOrder(order.id, 'Entregue ao cliente no balcão de recepção');
                }}
                className="flex-1 min-h-14 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/80 active:scale-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>REGISTRAR ENTREGA AO CLIENTE</span>
              </button>
            ) : order.status === 'entregue' ? (
              <div className="flex-1 py-3 px-4 rounded-xl bg-surface border border-line-subtle text-ink-muted text-xs font-bold flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>INSTRUMENTO JÁ ENTREGUE AO CLIENTE</span>
              </div>
            ) : order.status === 'recebido' ? (
              <div className="flex-1 flex gap-2">
                <div className="flex-1 py-3 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 truncate">
                  <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="truncate">ENTRADA REGISTRADA · BANCADA PENDENTE</span>
                </div>
                <IconButton
                  tone="whatsapp"
                  icon={MessageCircle}
                  label="Avisar cliente pelo WhatsApp"
                  onClick={handleShareWhatsApp}
                />
              </div>
            ) : order.status === 'aguardando_aprovacao' ? (
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="flex-1 min-h-14 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/60 active:scale-95 transition-all"
              >
                <MessageCircle className="w-4 h-4" />
                <span>NOTIFICAR ORÇAMENTO VIA WHATSAPP</span>
              </button>
            ) : (
              <div className="flex-1 flex gap-2">
                <div className="flex-1 py-3 px-3 rounded-xl bg-surface border border-line-subtle text-ink-muted text-[11px] font-bold flex items-center justify-center gap-1.5 truncate">
                  <Hammer className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                  <span className="truncate">EM ANDAMENTO NA BANCADA (LUTHIER)</span>
                </div>
                <IconButton
                  tone="whatsapp"
                  icon={MessageCircle}
                  label="Atualizar cliente pelo WhatsApp"
                  onClick={handleShareWhatsApp}
                />
              </div>
            )
          )}
        </div>
    </>
  );
};
