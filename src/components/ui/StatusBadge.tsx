import React from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Hammer,
  Inbox,
  PackageCheck,
  Search,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { OrderStatus } from '../../types';
import { STATUS_LABEL, STATUS_SHORT_LABEL } from '../../domain/orderStatus';

interface StatusMeta {
  tone: string;
  icon: LucideIcon;
}

// Tons com texto e fundo nos dois temas (contraste ≥ 4,5:1).
export const STATUS_META: Record<OrderStatus, StatusMeta> = {
  recebido: {
    tone: 'bg-stone-100 text-stone-800 border-stone-300 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700',
    icon: Inbox,
  },
  diagnostico: {
    tone: 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800',
    icon: Search,
  },
  orcamento: {
    tone: 'bg-violet-50 text-violet-800 border-violet-300 dark:bg-violet-950 dark:text-violet-300 dark:border-violet-800',
    icon: FileText,
  },
  aguardando_aprovacao: {
    tone: 'bg-orange-50 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800',
    icon: Clock,
  },
  em_execucao: {
    tone: 'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800',
    icon: Hammer,
  },
  pronto: {
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
    icon: CheckCircle2,
  },
  entregue: {
    tone: 'bg-stone-100 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
    icon: PackageCheck,
  },
  cancelado: {
    tone: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800',
    icon: XCircle,
  },
};

export interface StatusBadgeProps {
  status: OrderStatus;
  /** Rótulo curto ("Aprovação") em vez do longo ("Aguardando aprovação"). */
  short?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, short = false, className = '' }) => {
  const { tone, icon: Icon } = STATUS_META[status];
  const label = short ? STATUS_SHORT_LABEL[status] : STATUS_LABEL[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${tone} ${className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
};
