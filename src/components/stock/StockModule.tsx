import { IconButton } from '../ui/IconButton';
import { useListLimit } from '../../hooks/useListLimit';
import { ShowMoreButton } from '../ui/ShowMoreButton';
import React, { useMemo, useState } from 'react';
import { isLowStock } from '../../domain/insights';
import { formatBRL, formatDateTime } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  Package,
  Search,
  Plus,
  Minus,
  QrCode,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';

export const StockModule: React.FC = () => {
  const { showToast } = useToast();
  const { openBarcodeScanner } = useCamera();
  const { currentRole, setActiveTab: setAppActiveTab } = useUi();
  const { stock, stockMovements, updateStockQuantity } = useData();
  const stockById = useMemo(() => new Map(stock.map((s) => [s.id, s])), [stock]);

  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [showLowOnly, setShowLowOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'itens' | 'historico'>('itens');
  const { visible: visibleMovements, hiddenCount: hiddenMovements, showMore: showMoreMovements } = useListLimit(stockMovements);

  // Strict role check: Stock is exclusive to Luthier/Admin
  if (currentRole !== 'luthier') {
    return (
      <div className="p-8 max-w-md mx-auto text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 flex items-center justify-center mx-auto shadow-xl">
          <Package className="w-8 h-8" />
        </div>
        <h2 className="text-lg font-bold text-ink-strong">Módulo de Estoque Restrito</h2>
        <p className="text-xs text-ink-soft leading-relaxed">
          O controle de peças, madeiras e insumos é de acesso exclusivo do <strong>Luthier / Dono (Admin)</strong>.
          O perfil de Recepção possui acesso a Clientes, OS e Agenda.
        </p>
        <button
          type="button"
          onClick={() => setAppActiveTab('os')}
          className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs shadow-md"
        >
          Voltar para Ordens de Serviço
        </button>
      </div>
    );
  }

  const categories: { id: string; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'pecas', label: 'Peças' },
    { id: 'cordas', label: 'Cordas' },
    { id: 'madeiras', label: 'Madeiras' },
    { id: 'insumos', label: 'Insumos' },
  ];

  const filteredStock = stock.filter((item) => {
    if (categoryFilter !== 'todos' && item.category !== categoryFilter) return false;
    if (showLowOnly && !isLowStock(item)) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.barcode.includes(q)
      );
    }
    return true;
  });

  const lowStockItems = stock.filter((item) => item.currentQuantity <= item.minQuantity);

  const handleScanBarcode = () => {
    triggerHaptic();
    openBarcodeScanner((code) => {
      const matched = stock.find((s) => s.barcode === code);
      if (matched) {
        setSearchTerm(matched.name);
        showToast({
          title: `Item Encontrado: ${matched.name}`,
          description: `Estoque atual: ${matched.currentQuantity} ${matched.unit}`,
          type: 'success',
        });
      } else {
        showToast({
          title: 'Código não cadastrado',
          description: `Código escaneado: ${code}`,
          type: 'warning',
        });
      }
    });
  };

  return (
    <div className="space-y-4 pb-24 max-w-4xl mx-auto">
      {/* Header Search & QR Scanner */}
      <div className="flex items-center gap-2">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Buscar peça, corda, madeira ou SKU"
            placeholder="Buscar peça, corda, madeira ou SKU..."
            className="w-full min-h-target pl-9 pr-3 py-2.5 bg-surface border border-line-strong rounded-xl text-base text-ink-strong placeholder-ink-muted focus:outline-none focus:border-amber-500"
          />
        </div>

        <button
          type="button"
          onClick={handleScanBarcode}
          className="flex items-center gap-1.5 min-h-target px-4 bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold rounded-xl shadow-md active:scale-95 transition-all shrink-0"
          title="Ler Código de Barras / QR Code pela câmera"
        >
          <QrCode className="w-4 h-4" />
          <span className="hidden sm:inline">Escanear</span>
        </button>
      </div>

      {/* Critical Stock Warning Alert */}
      {lowStockItems.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/80 text-rose-900 dark:text-rose-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />
            <div>
              <p className="text-xs font-bold text-ink-strong">
                {lowStockItems.length} produto(s) abaixo do estoque mínimo
              </p>
              <p className="text-[11px] text-rose-800 dark:text-rose-300">
                Necessário repor pedidos com distribuidores musicais.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('todos');
              setSearchTerm('');
              setShowLowOnly(true);
            }}
            className="min-h-target px-2 -mr-2 text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline shrink-0"
          >
            Ver Itens
          </button>
        </div>
      )}

      {/* Category Tabs (Clean Segmented) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => {
          const count =
            cat.id === 'todos'
              ? stock.length
              : stock.filter((s) => s.category === cat.id).length;
          const isActive = categoryFilter === cat.id;

          return (
            <button aria-pressed={isActive}
              key={cat.id}
              type="button"
              onClick={() => {
                triggerHaptic();
                setCategoryFilter(cat.id);
              }}
              className={`min-h-11 px-3 rounded-xl text-xs font-semibold shrink-0 transition-all border ${
                isActive
                  ? 'bg-amber-50 dark:bg-amber-950 border-amber-600 text-amber-900 dark:text-amber-200 shadow-sm'
                  : 'bg-surface border-line-subtle text-ink-muted hover:text-ink'
              }`}
            >
              {cat.label} <span className="font-mono ml-0.5">({count})</span>
            </button>
          );
        })}
      </div>

      {showLowOnly && (
        <button
          type="button"
          aria-pressed="true"
          onClick={() => setShowLowOnly(false)}
          className="min-h-11 px-3 rounded-xl text-xs font-semibold border bg-rose-50 dark:bg-rose-950 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200 flex items-center gap-1.5"
        >
          Só estoque baixo
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="sr-only">(remover filtro)</span>
        </button>
      )}

      {/* View Selector (Itens vs Movimentações) */}
      <div role="tablist" aria-label="Seções do estoque" className="flex gap-1 bg-surface p-1 rounded-xl border border-line-subtle">
        <button role="tab"
 aria-selected={activeTab === 'itens'}
          type="button"
          onClick={() => setActiveTab('itens')}
          className={`flex-1 min-h-target text-xs font-semibold rounded-lg transition-colors ${
            activeTab === 'itens' ? 'bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800' : 'text-ink-muted'
          }`}
        >
          Catálogo de Itens ({filteredStock.length})
        </button>
        <button role="tab"
 aria-selected={activeTab === 'historico'}
          type="button"
          onClick={() => setActiveTab('historico')}
          className={`flex-1 min-h-target text-xs font-semibold rounded-lg transition-colors ${
            activeTab === 'historico'
              ? 'bg-amber-50 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800'
              : 'text-ink-muted'
          }`}
        >
          Histórico de Baixas ({stockMovements.length})
        </button>
      </div>

      {/* Items List */}
      {activeTab === 'itens' ? (
        <div className="space-y-2.5">
          {filteredStock.map((item) => {
            const isLow = item.currentQuantity <= item.minQuantity;

            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-2xl bg-surface border transition-all shadow-md space-y-2 ${
                  isLow ? 'border-rose-300 dark:border-rose-700/80 bg-rose-50 dark:bg-rose-950/20' : 'border-line-subtle'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-ink-strong truncate">
                        {item.name}
                      </span>
                      {isLow && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800 text-[10px] font-bold uppercase shrink-0">
                          Estoque Baixo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      {item.brand} · {item.location} · SKU: <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                      {formatBRL(item.salePrice)}
                    </span>
                    <span className="text-[10px] text-ink-muted block">
                      Custo: {formatBRL(item.costPrice)}
                    </span>
                  </div>
                </div>

                {/* Stock Level & Thumb Touch Stepper */}
                <div className="pt-2 border-t border-line-subtle/80 flex items-center justify-between">
                  <div className="text-xs">
                    <span className="text-ink-muted">Em estoque: </span>
                    <span
                      className={`font-mono font-bold text-sm ${
                        isLow ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {item.currentQuantity} {item.unit}
                    </span>
                    <span className="text-[10px] text-ink-muted ml-1">
                      (mínimo: {item.minQuantity})
                    </span>
                  </div>

                  {/* 48px Touch Steppers */}
                  <div className="flex items-center gap-3">
                    <IconButton
                      tone="ghost"
                      icon={Minus}
                      label={`Dar baixa em 1 ${item.name}`}
                      disabled={item.currentQuantity <= 0}
                      onClick={() =>
                        updateStockQuantity(item.id, -1, 'Ajuste manual rápido na oficina')
                      }
                    />
                    <IconButton
                      tone="primary"
                      icon={Plus}
                      label={`Adicionar 1 ${item.name}`}
                      onClick={() =>
                        updateStockQuantity(item.id, 1, 'Entrada rápida na oficina')
                      }
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Movements Log */
        <div className="space-y-2">
          {visibleMovements.map((mov) => (
            <div
              key={mov.id}
              className="p-3 rounded-xl bg-surface border border-line-subtle flex items-center justify-between"
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  {mov.type === 'entrada' ? (
                    <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <TrendingDown className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
                  )}
                  <p className="text-xs font-bold text-ink-strong truncate">
                    {mov.stockItemName}
                  </p>
                </div>
                <p className="text-[11px] text-ink-muted mt-0.5">{mov.reason}</p>
                <span className="text-[10px] text-ink-muted">{formatDateTime(mov.date)}</span>
              </div>
              <span
                className={`font-mono text-xs font-bold shrink-0 ${
                  mov.type === 'entrada' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {mov.type === 'entrada' ? '+' : '-'}
                {mov.quantity} {stockById.get(mov.stockItemId)?.unit ?? 'un'}
              </span>
            </div>
          ))}
<ShowMoreButton hiddenCount={hiddenMovements} onClick={showMoreMovements} />
        </div>
      )}
    </div>
  );
};
