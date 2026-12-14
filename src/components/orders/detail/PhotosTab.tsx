import React from 'react';
import { Camera } from 'lucide-react';
import type { Order } from '../../../types';
import { formatDateTime } from '../../../utils/format';

interface PhotosTabProps {
  order: Order;
  onAddPhoto: () => void;
}

/** Aba Fotos: galeria da OS e atalho para a câmera. */
export const PhotosTab: React.FC<PhotosTabProps> = ({ order, onAddPhoto }) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
        Galeria da OS ({order.photos.length} fotos)
      </span>
      <button
        type="button"
        onClick={onAddPhoto}
        className="flex items-center gap-1.5 min-h-target px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold shadow-md active:scale-95"
      >
        <Camera className="w-4 h-4" />
        Nova Foto
      </button>
    </div>

    {order.photos.length === 0 ? (
      <div className="p-8 rounded-2xl border border-dashed border-line-subtle text-center space-y-2">
        <Camera className="w-8 h-8 text-ink-muted mx-auto" />
        <p className="text-xs text-ink-muted">Nenhuma foto registrada ainda.</p>
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-3">
        {order.photos.map((ph) => (
          <div
            key={ph.id}
            className="rounded-2xl overflow-hidden border border-line-subtle bg-canvas space-y-1.5"
          >
            <div className="aspect-square relative overflow-hidden">
              <img
                loading="lazy"
                decoding="async"
                src={ph.url}
                alt={ph.caption}
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-bold uppercase text-amber-300">
                {ph.tag}
              </span>
            </div>
            <div className="p-2.5">
              <p className="text-xs font-medium text-ink line-clamp-2">
                {ph.caption}
              </p>
              <span className="text-[10px] text-ink-muted block mt-1">
                {formatDateTime(ph.timestamp)}
              </span>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);
