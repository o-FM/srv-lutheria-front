import React from 'react';
import type { LucideIcon } from 'lucide-react';

export type IconButtonSize = 'md' | 'bench';
export type IconButtonTone = 'ghost' | 'plain' | 'primary' | 'success' | 'danger' | 'whatsapp';

export interface IconButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  /** Nome acessível (vira `aria-label` e `title`). Obrigatório: o botão só tem ícone. */
  label: string;
  icon: LucideIcon;
  /** `md` = 48px; `bench` = 64px (Modo Bancada). */
  size?: IconButtonSize;
  tone?: IconButtonTone;
  ref?: React.Ref<HTMLButtonElement>;
}

const SIZE_CLASSES: Record<IconButtonSize, { box: string; icon: string }> = {
  md: { box: 'size-target', icon: 'size-5' },
  bench: { box: 'size-target-bench', icon: 'size-7' },
};

const TONE_CLASSES: Record<IconButtonTone, string> = {
  ghost: 'bg-surface-2 text-ink border border-line hover:border-line-strong',
  plain: 'text-ink-muted hover:text-ink hover:bg-surface-2',
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800',
  danger: 'bg-rose-700 text-white hover:bg-rose-800',
  whatsapp:
    'border bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-900',
};

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  icon: Icon,
  size = 'md',
  tone = 'plain',
  type = 'button',
  title,
  className = '',
  ref,
  ...rest
}) => (
  <button
    ref={ref}
    type={type}
    aria-label={label}
    title={title ?? label}
    className={[
      'inline-flex shrink-0 items-center justify-center rounded-xl transition-colors',
      'active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed',
      SIZE_CLASSES[size].box,
      TONE_CLASSES[tone],
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    <Icon className={SIZE_CLASSES[size].icon} aria-hidden="true" />
  </button>
);
