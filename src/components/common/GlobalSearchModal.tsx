import { IconButton } from '../ui/IconButton';
import React, { useState, useMemo } from 'react';
import { formatBRL } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { matchesCpfQuery } from '../../utils/cpfValidator';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import {
  Search,
  X,
  History,
  ClipboardList,
  Users,
  Guitar,
  Package,
  ArrowRight,
} from 'lucide-react';

const SEARCH_DEBOUNCE_MS = 200;

export const GlobalSearchModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen, currentRole, recentSearches, addRecentSearch, clearRecentSearches, setActiveOrderId, setActiveClientId, setActiveTab } = useUi();
  const { clients, instruments, orders, stock, clientById, instrumentById } = useData();

  const [term, setTerm] = useState('');
  // Filtra só depois de uma pausa na digitação (listas grandes não travam a cada tecla).
  const debouncedTerm = useDebouncedValue(term, SEARCH_DEBOUNCE_MS);

  const searchResults = useMemo(() => {
    const q = debouncedTerm.trim().toLowerCase();
    if (!q) return null;

    const matchedOrders = orders.filter((o) => {
      const client = clientById.get(o.clientId);
      const inst = instrumentById.get(o.instrumentId);
      return (
        o.orderNumber.toString().includes(q) ||
        o.reportedIssue.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        client?.name.toLowerCase().includes(q) ||
        inst?.brand.toLowerCase().includes(q) ||
        inst?.model.toLowerCase().includes(q)
      );
    });

    const matchedClients = clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        matchesCpfQuery(c.cpf, q)
    );

    const matchedInstruments = instruments.filter(
      (i) =>
        i.brand.toLowerCase().includes(q) ||
        i.model.toLowerCase().includes(q) ||
        (i.serialNumber && i.serialNumber.toLowerCase().includes(q))
    );

    // Stock items are exclusive to Luthier/Admin (hidden from reception)
    const matchedStock =
      currentRole === 'luthier'
        ? stock.filter(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.sku.toLowerCase().includes(q) ||
              s.barcode.includes(q)
          )
        : [];

    return {
      orders: matchedOrders,
      clients: matchedClients,
      instruments: matchedInstruments,
      stock: matchedStock,
      totalCount:
        matchedOrders.length +
        matchedClients.length +
        matchedInstruments.length +
        matchedStock.length,
    };
  }, [debouncedTerm, orders, clients, instruments, stock, currentRole, clientById, instrumentById]);

  const handleSelectOrder = (orderId: string) => {
    triggerHaptic();
    addRecentSearch(term || `OS #${orderId}`);
    setActiveOrderId(orderId);
    setActiveTab('os');
    setIsSearchOpen(false);
  };

  const handleSelectClient = (clientId: string) => {
    triggerHaptic();
    addRecentSearch(term);
    setActiveClientId(clientId);
    setActiveTab('clientes');
    setIsSearchOpen(false);
  };

  const handleSelectStock = () => {
    triggerHaptic();
    addRecentSearch(term);
    setActiveTab('estoque');
    setIsSearchOpen(false);
  };

  return (
    <Modal
      open={isSearchOpen}
      onClose={() => setIsSearchOpen(false)}
      title="Busca global"
      variant="full"
      hideHeader
    >
      {/* Top Search Bar */}
      <div className="p-3 border-b border-line-subtle bg-canvas flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-surface border border-line rounded-xl focus-within:border-amber-500">
          <Search className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
          <input
            type="text"
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Buscar por cliente, OS, instrumento ou peça"
            placeholder="Buscar por cliente, OS, instrumento ou peça..."
            className="w-full bg-transparent text-sm text-ink placeholder-ink-muted focus:outline-none"
          />
          {term && (
            <IconButton icon={X} label="Limpar busca" onClick={() => setTerm('')} />

          )}
        </div>
        <button
          type="button"
          onClick={() => setIsSearchOpen(false)}
          className="px-3 py-2 text-xs font-semibold text-ink-soft hover:text-ink-strong"
        >
          Cancelar
        </button>
      </div>

      {/* Body Results */}
      <div className="flex-1 overflow-y-auto p-4 max-w-xl mx-auto w-full space-y-5">
        {!term ? (
          /* Recent searches */
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-ink-muted font-semibold uppercase tracking-wider">
              <span className="flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                Buscas Recentes
              </span>
              {recentSearches.length > 0 && (
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-ink-muted hover:text-ink-soft normal-case"
                >
                  Limpar
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {recentSearches.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTerm(item)}
                  className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-ink-soft text-xs border border-line/60 transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="mt-8 p-4 rounded-xl bg-surface-2/40 border border-line-subtle text-xs text-ink-muted space-y-1">
              <p className="font-semibold text-ink-soft">Dicas de busca rápida:</p>
              <p>• Digite o número da OS para ir direto ao instrumento (ex: "1042")</p>
              <p>• Digite "cavalete" ou "traste" para ver serviços e peças</p>
              <p>• Digite o nome do músico para ver histórico completo</p>
            </div>
          </div>
        ) : searchResults?.totalCount === 0 ? (
          <div className="text-center py-12 text-ink-muted">
            <p className="text-sm font-semibold">Nenhum resultado encontrado para "{term}"</p>
            <p className="text-xs mt-1">Verifique se digitou o nome ou número correto.</p>
          </div>
        ) : (
          /* Matched Results by Group */
          <div className="space-y-5">
            {/* Orders */}
            {searchResults && searchResults.orders.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5" />
                  Ordens de Serviço ({searchResults.orders.length})
                </span>
                <div className="space-y-1.5">
                  {searchResults.orders.map((order) => {
                    const inst = instrumentById.get(order.instrumentId);
                    const client = clientById.get(order.clientId);
                    return (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => handleSelectOrder(order.id)}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-2/80 hover:bg-surface-2 border border-line/60 text-left transition-colors group"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-ink-strong">
                              OS #{order.orderNumber}
                            </span>
                            <span className="text-xs text-amber-800 dark:text-amber-300 font-semibold truncate">
                              {inst?.brand} {inst?.model}
                            </span>
                          </div>
                          <p className="text-xs text-ink-muted truncate mt-0.5">
                            {client?.name} · {order.reportedIssue}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Clients */}
            {searchResults && searchResults.clients.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Clientes ({searchResults.clients.length})
                </span>
                <div className="space-y-1.5">
                  {searchResults.clients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectClient(c.id)}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-2/80 hover:bg-surface-2 border border-line/60 text-left transition-colors group"
                    >
                      <div>
                        <p className="text-xs font-bold text-ink-strong">{c.name}</p>
                        <p className="text-[11px] text-ink-muted mt-0.5">{c.phone} · {c.address}</p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-amber-700 dark:group-hover:text-amber-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Instruments: o toque abre a ficha do cliente dono */}
            {searchResults && searchResults.instruments.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Guitar className="w-3.5 h-3.5" />
                  Instrumentos ({searchResults.instruments.length})
                </span>
                <div className="space-y-1.5">
                  {searchResults.instruments.map((inst) => {
                    const owner = clientById.get(inst.clientId);
                    return (
                      <button
                        key={inst.id}
                        type="button"
                        onClick={() => handleSelectClient(inst.clientId)}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-2/80 hover:bg-surface-2 border border-line/60 text-left transition-colors group"
                      >
                        <div>
                          <p className="text-xs font-bold text-ink-strong">
                            {inst.brand} {inst.model}
                          </p>
                          <p className="text-[11px] text-ink-muted mt-0.5">
                            {owner?.name ?? 'Cliente não encontrado'}
                            {inst.serialNumber ? ` · Série ${inst.serialNumber}` : ''}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-amber-700 dark:group-hover:text-amber-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stock */}
            {searchResults && searchResults.stock.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  Estoque ({searchResults.stock.length})
                </span>
                <div className="space-y-1.5">
                  {searchResults.stock.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={handleSelectStock}
                      className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-2/80 hover:bg-surface-2 border border-line/60 text-left transition-colors group"
                    >
                      <div>
                        <p className="text-xs font-bold text-ink-strong">{s.name}</p>
                        <p className="text-[11px] text-ink-muted mt-0.5">
                          {s.currentQuantity} {s.unit} disponíveis · {formatBRL(s.salePrice)}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-amber-700 dark:group-hover:text-amber-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
