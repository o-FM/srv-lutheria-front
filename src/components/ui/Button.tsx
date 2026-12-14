import React from 'react';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'bench';
export type ButtonTone = 'primary' | 'success' | 'danger' | 'ghost';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** `sm` só para ações secundárias; `md` (48px) é o padrão; `bench` (64px) no Modo Bancada. */
  size?: ButtonSize;
  tone?: ButtonTone;
  fullWidth?: boolean;
  ref?: React.Ref<HTMLButtonElement>;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-10 px-3 text-xs',
  md: 'min-h-target px-4 text-sm',
  lg: 'min-h-14 px-5 text-base',
  bench: 'min-h-target-bench px-6 text-lg',
};

// Contrastes (texto/fundo): primary 6,2:1 (escuro) e 5,0:1 (claro); success 5,5:1; danger 6,3:1.
const TONE_CLASSES: Record<ButtonTone, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800',
  danger: 'bg-rose-700 text-white hover:bg-rose-800',
  ghost: 'bg-surface-2 text-ink border border-line hover:border-line-strong',
};

export const Button: React.FC<ButtonProps> = ({
  size = 'md',
  tone = 'primary',
  fullWidth = false,
  type = 'button',
  disabled,
  className = '',
  children,
  ref,
  ...rest
}) => (
  <button
    ref={ref}
    type={type}
    disabled={disabled}
    aria-disabled={disabled || undefined}
    className={[
      'inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-colors',
      'active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
      SIZE_CLASSES[size],
      TONE_CLASSES[tone],
      fullWidth ? 'w-full' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    {...rest}
  >
    {children}
  </button>
);
