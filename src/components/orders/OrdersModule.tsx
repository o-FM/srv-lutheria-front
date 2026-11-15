import { IconButton } from '../ui/IconButton';
import React, { useMemo, useState } from 'react';
import { formatBRL, formatShortDate } from '../../utils/format';
import { STATUS_FLOW, STATUS_SHORT_LABEL, countByStatus } from '../../domain/orderStatus';
import type { OrderStatus } from '../../types';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  ClipboardList,
  Guitar,
  Search,
  CheckCircle2,
  Clock,
  ChevronRight,
  MessageCircle,
  Kanban,
  List,
  Plus,
} from 'lucide-react';
import { openWhatsApp } from '../../utils/whatsapp';

export const OrdersModule: React.FC = () => {
  const { showToast } = useToast();
  const { currentRole, setActiveOrderId, openNewOrderWizard } = useUi();
  const { orders, advanceOrderStatus, deliverOrder, clientById, instrumentById } = useData();
  const statusCounts = useMemo(() => countByStatus(orders), [orders]);

  const [statusFilter, setStatusFilter] = useState<string>('todos');
  const [searchFilter, setSearchFilter] = useState('');
  const [viewMode, setViewMode] = useState<'lista' | 'kanban'>('lista');

  const statusOptions: { id: OrderStatus | 'todos'; label: string }[] = [
    { id: 'todos', label: 'Todas' },
    ...STATUS_FLOW.map((status) => ({ id: status, label: STATUS_SHORT_LABEL[status] })),
  ];

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'todos' && o.status !== statusFilter) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      const client = clientById.get(o.clientId);
      const inst = instrumentById.get(o.instrumentId);
      const matchesNum = o.orderNumber.toString().includes(q);
      const matchesClient = client?.name.toLowerCase().includes(q);
      const matchesInst =
        inst?.brand.toLowerCase().includes(q) || inst?.model.toLowerCase().includes(q);
      const matchesIssue = o.reportedIssue.toLowerCase().includes(q);
      return matchesNum || matchesClient || matchesInst || matchesIssue;
    }
    return true;
  });

  return (
    <div className="space-y-4 pb-24 max-w-5xl mx-auto">
      {/* Top Bar with Search & View Mode */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            aria-label="Filtrar OS por número, cliente ou instrumento"
            placeholder="Filtrar por nº de OS, cliente ou instrumento..."
            className="w-full min-h-target pl-9 pr-3 py-2.5 bg-surface border border-line-strong rounded-xl text-base text-ink-strong placeholder-ink-muted focus:outline-none focus:border-amber-500"
          />
        </div>

        <div className="flex items-center gap-2 justify-between sm:justify-end">
          {/* View toggle (List vs Kanban) */}
          <div className="flex items-center bg-surface border border-line-subtle p-0.5 rounded-xl">
            <button aria-pressed={viewMode === 'lista'}
              type="button"
              onClick={() => setViewMode('lista')}
              className={`min-h-11 min-w-11 justify-center px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                viewMode === 'lista'
                  ? 'bg-amber-600 text-stone-950 shadow-sm'
                  : 'text-ink-muted hover:text-white'
              }`}
              title="Visualização em lista corrida"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Lista</span>
            </button>
            <button aria-pressed={viewMode === 'kanban'}
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`min-h-11 min-w-11 justify-center px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-amber-600 text-stone-950 shadow-sm'
                  : 'text-ink-muted hover:text-white'
              }`}
              title="Visualização Kanban por colunas de status"
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNewOrderWizard()}
            className="flex items-center gap-1.5 min-h-target px-4 bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold rounded-xl shadow-md active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            Nova OS
          </button>
        </div>
      </div>

      {/* Filter Horizontal Chips (Zero pill discipline: clean segmented buttons) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {statusOptions.map((opt) => {
          const count =
            opt.id === 'todos'
              ? orders.length
              : statusCounts[opt.id];
          const isActive = statusFilter === opt.id;
          return (
            <button aria-pressed={isActive}
              key={opt.id}
              type="button"
              onClick={() => {
                triggerHaptic();
                setStatusFilter(opt.id);
              }}
              className={`min-h-11 px-3 rounded-xl text-xs font-semibold shrink-0 transition-all border ${
                isActive
                  ? 'bg-amber-50 dark:bg-amber-950 border-amber-600 text-amber-900 dark:text-amber-200 shadow-sm'
                  : 'bg-surface border-line-subtle text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label} <span className="font-mono ml-0.5">({count})</span>
            </button>
          );
        })}
      </div>

      {/* LIST VIEW */}
      {viewMode === 'lista' ? (
        <div className="space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center bg-surface/40 rounded-2xl border border-line-subtle space-y-2">
              <ClipboardList className="w-10 h-10 text-ink-muted mx-auto" />
              <p className="text-sm font-semibold text-ink-soft">Nenhuma OS encontrada</p>
              <p className="text-xs text-ink-muted">Tente ajustar seus filtros ou cadastre uma nova OS.</p>
            </div>
          ) : (
            filteredOrders.map((ord) => {
              const inst = instrumentById.get(ord.instrumentId);
              const client = clientById.get(ord.clientId);
              const doneCount = ord.services.filter((s) => s.done).length;
              const totalCount = ord.services.length;
              const progressPct = totalCount > 0 ? (doneCount / totalCount) * 100 : 0;
              const hasPhoto = ord.photos.length > 0;

              return (
                <div
                  key={ord.id}
                  className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md space-y-3"
                >
                  <button type="button"
                    onClick={() => {
                      triggerHaptic();
                      setActiveOrderId(ord.id);
                    }}
                    className="w-full text-left cursor-pointer flex items-start justify-between gap-3"
                  >
                    {/* Left: Thumbnail & Main info */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-canvas border border-line-subtle overflow-hidden shrink-0 flex items-center justify-center relative">
                        {hasPhoto ? (
                          <img
                            src={ord.photos[0].url}
                            alt="Instrumento"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Guitar className="w-6 h-6 text-ink-muted" aria-hidden="true" />
                        )}
                        <span className="absolute bottom-0 right-0 px-1 py-0.2 bg-black/80 text-[9px] font-mono font-bold text-amber-400">
                          #{ord.orderNumber}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-xs text-ink-strong truncate">
                            {inst?.brand} {inst?.model}
                          </h3>
                          <span className="text-[10px] text-ink-muted">· {client?.name}</span>
                        </div>
                        <p className="text-xs text-ink-soft line-clamp-1 mt-0.5">
                          {ord.reportedIssue}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-ink-muted">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                            Prazo: {formatShortDate(ord.estimatedDeliveryDate)}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-amber-800 dark:text-amber-300 font-semibold">
                            {formatBRL(ord.totalAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Status badge */}
                    <div className="text-right shrink-0">
                      <StatusBadge status={ord.status} />
                    </div>
                  </button>

                  {/* Service Progress Bar */}
                  {totalCount > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-ink-muted">
                        <span>
                          Checklist: {doneCount}/{totalCount} serviços
                        </span>
                        <span>{Math.round(progressPct)}%</span>
                      </div>
                      <div className="w-full bg-canvas h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-amber-500 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Fast Action Buttons on Card */}
                  <div className="pt-2 border-t border-line-subtle flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setActiveOrderId(ord.id);
                      }}
                      className="min-h-target px-4 rounded-lg bg-surface-2 hover:bg-surface-3 text-xs font-semibold text-ink-soft transition-colors"
                    >
                      Ver Detalhes
                    </button>

                    <div className="flex items-center gap-1.5">
                      <IconButton
                        tone="whatsapp"
                        icon={MessageCircle}
                        label={`WhatsApp de ${client?.name ?? 'cliente'} (OS #${ord.orderNumber})`}
                        onClick={() => {
                          if (!openWhatsApp(client?.phone)) {
                            showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
                          }
                        }}
                      />

                      {currentRole === 'luthier' ? (
                        ord.status !== 'entregue' && (
                          <button
                            type="button"
                            onClick={() => advanceOrderStatus(ord.id)}
                            className="flex items-center gap-1 min-h-target px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold shadow-sm active:scale-95 transition-all"
                          >
                            <span>Avançar</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )
                      ) : ord.status === 'pronto' ? (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic();
                            deliverOrder(ord.id, 'Entregue no balcão de atendimento');
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm active:scale-95 transition-all"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Entregar</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* KANBAN BOARD VIEW */
        <div className="flex gap-3 overflow-x-auto pb-4 snap-x">
          {/* Uma coluna por etapa do fluxo (antes faltavam Orçamento e Entregue). */}
          {STATUS_FLOW.map((colStatus) => {
            const colOrders = filteredOrders.filter((o) => o.status === colStatus);
            return (
              <div
                key={colStatus}
                className="w-72 shrink-0 bg-surface/80 border border-line-subtle rounded-2xl p-3 flex flex-col max-h-[75vh] snap-center"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-line-subtle">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 capitalize">
                    {STATUS_SHORT_LABEL[colStatus]}
                  </h4>
                  <span className="text-xs font-mono font-bold bg-surface-2 px-2 py-0.5 rounded-full text-ink-soft">
                    {colOrders.length}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {colOrders.map((ord) => {
                    const inst = instrumentById.get(ord.instrumentId);
                    const client = clientById.get(ord.clientId);
                    return (
                      <button type="button"
                        key={ord.id}
                        onClick={() => {
                          triggerHaptic();
                          setActiveOrderId(ord.id);
                        }}
                        className="w-full text-left block p-3 rounded-xl bg-canvas border border-line-subtle hover:border-amber-600/80 cursor-pointer space-y-2 transition-all shadow-sm"
                      >
                        <div className="flex justify-between items-start">
                          <span className="font-mono text-[10px] font-bold text-amber-700 dark:text-amber-400">
                            OS #{ord.orderNumber}
                          </span>
                          <span className="text-[10px] text-ink-muted">
                            {formatShortDate(ord.estimatedDeliveryDate)}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-ink-strong truncate">
                          {inst?.brand} {inst?.model}
                        </p>
                        <p className="text-[11px] text-ink-muted line-clamp-1">
                          {client?.name} · {ord.reportedIssue}
                        </p>
                        <div className="flex justify-between items-center pt-1 border-t border-stone-900 text-[10px]">
                          <span className="text-amber-700 dark:text-amber-400 font-semibold font-mono">
                            {formatBRL(ord.totalAmount)}
                          </span>
                          <span className="text-ink-muted">
                            {ord.services.filter((s) => s.done).length}/{ord.services.length} feitos
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
