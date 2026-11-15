import React, { useState } from 'react';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { matchesCpfQuery } from '../../utils/cpfValidator';
import { Search, Plus } from 'lucide-react';
import { ClientList } from './ClientList';
import { ClientDetail } from './ClientDetail';
import { NewClientForm } from './NewClientForm';

export const ClientsModule: React.FC = () => {
  // A ficha aberta vem do contexto: a busca global consegue abrir um cliente.
  const { activeClientId: selectedClientId, setActiveClientId: setSelectedClientId } = useUi();
  const { clients } = useData();

  const [search, setSearch] = useState('');

  // New Client Form
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);


  const filteredClients = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      matchesCpfQuery(c.cpf, q)
    );
  });

  const selectedClient = clients.find((c) => c.id === selectedClientId);


  return (
    <div className="space-y-4 pb-24 max-w-4xl mx-auto">
      {/* Header with Search and New Client */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar cliente por nome, telefone ou CPF"
            placeholder="Buscar por nome, telefone ou CPF..."
            className="w-full min-h-target pl-9 pr-3 py-2.5 bg-surface border border-line-strong rounded-xl text-base text-ink-strong placeholder-ink-muted focus:outline-none focus:border-amber-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setIsNewClientOpen(true)}
          className="flex items-center justify-center gap-1.5 min-h-target px-4 bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold rounded-xl shadow-md active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Cliente
        </button>
      </div>

      {/* Main Client List or Selected Client View */}
      {!selectedClientId ? (
        <ClientList filteredClients={filteredClients} setSelectedClientId={setSelectedClientId} />
      ) : (
        /* Selected Client Detail Card */
        selectedClient && (
          <ClientDetail selectedClient={selectedClient} setSelectedClientId={setSelectedClientId} />
        )
      )}

      {/* New Client Modal */}
      <NewClientForm
        open={isNewClientOpen}
        onClose={() => setIsNewClientOpen(false)}
        onCreated={setSelectedClientId}
      />
    </div>
  );
};
