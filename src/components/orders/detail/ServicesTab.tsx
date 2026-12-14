import React, { useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import type { Order, UserRole } from '../../../types';
import { formatBRL } from '../../../utils/format';
import { triggerHaptic } from '../../../utils/haptics';
import { useToast } from '../../../context/ToastContext';
import { useData } from '../../../context/DataContext';
import { TextField } from '../../ui/Field';

interface ServicesTabProps {
  order: Order;
  currentRole: UserRole;
}

/** Aba Serviços: defeito, diagnóstico e checklist (só o luthier marca e adiciona serviços). */
export const ServicesTab: React.FC<ServicesTabProps> = ({ order, currentRole }) => {
  const { showToast } = useToast();
  const { addServiceItem, toggleServiceDone } = useData();
  const [isAddingService, setIsAddingService] = useState(false);
  const [newServiceTitle, setNewServiceTitle] = useState('');
  const [newServiceLabor, setNewServiceLabor] = useState('120');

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

  return (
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
  );
};
