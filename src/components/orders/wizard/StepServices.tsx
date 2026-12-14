import React from 'react';
import { formatBRL } from '../../../utils/format';
import { triggerHaptic } from '../../../utils/haptics';
import {
  CheckCircle2,
} from 'lucide-react';
import type { NewOrderWizardState } from './useNewOrderWizard';

/** Passo 3: serviços sugeridos, prazo, prioridade e resumo. */
export const StepServices: React.FC<{ wizard: NewOrderWizardState }> = ({ wizard }) => {
  const { selectedServices, setSelectedServices, estimatedDeliveryDays, setEstimatedDeliveryDays, priority, setPriority, summaryServiceCount, summaryTotal } = wizard;
  return (
    <div className="space-y-4 animate-in fade-in">
      <span className="text-xs font-bold uppercase tracking-wider text-ink-soft block">
        3. Serviços & Prazo de Entrega
      </span>

      {/* Quick Services Checkboxes */}
      <fieldset className="min-w-0 space-y-1.5">
        <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
          Serviços Sugeridos (Selecione os aplicáveis):
        </legend>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {selectedServices.map((svc, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                triggerHaptic();
                setSelectedServices((prev) =>
                  prev.map((s, i) =>
                    i === idx ? { ...s, selected: !s.selected } : s
                  )
                );
              }}
              className={`w-full flex items-center justify-between min-h-target px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                svc.selected
                  ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-100'
                  : 'bg-canvas border-line-subtle text-ink-soft hover:bg-stone-850'
              }`}
            >
              <span className="truncate pr-2 font-medium">{svc.title}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  R$ {svc.laborPrice}
                </span>
                <div
                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                    svc.selected
                      ? 'bg-amber-600 border-amber-500 text-stone-950'
                      : 'border-line-strong'
                  }`}
                >
                  {svc.selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                </div>
              </div>
            </button>
          ))}
        </div>
      </fieldset>

      {/* Delivery Days & Priority */}
      <div className="grid grid-cols-2 gap-3 pt-2">
        <fieldset className="min-w-0">
          <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block mb-1">
            Prazo Estimado
          </legend>
          <div className="flex items-center gap-1">
            {[3, 5, 10].map((days) => (
              <button aria-pressed={estimatedDeliveryDays === days}
                key={days}
                type="button"
                onClick={() => setEstimatedDeliveryDays(days)}
                className={`flex-1 min-h-target text-xs font-semibold rounded-lg border ${
                  estimatedDeliveryDays === days
                    ? 'bg-amber-600 text-stone-950 border-amber-500'
                    : 'bg-surface border-line-subtle text-ink-muted'
                }`}
              >
                {days} dias
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block mb-1">
            Prioridade
          </legend>
          <div className="flex items-center gap-1">
            {(['normal', 'alta', 'urgente'] as const).map((p) => (
              <button aria-pressed={priority === p}
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`flex-1 min-h-target text-xs uppercase font-bold rounded-lg border capitalize ${
                  priority === p
                    ? p === 'urgente'
                      ? 'bg-rose-700 text-white border-rose-500'
                      : 'bg-amber-600 text-stone-950 border-amber-500'
                    : 'bg-surface border-line-subtle text-ink-muted'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Resumo antes de abrir */}
      <div className="p-3 rounded-xl bg-canvas border border-line text-xs space-y-1">
        <p className="text-ink-muted uppercase font-bold tracking-wider text-[11px]">Resumo</p>
        <p className="text-ink">
          {summaryServiceCount} serviço{summaryServiceCount > 1 ? 's' : ''} · prazo de{' '}
          {estimatedDeliveryDays} dias · prioridade {priority}
        </p>
        <p className="text-base font-black text-amber-700 dark:text-amber-400">
          Total estimado: {formatBRL(summaryTotal)}
        </p>
      </div>
    </div>
  );
};
