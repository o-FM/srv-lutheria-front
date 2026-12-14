import React from 'react';
import { TextField } from '../../ui/Field';
import {
  CheckCircle2,
  Plus,
} from 'lucide-react';
import type { NewOrderWizardState } from './useNewOrderWizard';

/** Passo 1: escolher cliente recente/buscado ou cadastrar um novo. */
export const StepClient: React.FC<{ wizard: NewOrderWizardState }> = ({ wizard }) => {
  const { fieldErrors, isAddingNewClient, setIsAddingNewClient, setSelectedInstrumentId, setIsAddingNewInstrument, newClientName, setNewClientName, newClientPhone, handlePhoneChange, clientQuery, setClientQuery, visibleClients, selectedClientId, handleSelectClient } = wizard;
  return (
    <div className="space-y-4 animate-in fade-in">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
          1. Quem é o Músico / Cliente?
        </span>
        <button
          type="button"
          onClick={() => {
            setIsAddingNewClient(!isAddingNewClient);
            setSelectedInstrumentId('');
            setIsAddingNewInstrument(false);
          }}
          className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          {isAddingNewClient ? 'Escolher Existente' : 'Cadastrar Novo'}
        </button>
      </div>

      {isAddingNewClient ? (
        <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle space-y-3">
          <div>
            <TextField label="Nome Completo" error={fieldErrors.clientName}
required
              type="text"
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
              autoFocus
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              placeholder="Ex: João Silva ou Banda Sol"
            />
          </div>
          <div>
            <TextField label="WhatsApp / Celular"
              type="tel"
              value={newClientPhone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="(11) 98765-4321"
            />
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <TextField
            label="Buscar cliente"
            type="search"
            autoComplete="off"
            value={clientQuery}
            onChange={(e) => setClientQuery(e.target.value)}
            placeholder="Nome, telefone ou CPF"
          />
          <p className="text-xs text-ink-muted">
            {clientQuery.trim()
              ? `${visibleClients.length} cliente(s) encontrado(s)`
              : 'Atendidos recentemente:'}
          </p>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {visibleClients.map((cli) => {
              const isSelected = cli.id === selectedClientId;
              return (
                <button aria-pressed={isSelected}
                  key={cli.id}
                  type="button"
                  onClick={() => handleSelectClient(cli.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-100 shadow-md ring-1 ring-amber-500'
                      : 'bg-surface-2/80 border-line/60 text-ink-soft hover:bg-surface-2'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-ink-strong">{cli.name}</p>
                    <p className="text-[11px] text-ink-muted">{cli.phone} · {cli.address || 'São Paulo'}</p>
                  </div>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
