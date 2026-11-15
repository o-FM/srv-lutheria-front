import React, { useCallback, useRef, useState } from 'react';
import { Modal } from './Modal';
import { Button, type ButtonTone } from './Button';

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Tom do botão de confirmação (`danger` para ações destrutivas). */
  tone?: ButtonTone;
}

interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Diálogo de confirmação sobre o `Modal`. Cancelar é o padrão (Escape e fundo). */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'primary',
  onConfirm,
  onCancel,
}) => (
  <Modal open={open} onClose={onCancel} title={title} widthClassName="max-w-sm">
    <div className="p-4 space-y-4">
      {description && <div className="text-sm text-ink-muted leading-relaxed">{description}</div>}
      <div className="flex gap-2">
        <Button tone="ghost" fullWidth onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button tone={tone} fullWidth onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  </Modal>
);

/**
 * `const [confirm, confirmDialog] = useConfirm();`
 * `if (await confirm({ title: 'Voltar etapa?' })) { ... }` e renderize `{confirmDialog}`.
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactElement] {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setOptions(null);
  }, []);

  const confirm = useCallback((next: ConfirmOptions) => {
    // Um pedido pendente é cancelado pelo novo.
    resolveRef.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const dialog = (
    <ConfirmDialog
      open={options !== null}
      title={options?.title ?? ''}
      description={options?.description}
      confirmLabel={options?.confirmLabel}
      cancelLabel={options?.cancelLabel}
      tone={options?.tone}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  );

  return [confirm, dialog];
}
