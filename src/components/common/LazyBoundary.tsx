import React, { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** O que mostrar enquanto o código da tela/modal carrega. */
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Suspense + captura de erro para partes carregadas sob demanda (React.lazy).
 * Sem rede, o chunk não chega: mostra um aviso com "Tentar de novo" em vez de quebrar o app.
 * Classe porque o React ainda não tem error boundary em função.
 */
export class LazyBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // O aviso na tela basta; não há serviço de log no front.
  }

  private handleRetry = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div role="alert" className="py-10 px-4 text-center space-y-3">
          <p className="text-sm font-semibold text-ink-strong">Não foi possível carregar esta parte do app.</p>
          <p className="text-xs text-ink-muted">Verifique a conexão e tente de novo.</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="min-h-target px-4 rounded-xl bg-surface-2 text-ink text-sm font-semibold border border-line"
          >
            Tentar de novo
          </button>
        </div>
      );
    }
    return <Suspense fallback={this.props.fallback ?? null}>{this.props.children}</Suspense>;
  }
}

/** Aviso curto enquanto o código de uma tela chega. */
export const ScreenFallback: React.FC = () => (
  <div aria-busy="true" className="py-10 text-center text-sm text-ink-muted">
    Carregando…
  </div>
);
