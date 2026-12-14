import { IconButton } from '../ui/IconButton';
import React, { useMemo } from 'react';
import { useToast } from '../../context/ToastContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { openWhatsApp } from '../../utils/whatsapp';
import {
  Phone,
  MessageCircle,
  ChevronRight,
} from 'lucide-react';
import type { Client } from '../../types';

/** Conta itens por cliente uma vez (em vez de filtrar a lista inteira para cada linha). */
function countByClient(items: ReadonlyArray<{ clientId: string }>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item.clientId, (counts.get(item.clientId) ?? 0) + 1);
  return counts;
}

interface ClientListProps {
  filteredClients: Client[];
  setSelectedClientId: (id: string | null) => void;
}

/** Lista de clientes com atalhos de WhatsApp, ligação e ficha. */
export const ClientList: React.FC<ClientListProps> = ({ filteredClients, setSelectedClientId }) => {
  const { showToast } = useToast();
  const { instruments, orders } = useData();
  const instrumentCountByClient = useMemo(() => countByClient(instruments), [instruments]);
  const orderCountByClient = useMemo(() => countByClient(orders), [orders]);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
          Clientes Cadastrados ({filteredClients.length})
        </span>
      </div>

      <div className="space-y-2">
        {filteredClients.map((client) => {
          const instCount = instrumentCountByClient.get(client.id) ?? 0;
          const osCount = orderCountByClient.get(client.id) ?? 0;

          return (
            <div
              key={client.id}
              className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md flex items-center justify-between gap-3"
            >
              <button type="button"
                onClick={() => {
                  triggerHaptic();
                  setSelectedClientId(client.id);
                }}
                className="w-full text-left flex items-center gap-3 min-w-0 cursor-pointer flex-1"
              >
                <div className="w-11 h-11 rounded-full bg-canvas border border-line-subtle overflow-hidden flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-500 font-bold">
                  {client.avatarUrl ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={client.avatarUrl}
                      alt={client.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    client.name[0]
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="font-bold text-xs text-ink-strong truncate">{client.name}</h3>
                  <p className="text-[11px] text-ink-muted truncate mt-0.5">
                    {client.phone} · {client.address || 'São Paulo'}
                  </p>
                  <p className="text-[10px] text-amber-700 dark:text-amber-400/90 font-medium mt-0.5">
                    {instCount} instrumento(s) · {osCount} OS no histórico
                  </p>
                </div>
              </button>

              {/* 1-Touch WhatsApp & Call Quick Actions */}
              <div className="flex items-center gap-2 shrink-0">
                <IconButton
                  tone="whatsapp"
                  icon={MessageCircle}
                  label={`WhatsApp de ${client.name}`}
                  onClick={() => {
                    if (!openWhatsApp(client.phone)) {
                      showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
                    }
                  }}
                />
                <IconButton
                  tone="ghost"
                  icon={Phone}
                  label={`Ligar para ${client.name}`}
                  onClick={() => {
                    const clean = client.phone.replace(/\D/g, '');
                    window.location.href = `tel:${clean}`;
                  }}
                />
                <IconButton
                  icon={ChevronRight}
                  label={`Abrir ficha de ${client.name}`}
                  onClick={() => {
                    triggerHaptic();
                    setSelectedClientId(client.id);
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
