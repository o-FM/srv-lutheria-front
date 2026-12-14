import React from 'react';
import { PHOTO_TAG_LABEL } from '../../domain/orderStatus';
import type { Photo } from '../../types';

/** Galeria de fotos da OS no portal do cliente (some quando não há fotos). */
export const PortalPhotos: React.FC<{ photos: Photo[] }> = ({ photos }) => {
  if (photos.length === 0) return null;
  return (
    <div className="space-y-3">
      <span className="text-xs font-bold uppercase tracking-wider text-ink-muted block">
        Fotos do seu Instrumento na Oficina ({photos.length})
      </span>
      <div className="grid grid-cols-2 gap-3">
        {photos.map((ph) => (
          <div
            key={ph.id}
            className="rounded-2xl overflow-hidden border border-line-subtle bg-surface space-y-1.5 shadow-md"
          >
            <div className="aspect-square relative overflow-hidden">
              <img
                loading="lazy"
                decoding="async"
                src={ph.url}
                alt={ph.caption}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-bold uppercase text-amber-300">
                {PHOTO_TAG_LABEL[ph.tag]}
              </span>
            </div>
            <div className="p-2.5">
              <p className="text-xs text-ink line-clamp-2">{ph.caption}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
