import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

export type ModalVariant = 'sheet' | 'center' | 'full';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Nome do diálogo (anunciado pelo leitor de tela). */
  title: React.ReactNode;
  variant?: ModalVariant;
  /** Linha acima do título (badges, número da OS…). */
  eyebrow?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Botões extras no cabeçalho, antes do Fechar. */
  actions?: React.ReactNode;
  /** Esconde o cabeçalho padrão (o título continua como nome acessível). */
  hideHeader?: boolean;
  /** Com `hideHeader`: id do título visível que o conteúdo renderiza (em vez do título oculto). */
  labelledById?: string;
  /** `false`: clique no fundo não fecha (formulários com dados digitados). Escape sempre fecha. */
  dismissible?: boolean;
  /** Sheet com altura fixa de 95% da tela (em vez de crescer com o conteúdo). */
  fullHeight?: boolean;
  /** Troca a largura máxima padrão da variante (ex.: `max-w-lg`). */
  widthClassName?: string;
  panelClassName?: string;
  children: React.ReactNode;
}

const DEFAULT_WIDTH: Record<ModalVariant, string> = {
  sheet: 'max-w-2xl',
  center: 'max-w-md',
  full: 'max-w-none',
};

// Largura/altura máximas ficam só na variante (duas classes max-w-* no mesmo elemento conflitam).
const DIALOG_BASE =
  'p-0 border-0 bg-transparent text-ink max-h-none overflow-visible backdrop:bg-black/80 backdrop:backdrop-blur-sm';

const DIALOG_VARIANT: Record<ModalVariant, string> = {
  sheet: 'mt-auto mb-0 mx-auto w-full sm:mb-auto',
  center: 'm-auto w-[calc(100%-2rem)]',
  full: 'm-0 w-full h-full',
};

const PANEL_VARIANT: Record<ModalVariant, string> = {
  sheet: 'max-h-[95dvh] rounded-t-3xl sm:rounded-2xl border-t sm:border',
  center: 'max-h-[90dvh] rounded-2xl border',
  full: 'h-full',
};

/**
 * Diálogo modal nativo (`<dialog>` + `showModal()`): top layer, foco preso dentro,
 * Escape fecha e o foco volta para quem abriu.
 */
export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  variant = 'center',
  eyebrow,
  subtitle,
  actions,
  hideHeader = false,
  labelledById,
  dismissible = true,
  fullHeight = false,
  widthClassName,
  panelClassName = '',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      openerRef.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Desmontado aberto (ex.: troca de key): fecha para sair da top layer.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  // O React repassa `close`/`cancel` de um <dialog> filho (ex.: ConfirmDialog dentro do
  // sheet) aos dialogs ancestrais na árvore de componentes. Só reage ao próprio dialog.
  const isOwnEvent = (event: React.SyntheticEvent<HTMLDialogElement>) =>
    event.target === event.currentTarget;

  const handleClose = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    if (!isOwnEvent(event)) return;
    const opener = openerRef.current;
    openerRef.current = null;
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    // Fechado por fora (não pelo `open`): sincroniza o estado do dono.
    if (open) onClose();
  };

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    if (!isOwnEvent(event)) return;
    event.preventDefault();
    onClose();
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (dismissible && event.target === event.currentTarget) onClose();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- clique no fundo é atalho de mouse; no teclado, o Escape (evento cancel nativo) fecha.
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledById ?? titleId}
      onCancel={handleCancel}
      onClose={handleClose}
      onClick={handleBackdropClick}
      className={`${DIALOG_BASE} ${DIALOG_VARIANT[variant]} ${widthClassName ?? DEFAULT_WIDTH[variant]}`}
    >
      {open && (
        <div
          className={[
            'flex flex-col overflow-hidden bg-surface text-ink border-line shadow-2xl',
            PANEL_VARIANT[variant],
            variant === 'sheet' && fullHeight ? 'h-[95dvh]' : '',
            panelClassName,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {hideHeader ? (
            !labelledById && (
              <h2 id={titleId} className="sr-only">
                {title}
              </h2>
            )
          ) : (
            <div className="px-4 py-3 bg-canvas/90 border-b border-line flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                {eyebrow}
                <h2 id={titleId} className="text-base font-bold text-ink truncate">
                  {title}
                </h2>
                {subtitle && <p className="text-xs text-ink-muted truncate">{subtitle}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {actions}
                <IconButton icon={X} label="Fechar" onClick={onClose} />
              </div>
            </div>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
};
