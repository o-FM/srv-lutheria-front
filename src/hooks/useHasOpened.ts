import { useState } from 'react';

/**
 * Fica `true` a partir da primeira vez que `isOpen` for verdadeiro.
 * Usado para carregar um modal só quando ele é aberto e mantê-lo montado depois:
 * desmontar um <dialog> aberto impede o foco de voltar a quem o abriu.
 */
export function useHasOpened(isOpen: boolean): boolean {
  const [hasOpened, setHasOpened] = useState(isOpen);
  // Ajuste de estado durante o render (padrão do React para estado derivado de prop).
  if (isOpen && !hasOpened) setHasOpened(true);
  return hasOpened || isOpen;
}
