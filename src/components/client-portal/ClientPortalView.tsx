import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { TextAreaField } from '../ui/Field';
import { useConfirm } from '../ui/ConfirmDialog';
import { WORKSHOP_WHATSAPP } from '../../config/workshop';
import { formatBRL } from '../../utils/format';
import { PHOTO_TAG_LABEL, STATUS_FLOW, STATUS_SHORT_LABEL } from '../../domain/orderStatus';
import { StatusBadge } from '../ui/StatusBadge';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  Guitar,
  Clock,
  CheckCircle2,
  Camera,
  MessageCircle,
  ThumbsUp,
  AlertCircle,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { OrderStatus } from '../../types';
import { canApproveQuote } from '../../domain/orderRules';
import { computeOrderTotals, servicePartsTotal } from '../../domain/totals';
import { openWhatsApp } from '../../utils/whatsapp';

// WhatsApp da oficina (sem o 55). Vai para src/config/workshop.ts na tarefa 2.x.

/** Descrição de cada etapa na linguagem do cliente. */
const PORTAL_STEP_DESC: Record<OrderStatus, string> = {
  recebido: 'Chegada na oficina',
  diagnostico: 'Análise na bancada',
  orcamento: 'Orçamento sendo preparado',
  aguardando_aprovacao: 'Aguardando sua aprovação',
  em_execucao: 'Serviços em andamento',
  pronto: 'Disponível para retirada',
  entregue: 'Instrumento entregue',
  cancelado: 'Ordem de serviço cancelada',
};

export const ClientPortalView: React.FC = () => {
  const { user, requestReauthentication } = useAuth();
  const {
    orders,
    instruments,
    clients,
    approveQuote,
    rejectQuote,
    triggerHaptic,
    showToast,
  } = useApp();

  // Fechado por padrão: só mostra OS do cadastro com o mesmo e-mail do usuário logado.
  // Sem correspondência, nenhuma OS aparece (nunca cai no cadastro de outra pessoa).
  const userEmail = user?.email.trim().toLowerCase() ?? '';
  const currentClient = userEmail
    ? clients.find((c) => c.email.trim().toLowerCase() === userEmail)
    : undefined;

  const clientOrders = currentClient ? orders.filter((o) => o.clientId === currentClient.id) : [];

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    clientOrders[0]?.id || ''
  );

  // Recusa com motivo e confirmação da aprovação (hooks antes de qualquer retorno antecipado).
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const activeOrderId = clientOrders.some((o) => o.id === selectedOrderId)
    ? selectedOrderId
    : clientOrders[0]?.id;

  const order = clientOrders.find((o) => o.id === activeOrderId) || clientOrders[0];
  const instrument = instruments.find((i) => i.id === order?.instrumentId);
  const client = currentClient;

  if (!currentClient) {
    return (
      <div role="status" className="p-8 text-center text-ink-soft space-y-2">
        <p className="font-semibold text-ink-strong">Conta ainda não vinculada</p>
        <p className="text-sm">
          Sua conta ainda não está vinculada a um cadastro de cliente. Fale com a oficina.
        </p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-8 text-center text-ink-muted">
        Nenhum instrumento em ordem de serviço no momento.
      </div>
    );
  }

  // Todas as etapas do fluxo (antes faltavam Orçamento e Entregue, e uma OS em
  // "orcamento" ficava sem etapa atual).
  const steps: { status: OrderStatus; label: string; desc: string }[] = STATUS_FLOW.map((status) => ({
    status,
    label: STATUS_SHORT_LABEL[status],
    desc: PORTAL_STEP_DESC[status],
  }));

  // Ações só com orçamento pendente (depois de recusado, a oficina reabre a negociação).
  const isQuotePending = canApproveQuote(order) && order.quote?.status === 'pendente';

  const currentStepIdx = steps.findIndex((s) => s.status === order.status);
  const quoteTotals = computeOrderTotals(order.services, order.quote?.discount ?? 0);

  const handleApprove = async () => {
    triggerHaptic();
    const ok = await confirm({
      title: 'Aprovar o orçamento?',
      description: `Total de ${formatBRL(quoteTotals.grandTotal)} para a OS #${order.orderNumber}. Os serviços começam na bancada após a aprovação.`,
      confirmLabel: 'Aprovar',
      tone: 'success',
    });
    if (ok) approveQuote(order.id);
  };

  const closeReject = () => {
    setIsRejectOpen(false);
    setRejectReason('');
    setRejectError(null);
  };

  const handleReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      setRejectError('Conte o motivo para a oficina poder ajustar o orçamento.');
      return;
    }
    rejectQuote(order.id, rejectReason.trim());
    closeReject();
  };

  const handleContactWhatsApp = () => {
    triggerHaptic();
    openWhatsApp(
      WORKSHOP_WHATSAPP,
      `Olá luthier! Sou ${client?.name}, sobre a OS #${order.orderNumber} do meu ${instrument?.brand} ${instrument?.model}. Poderiam tirar uma dúvida?`
    );
  };

  return (
    <div className={`space-y-4 max-w-xl mx-auto ${isQuotePending ? 'pb-40' : 'pb-24'}`}>
      {confirmDialog}
      {/* Atalho de demonstração para voltar ao painel: só em desenvolvimento. */}
      {import.meta.env.DEV && (
      <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 flex items-center justify-between text-xs text-amber-900 dark:text-amber-200">
        <span className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          Você está vendo o Portal do Cliente (sem senha)
        </span>
        <button
          type="button"
          onClick={async () => {
            try {
              await requestReauthentication({
                actionType: 'SWITCH_PROFILE',
                targetRole: 'luthier',
                title: 'Acesso Restrito - Luthier Dono',
                description: 'Para retornar ao painel do Luthier, informe as credenciais de acesso da oficina.',
              });
            } catch {
              // Canceled by user
            }
          }}
          className="min-h-target px-3 rounded-lg bg-amber-800 hover:bg-amber-700 text-white font-bold text-[11px] shrink-0 active:scale-95 transition-all"
        >
          Voltar p/ Luthier
        </button>
      </div>
      )}

      {/* Switch between client's own instruments if they have multiple */}
      {clientOrders.length > 1 && (
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
            Meus Instrumentos na Oficina:
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {clientOrders.map((ord) => {
              const inst = instruments.find((i) => i.id === ord.instrumentId);
              const isSelected = ord.id === order.id;
              return (
                <button aria-pressed={isSelected}
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setSelectedOrderId(ord.id);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition-all border ${
                    isSelected
                      ? 'bg-amber-50 dark:bg-amber-950 border-amber-600 text-amber-900 dark:text-amber-200 shadow-md ring-1 ring-amber-500'
                      : 'bg-surface border-line-subtle text-ink-muted hover:text-ink'
                  }`}
                >
                  <span className="font-mono text-amber-700 dark:text-amber-400 font-bold mr-1">OS #{ord.orderNumber}</span>
                  <span>{inst?.brand} {inst?.model}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Instrument Card */}
      <div className="p-5 rounded-3xl bg-surface border border-line-subtle shadow-2xl space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
              CÓDIGO DE ACOMPANHAMENTO: {order.clientTrackingToken}
            </span>
            <h1 className="text-xl font-black text-ink-strong mt-0.5">
              {instrument?.brand} {instrument?.model}
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Proprietário: <span className="text-ink font-semibold">{client?.name}</span>
            </p>
          </div>
          <StatusBadge status={order.status} className="text-xs px-3 py-1" />
        </div>

        {/* Estimated Date */}
        <div className="p-3 rounded-2xl bg-canvas/80 border border-line-subtle flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-ink-soft">
            <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            <span>Previsão de Entrega:</span>
          </div>
          <span className="font-bold text-ink-strong font-mono">
            {order.estimatedDeliveryDate}
          </span>
        </div>

        {/* Status Timeline */}
        <div className="space-y-2 pt-2">
          <h3 id="portal-progress" className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
            Progresso do Instrumento na Oficina
          </h3>
          <ol
            aria-labelledby="portal-progress"
            className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-2"
          >
            {steps.map((st, idx) => {
              const isDone = idx < currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <li
                  key={st.status}
                  aria-current={isCurrent ? 'step' : undefined}
                  className="flex items-start gap-3 relative"
                >
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 z-10 text-[10px] font-bold ${
                      isDone
                        ? 'bg-emerald-700 border-emerald-500 text-white'
                        : isCurrent
                        ? 'bg-amber-600 border-amber-500 text-stone-950'
                        : 'bg-surface border-line text-ink-muted'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                  </div>
                  <div>
                    <p
                      className={`text-xs font-bold ${
                        isCurrent ? 'text-amber-700 dark:text-amber-400' : isDone ? 'text-ink' : 'text-ink-muted'
                      }`}
                    >
                      {st.label}
                      {isDone && <span className="sr-only"> (concluído)</span>}
                    </p>
                    <p className="text-[11px] text-ink-muted">{st.desc}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Orçamento pendente: detalhamento aqui e ações fixas no rodapé da tela. */}
      {isQuotePending && (
        <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-950/80 via-surface to-canvas border-2 border-amber-600 shadow-2xl space-y-4 animate-in fade-in">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            <h3 className="font-black text-sm text-ink-strong uppercase tracking-tight">
              Aprovação de Orçamento Pendente
            </h3>
          </div>
          <p className="text-xs text-ink-soft">
            O diagnóstico técnico da bancada foi concluído. Confira os serviços recomendados e autorize em 1 toque:
          </p>

          <div className="p-3 rounded-2xl bg-canvas border border-line-subtle space-y-2 text-xs">
            {/* Mão de obra + peças por serviço: a soma bate com o total (antes só mostrava a mão de obra) */}
            {order.services.map((s) => (
              <div key={s.id} className="flex justify-between text-ink-soft">
                <span className="truncate pr-2">• {s.title}</span>
                <span className="font-semibold text-ink-strong">
                  {formatBRL((s.laborPrice + servicePartsTotal(s)))}
                </span>
              </div>
            ))}
            {quoteTotals.discount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Desconto:</span>
                <span>- {formatBRL(quoteTotals.discount)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-line-subtle flex justify-between font-black text-sm text-ink-strong">
              <span>Total Orçado:</span>
              <span className="text-amber-700 dark:text-amber-400 font-mono">
                {formatBRL(quoteTotals.grandTotal)}
              </span>
            </div>
          </div>

          {/* Aprovar/Recusar fixos no rodapé enquanto o bloco está na tela (zona do polegar). */}
          <div className="fixed inset-x-0 bottom-0 z-30 pb-safe pt-3 px-4 bg-canvas/95 backdrop-blur-sm border-t border-amber-300 dark:border-amber-800/60">
          <div className="max-w-xl mx-auto flex gap-2">
            <button
              type="button"
              onClick={() => setIsRejectOpen(true)}
              className="min-h-14 px-4 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-sm border border-line-strong"
            >
              Recusar
            </button>
            <button
              type="button"
              onClick={handleApprove}
              className="flex-1 min-h-14 px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-95 transition-all"
            >
              <ThumbsUp className="w-5 h-5" aria-hidden="true" />
              Aprovar {formatBRL(quoteTotals.grandTotal)}
            </button>
          </div>
          </div>
        </div>
      )}

      {order.status === 'aguardando_aprovacao' && order.quote?.status === 'rejeitado' && (
        <div role="status" className="p-4 rounded-2xl bg-surface border border-line text-sm text-ink">
          Você recusou este orçamento. A oficina vai entrar em contato para ajustar os serviços.
        </div>
      )}

      <Modal
        open={isRejectOpen}
        onClose={closeReject}
        title="Recusar orçamento"
        widthClassName="max-w-sm"
        dismissible={false}
      >
        <form noValidate onSubmit={handleReject} className="p-4 space-y-3">
          <TextAreaField
            label="Motivo"
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            error={rejectError}
            placeholder="Ex: Prefiro fazer só a regulagem por enquanto"
            hint="A oficina recebe o motivo e pode ajustar o orçamento com você."
          />
          <div className="flex gap-2">
            <Button tone="ghost" fullWidth onClick={closeReject}>
              Voltar
            </Button>
            <Button tone="danger" type="submit" fullWidth>
              Recusar orçamento
            </Button>
          </div>
        </form>
      </Modal>

      {/* Photos Timeline for Client */}
      {order.photos.length > 0 && (
        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
            Fotos do seu Instrumento na Oficina ({order.photos.length})
          </span>
          <div className="grid grid-cols-2 gap-3">
            {order.photos.map((ph) => (
              <div
                key={ph.id}
                className="rounded-2xl overflow-hidden border border-line-subtle bg-surface space-y-1.5 shadow-md"
              >
                <div className="aspect-square relative overflow-hidden">
                  <img
                    src={ph.url}
                    alt={ph.caption}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-bold uppercase text-amber-300">
                    {PHOTO_TAG_LABEL[ph.tag]}
                  </span>
                </div>
                <div className="p-2.5">
                  <p className="text-xs text-ink line-clamp-2">{ph.caption}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Direct Contact with Workshop */}
      <div className="p-4 rounded-2xl bg-surface border border-line-subtle flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-ink-strong">Dúvidas sobre o reparo?</p>
          <p className="text-[11px] text-ink-muted">Fale direto com o luthier da sua OS.</p>
        </div>
        <button
          type="button"
          onClick={handleContactWhatsApp}
          className="flex items-center gap-1.5 min-h-target px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp da Oficina
        </button>
      </div>
    </div>
  );
};
