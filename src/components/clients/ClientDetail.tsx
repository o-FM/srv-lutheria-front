import React, { useState } from 'react';
import { formatBRL, formatShortDate } from '../../utils/format';
import { INSTRUMENT_TYPE_LABEL } from '../../domain/orderStatus';
import { StatusBadge } from '../ui/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { maskCpf } from '../../utils/cpfValidator';
import { openWhatsApp } from '../../utils/whatsapp';
import {
  Plus,
  Phone,
  MessageCircle,
} from 'lucide-react';
import type { Client } from '../../types';
import { NewInstrumentForm } from './NewInstrumentForm';

interface ClientDetailProps {
  selectedClient: Client;
  setSelectedClientId: (id: string | null) => void;
}

/** Ficha do cliente: contato, instrumentos e histórico de OS. */
export const ClientDetail: React.FC<ClientDetailProps> = ({ selectedClient, setSelectedClientId }) => {
  const { showToast } = useToast();
  const { setActiveOrderId, openNewOrderWizard } = useUi();
  const { instruments, orders } = useData();
  const [isNewInstOpen, setIsNewInstOpen] = useState(false);
  const clientInstruments = instruments.filter((i) => i.clientId === selectedClient.id);
  const clientOrders = orders.filter((o) => o.clientId === selectedClient.id);
  return (
    <div className="space-y-4 animate-in fade-in">
      {/* Top Back Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setSelectedClientId(null)}
          className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1"
        >
          ← Voltar para lista de clientes
        </button>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (!openWhatsApp(selectedClient.phone)) {
                showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
              }
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </button>
          <button
            type="button"
            onClick={() => {
              const clean = selectedClient.phone.replace(/\D/g, '');
              window.location.href = `tel:${clean}`;
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-2 text-ink text-xs font-semibold"
          >
            <Phone className="w-3.5 h-3.5" />
            Ligar
          </button>
        </div>
      </div>

      {/* Profile Card */}
      <div className="p-4 rounded-3xl bg-surface border border-line-subtle shadow-xl space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-canvas border border-line-subtle overflow-hidden flex items-center justify-center text-amber-700 dark:text-amber-500 font-bold text-xl">
              {selectedClient.avatarUrl ? (
                <img
                  loading="lazy"
                  decoding="async"
                  src={selectedClient.avatarUrl}
                  alt={selectedClient.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                selectedClient.name[0]
              )}
            </div>
            <div>
              <h2 className="text-base font-black text-ink-strong">{selectedClient.name}</h2>
              <p className="text-xs text-ink-muted">{selectedClient.email}</p>
              {selectedClient.cpf && (
                <p className="text-[11px] text-ink-muted font-mono mt-0.5">
                  CPF: {maskCpf(selectedClient.cpf)}
                </p>
              )}
            </div>
          </div>
        </div>

        {selectedClient.notes && (
          <div className="p-2.5 rounded-xl bg-canvas/70 border border-line-subtle text-xs text-ink-soft">
            <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block mb-0.5">
              Preferências do Músico:
            </span>
            {selectedClient.notes}
          </div>
        )}
      </div>

      {/* Client Instruments Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Instrumentos Registrados ({clientInstruments.length})
          </span>
          <button
            type="button"
            onClick={() => setIsNewInstOpen(true)}
            className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Instrumento
          </button>
        </div>

        {clientInstruments.map((inst) => (
          <div
            key={inst.id}
            className="p-3.5 rounded-2xl bg-surface border border-line-subtle space-y-2"
          >
            <div className="flex justify-between items-start">
              <div>
                <h4 className="font-bold text-xs text-ink-strong">
                  {inst.brand} {inst.model}
                </h4>
                <p className="text-[11px] text-ink-muted capitalize">
                  {INSTRUMENT_TYPE_LABEL[inst.type]} · {inst.year || 'Ano N/I'} · {inst.finishColor || 'Acabamento Original'}
                </p>
              </div>
              {inst.serialNumber && (
                <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400 bg-canvas px-2 py-0.5 rounded border border-line-subtle">
                  S/N: {inst.serialNumber}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] text-ink-soft pt-1 border-t border-line-subtle">
              <div>
                <span className="text-ink-muted">Calibre:</span> {inst.stringsGauge || 'Padrão'}
              </div>
              <div>
                <span className="text-ink-muted">Afinação:</span> {inst.tuningPreference || 'E Standard'}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Client OS History Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Histórico de Serviços ({clientOrders.length})
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic();
              openNewOrderWizard(selectedClient.id);
            }}
            className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Abrir Nova OS
          </button>
        </div>

        {clientOrders.map((ord) => (
          <button type="button"
            key={ord.id}
            onClick={() => {
              triggerHaptic();
              setActiveOrderId(ord.id);
            }}
            className="w-full text-left p-3 rounded-xl bg-surface border border-line-subtle hover:border-amber-600/60 cursor-pointer flex items-center justify-between"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                  OS #{ord.orderNumber}
                </span>
                <span className="text-xs text-ink-strong font-semibold">
                  {ord.reportedIssue}
                </span>
              </div>
              <p className="text-[11px] text-ink-muted mt-0.5">
                Entrada: {formatShortDate(ord.entryDate)} · Total: {formatBRL(ord.totalAmount)}
              </p>
            </div>
            <StatusBadge status={ord.status} className="shrink-0" />
          </button>
        ))}
      </div>

      <NewInstrumentForm
        open={isNewInstOpen}
        onClose={() => setIsNewInstOpen(false)}
        selectedClientId={selectedClient.id}
      />
    </div>
  );
};
