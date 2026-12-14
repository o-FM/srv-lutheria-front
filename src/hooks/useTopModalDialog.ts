import { useEffect, useState } from 'react';

/**
 * O `<dialog>` modal aberto mais recente (topo da top layer), ou `null`.
 *
 * Um dialog modal deixa inerte tudo o que está fora dele, inclusive popovers.
 * Quem precisa continuar clicável com um modal aberto (ex.: toasts) renderiza
 * dentro deste elemento via portal.
 */
export function useTopModalDialog(): HTMLDialogElement | null {
  const [top, setTop] = useState<HTMLDialogElement | null>(null);

  useEffect(() => {
    // Ordem de abertura: o último da pilha é o que está por cima.
    let stack: HTMLDialogElement[] = [];

    const sync = () => {
      const open = Array.from(document.querySelectorAll('dialog')).filter((d) =>
        d.matches(':modal')
      );
      stack = [...stack.filter((d) => open.includes(d)), ...open.filter((d) => !stack.includes(d))];
      setTop(stack[stack.length - 1] ?? null);
    };

    // Só o atributo `open` (barato); o Modal fecha o dialog antes de desmontar.
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    sync();
    return () => observer.disconnect();
  }, []);

  return top;
}
