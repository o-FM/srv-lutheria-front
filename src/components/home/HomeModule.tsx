import React, { useMemo, useState } from 'react';
import { countByStatus, isActiveOrder } from '../../domain/orderStatus';
import { byPriority } from '../../domain/insights';
import { formatBRL, formatShortDate } from '../../utils/format';
import { StatusBadge } from '../ui/StatusBadge';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  ClipboardList,
  Guitar,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Package,
  Plus,
  Camera,
  Hammer,
  ChevronRight,
  Users,
  MessageCircle,
} from 'lucide-react';

export const HomeModule: React.FC = () => {
  // Lido uma vez por montagem: chamar new Date() no render deixa o componente impuro.
  const [today] = useState(() => new Date());
  const { currentRole, setActiveTab, setActiveOrderId, openNewOrderWizard, setIsWorkbenchModeOpen } = useUi();
  const { orders, stock, clients, advanceOrderStatus, deliverOrder, instrumentById, clientById } = useData();

  // Metrics
  const activeOrders = useMemo(() => orders.filter(isActiveOrder), [orders]);
  const statusCounts = useMemo(() => countByStatus(orders), [orders]);
  const onBench = statusCounts.em_execucao;
  const pendingApprovals = statusCounts.aguardando_aprovacao;
  const readyForDelivery = statusCounts.pronto;
  const lowStockItems = useMemo(() => stock.filter((s) => s.currentQuantity <= s.minQuantity), [stock]);

  const totalMonthlyBilling = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'pronto' || o.status === 'entregue' || o.paidAmount > 0)
        .reduce((acc, o) => acc + (o.paidAmount || 0), 0),
    [orders]
  );

  // A foto vai para a OS escolhida na bancada (antes ia para a primeira OS ativa da lista).
  const handleQuickPhoto = () => {
    triggerHaptic();
    setIsWorkbenchModeOpen(true);
  };

  return (
    <div className="space-y-4 pb-24 max-w-4xl mx-auto">
      {/* Top Banner / Greeting */}
      <div className="p-4 rounded-3xl bg-gradient-to-br from-surface via-surface to-amber-950/60 border border-line-subtle shadow-xl space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              {currentRole === 'luthier' ? (
                <Hammer className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              ) : (
                <ClipboardList className="w-5 h-5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              )}
              <h1 className="text-base sm:text-lg font-black text-ink-strong tracking-tight">
                {currentRole === 'luthier'
                  ? 'Bancada do Luthier & Gestão (Admin)'
                  : 'Recepção da Oficina & Balcão'}
              </h1>
            </div>
            <p className="text-xs text-ink-soft mt-0.5">
              {currentRole === 'luthier'
                ? `${activeOrders.length} instrumentos em fluxo · Visão completa de bancada, prazos e faturamento`
                : `${activeOrders.length} instrumentos cadastrados · Foco em entrada rápida e entregas de hoje`}
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/80 px-2.5 py-1 rounded-xl border border-amber-300 dark:border-amber-800">
            {today.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}
          </span>
        </div>

        {/* 4 Quick Stat Metric Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <button type="button"
            onClick={() => setActiveTab('os')}
            className="w-full text-left block p-3 rounded-2xl bg-canvas/60 border border-line-subtle cursor-pointer hover:border-amber-500/50 transition-colors"
          >
            <span className="text-[10px] text-ink-muted block font-semibold uppercase">Na Bancada</span>
            <span className="text-xl font-mono font-black text-amber-700 dark:text-amber-400">{onBench}</span>
            <span className="text-[10px] text-ink-muted block">em execução</span>
          </button>

          <button type="button"
            onClick={() => setActiveTab('os')}
            className="w-full text-left block p-3 rounded-2xl bg-canvas/60 border border-line-subtle cursor-pointer hover:border-amber-500/50 transition-colors"
          >
            <span className="text-[10px] text-ink-muted block font-semibold uppercase">Prontos</span>
            <span className="text-xl font-mono font-black text-emerald-700 dark:text-emerald-400">{readyForDelivery}</span>
            <span className="text-[10px] text-ink-muted block">p/ retirada</span>
          </button>

          <button type="button"
            onClick={() => setActiveTab('os')}
            className="w-full text-left block p-3 rounded-2xl bg-canvas/60 border border-line-subtle cursor-pointer hover:border-amber-500/50 transition-colors"
          >
            <span className="text-[10px] text-ink-muted block font-semibold uppercase">Orçamentos</span>
            <span className="text-xl font-mono font-black text-amber-800 dark:text-amber-300">{pendingApprovals}</span>
            <span className="text-[10px] text-ink-muted block">aguardando</span>
          </button>

          {currentRole === 'luthier' ? (
            <button type="button"
              onClick={() => setActiveTab('mais')}
              className="w-full text-left block p-3 rounded-2xl bg-canvas/60 border border-line-subtle cursor-pointer hover:border-amber-500/50 transition-colors"
            >
              <span className="text-[10px] text-ink-muted block font-semibold uppercase">Faturamento</span>
              <span className="text-base sm:text-lg font-mono font-black text-ink">
                {formatBRL(totalMonthlyBilling, { cents: false })}
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block">mês vigente</span>
            </button>
          ) : (
            <button type="button"
              onClick={() => setActiveTab('clientes')}
              className="w-full text-left block p-3 rounded-2xl bg-canvas/60 border border-line-subtle cursor-pointer hover:border-amber-500/50 transition-colors"
            >
              <span className="text-[10px] text-ink-muted block font-semibold uppercase">Clientes</span>
              <span className="text-xl font-mono font-black text-amber-700 dark:text-amber-400">
                {clients.length}
              </span>
              <span className="text-[10px] text-ink-muted block">cadastrados</span>
            </button>
          )}
        </div>
      </div>

      {/* Critical Stock Alert Banner (Only for Luthier/Admin) */}
      {currentRole === 'luthier' && lowStockItems.length > 0 && (
        <button type="button"
          onClick={() => setActiveTab('estoque')}
          className="w-full text-left p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800/80 text-rose-900 dark:text-rose-200 flex items-center justify-between cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/70 transition-colors shadow-sm"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-ink-strong truncate">
                {lowStockItems.length} itens abaixo do estoque mínimo
              </p>
              <p className="text-[11px] text-rose-800 dark:text-rose-300 truncate">
                {lowStockItems.map((i) => i.name).slice(0, 2).join(', ')}...
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
        </button>
      )}

      {/* Thumb-Zone Quick Shortcuts Grid */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
          Ações Rápidas do Dia
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Quick Order Button (Both Luthier and Atendente) */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic();
              openNewOrderWizard();
            }}
            className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 flex flex-col items-start gap-1.5 shadow-md active:scale-95 transition-all text-left"
          >
            <div className="w-8 h-8 rounded-xl bg-black/20 flex items-center justify-center">
              <Plus className="w-5 h-5 stroke-[3]" />
            </div>
            <div>
              <p className="text-xs font-black tracking-tight">NOVA OS</p>
              <span className="text-[10px] font-semibold text-stone-900">&lt; 60 seg c/ foto</span>
            </div>
          </button>

          {currentRole === 'luthier' ? (
            <>
              {/* Quick Photo Button */}
              <button
                type="button"
                onClick={handleQuickPhoto}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Foto da Bancada</p>
                  <span className="text-[10px] text-ink-muted">Antes / depois rápido</span>
                </div>
              </button>

              {/* Workbench Mode */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setIsWorkbenchModeOpen(true);
                }}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                  <Hammer className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Modo Bancada</p>
                  <span className="text-[10px] text-ink-muted">Botões gigantes</span>
                </div>
              </button>

              {/* Stock */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setActiveTab('estoque');
                }}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Peças & Cordas</p>
                  <span className="text-[10px] text-ink-muted">Leitor QR / Estoque</span>
                </div>
              </button>
            </>
          ) : (
            <>
              {/* Atendente: Cadastrar Cliente */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setActiveTab('clientes');
                }}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Cadastrar Cliente</p>
                  <span className="text-[10px] text-ink-muted">Balcão de entrada</span>
                </div>
              </button>

              {/* Atendente: Consultar Entregas */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setActiveTab('os');
                }}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Prontos p/ Retirada</p>
                  <span className="text-[10px] text-ink-muted">{readyForDelivery} aguardando</span>
                </div>
              </button>

              {/* Atendente: Avisos WhatsApp */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setActiveTab('mais');
                }}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-amber-500/50 text-ink-strong flex flex-col items-start gap-1.5 shadow-sm active:scale-95 transition-all text-left"
              >
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold">Avisos no WhatsApp</p>
                  <span className="text-[10px] text-ink-muted">Notificar clientes</span>
                </div>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Priority Instruments for Today */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
            Prioridades & Prazos da Semana ({activeOrders.length})
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('os')}
            className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
          >
            Ver Todas
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {byPriority(activeOrders).slice(0, 4).map((ord) => {
            const inst = instrumentById.get(ord.instrumentId);
            const client = clientById.get(ord.clientId);
            const doneServices = ord.services.filter((s) => s.done).length;

            return (
              <div
                key={ord.id}
                className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md space-y-2.5"
              >
                <button type="button"
                  onClick={() => {
                    triggerHaptic();
                    setActiveOrderId(ord.id);
                  }}
                  className="w-full text-left cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-canvas border border-line-subtle overflow-hidden shrink-0 flex items-center justify-center">
                      {ord.photos[0] ? (
                        <img
                          src={ord.photos[0].url}
                          alt="Foto"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Guitar className="w-5 h-5 text-ink-muted" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                          OS #{ord.orderNumber}
                        </span>
                        <span className="text-xs font-bold text-ink-strong truncate">
                          {inst?.brand} {inst?.model}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted truncate mt-0.5">
                        {client?.name} · {ord.reportedIssue}
                      </p>
                    </div>
                  </div>

                  <StatusBadge status={ord.status} className="shrink-0" />
                </button>

                {/* Footer with 1-touch advance */}
                <div className="pt-2 border-t border-line-subtle/80 flex items-center justify-between text-xs">
                  <span className="text-ink-muted text-[11px] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    Prazo: {formatShortDate(ord.estimatedDeliveryDate)} · {doneServices}/{ord.services.length} serviços
                  </span>

                  {currentRole === 'luthier' ? (
                    <button
                      type="button"
                      onClick={() => advanceOrderStatus(ord.id)}
                      className="min-h-target px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                    >
                      <span>Avançar</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : ord.status === 'pronto' ? (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        deliverOrder(ord.id, 'Entregue no balcão de atendimento');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1 active:scale-95 transition-all shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Entregar</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setActiveOrderId(ord.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-ink font-semibold text-xs flex items-center gap-1 active:scale-95 transition-all"
                    >
                      <span>Detalhes</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
