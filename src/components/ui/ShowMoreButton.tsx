import React from 'react';
import { ChevronDown } from 'lucide-react';

interface ShowMoreButtonProps {
  hiddenCount: number;
  onClick: () => void;
}

/** "Ver mais" no fim de listas longas; some quando não há itens escondidos. */
export const ShowMoreButton: React.FC<ShowMoreButtonProps> = ({ hiddenCount, onClick }) => {
  if (hiddenCount <= 0) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-target rounded-xl border border-line-subtle bg-surface text-xs font-semibold text-ink-soft hover:bg-surface-2 flex items-center justify-center gap-1.5"
    >
      <ChevronDown className="w-4 h-4" aria-hidden="true" />
      Ver mais ({hiddenCount} restantes)
    </button>
  );
};
