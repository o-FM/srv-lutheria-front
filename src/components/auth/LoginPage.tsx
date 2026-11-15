import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useUi } from '../../context/UiContext';
import { triggerHaptic } from '../../utils/haptics';
import { isValidCpf, isValidEmail, cleanCpf } from '../../utils/cpfValidator';
import { formatIdentifierInput, isEmailIdentifier } from '../../utils/identifier';
import { errorMessage } from '../../utils/errors';
import { AuthApiError } from '../../services/authApi';
import {
  Eye,
  EyeOff,
  AlertCircle,
  WifiOff,
  Clock,
  ShieldCheck,
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, setIsForgotPasswordOpen } = useAuth();
  const { syncStatus } = useUi();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  // Bloqueio por tentativas: guarda o instante de desbloqueio; o contador é derivado dele.
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const lockedInfo =
    lockedUntil !== null
      ? { locked: true, remainingSeconds: Math.max(0, Math.ceil((lockedUntil - now) / 1000)) }
      : null;

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Auto focus first field
    inputRef.current?.focus();
  }, []);

  // Contagem regressiva do bloqueio: um intervalo por bloqueio, não um por segundo.
  useEffect(() => {
    if (lockedUntil === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      if (t >= lockedUntil) {
        setLockedUntil(null);
        return;
      }
      setNow(t);
    }, 1000);
    return () => clearInterval(id);
  }, [lockedUntil]);

  // Campo único: e-mail ou CPF (máscara só quando há apenas dígitos)
  const handleIdentifierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFieldError(null);
    setGeneralError(null);
    setIdentifier(formatIdentifierInput(e.target.value));
  };

  // Validate on blur
  const handleIdentifierBlur = () => {
    if (!identifier.trim()) return;

    if (identifier.includes('@')) {
      if (!isValidEmail(identifier)) {
        setFieldError('Formato de e-mail inválido.');
      } else {
        setFieldError(null);
      }
    } else {
      const digits = cleanCpf(identifier);
      if (digits.length > 0) {
        if (!isValidCpf(digits)) {
          setFieldError('CPF inválido. Verifique os dígitos digitados.');
        } else {
          setFieldError(null);
        }
      }
    }
  };

  const isEmailMode = isEmailIdentifier(identifier);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || lockedInfo?.locked) return;

    triggerHaptic();

    if (!identifier.trim()) {
      setFieldError('Informe seu e-mail ou CPF.');
      inputRef.current?.focus();
      return;
    }

    if (!password) {
      setGeneralError('Informe sua senha de acesso.');
      return;
    }

    // Offline check: login requires connection
    if (syncStatus === 'offline' || !navigator.onLine) {
      setGeneralError('Sem conexão com a internet. O login requer rede ativa.');
      return;
    }

    setIsLoading(true);
    setGeneralError(null);

    try {
      await login(identifier, password, rememberMe);
    } catch (err: unknown) {
      triggerHaptic();
      if (err instanceof AuthApiError && err.locked) {
        const t = Date.now();
        setNow(t);
        setLockedUntil(t + (err.remainingSeconds ?? 900) * 1000);
        setGeneralError(errorMessage(err, 'Conta bloqueada temporariamente.'));
      } else {
        setGeneralError(errorMessage(err, 'E-mail/CPF ou senha incorretos.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Demo accounts helper
  const handleFillDemo = (emailVal: string, passVal: string) => {
    triggerHaptic();
    setIdentifier(emailVal);
    setPassword(passVal);
    setFieldError(null);
    setGeneralError(null);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between px-4 py-6 sm:px-6 max-w-md mx-auto w-full select-none">
      {/* Top Branding */}
      <div className="pt-4 sm:pt-8 text-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center shadow-2xl mx-auto ring-4 ring-surface border border-amber-500/30">
          <span className="font-black text-ink-strong text-2xl tracking-tighter">OS</span>
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-amber-100 tracking-tight">
            Oficina Luthier
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Gestão Artesanal & Ordens de Serviço
          </p>
        </div>
      </div>

      {/* Main Login Form */}
      <div className="my-auto py-4 space-y-4">
        {/* Offline Warning Banner */}
        {(syncStatus === 'offline' || !navigator.onLine) && (
          <div
            role="alert"
            className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2"
          >
            <WifiOff className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
            <span>Sem conexão. O login requer internet para autenticação no servidor.</span>
          </div>
        )}

        {/* Lockout Warning Banner */}
        {lockedInfo?.locked && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs space-y-1"
          >
            <div className="flex items-center gap-2 font-bold text-ink-strong">
              <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Conta Bloqueada Temporariamente</span>
            </div>
            <p className="text-ink-soft">
              Múltiplas tentativas incorretas. Aguarde{' '}
              <strong className="text-amber-800 dark:text-amber-300">
                {Math.floor(lockedInfo.remainingSeconds / 60)}m {lockedInfo.remainingSeconds % 60}s
              </strong>{' '}
              antes de tentar novamente.
            </p>
          </div>
        )}

        {/* Generic Error Banner */}
        {generalError && !lockedInfo?.locked && (
          <div
            role="alert"
            aria-live="assertive"
            className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2.5 animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* E-mail or CPF field */}
          <div>
            <label
              htmlFor="auth-identifier"
              className="block text-xs font-bold text-ink-soft uppercase tracking-wider mb-1.5"
            >
              E-mail ou CPF
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="auth-identifier"
                name="username"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={identifier}
                onChange={handleIdentifierChange}
                onBlur={handleIdentifierBlur}
                placeholder="seu.email@exemplo.com ou 000.000.000-00"
                aria-describedby={fieldError ? 'identifier-error' : undefined}
                aria-invalid={!!fieldError}
                className={`w-full px-4 py-3.5 bg-surface border rounded-2xl text-base text-ink placeholder-ink-muted focus:outline-none transition-colors ${
                  fieldError
                    ? 'border-rose-600 focus:border-rose-500'
                    : 'border-line-subtle focus:border-amber-500'
                }`}
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none text-xs">
                {isEmailMode ? '@' : 'CPF'}
              </span>
            </div>
            {fieldError && (
              <p id="identifier-error" role="alert" className="text-xs text-rose-700 dark:text-rose-400 mt-1 pl-1">
                {fieldError}
              </p>
            )}
          </div>

          {/* Password field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="auth-password"
                className="text-xs font-bold text-ink-soft uppercase tracking-wider"
              >
                Senha
              </label>
              <button
                type="button"
                onClick={() => setIsForgotPasswordOpen(true)}
                className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 transition-colors"
              >
                Esqueci minha senha
              </button>
            </div>
            <div className="relative">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setGeneralError(null);
                }}
                placeholder="Digite sua senha de acesso"
                className="w-full pl-4 pr-14 py-3.5 bg-surface border border-line-subtle rounded-2xl text-base text-ink placeholder-ink-muted focus:outline-none focus:border-amber-500 transition-colors"
              />
              {/* Show / Hide Password Button with 48px target */}
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-1 top-1 bottom-1 w-12 flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Remember Me Checkbox */}
          <div className="flex items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              id="remember-me"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded bg-surface border-line text-amber-600 focus:ring-amber-500 accent-amber-600 cursor-pointer"
            />
            <label
              htmlFor="remember-me"
              className="text-xs text-ink-muted cursor-pointer select-none"
            >
              Manter conectado neste aparelho
            </label>
          </div>

          {/* Submit Button in Thumb Zone */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading || !!lockedInfo?.locked}
              className={`w-full py-4 px-4 rounded-2xl text-sm font-bold text-stone-950 transition-all shadow-xl flex items-center justify-center gap-2 active:scale-98 ${
                isLoading || lockedInfo?.locked
                  ? 'bg-surface-2 text-ink-muted cursor-not-allowed'
                  : 'bg-amber-600 hover:bg-amber-500 active:bg-amber-700 shadow-amber-950/60'
              }`}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full motion-safe:animate-spin" />
                  <span>Validando credenciais...</span>
                </>
              ) : (
                <span>Entrar no Sistema</span>
              )}
            </button>
          </div>
        </form>

        {/* Demo Accounts Quick-Select Card: só em desenvolvimento (senhas não vão para o bundle de produção) */}
        {import.meta.env.DEV && (
        <div className="pt-3 border-t border-line-subtle/80 space-y-2">
          <p className="text-[11px] font-bold text-ink-muted uppercase tracking-wider text-center">
            Contas de Teste Rápidas (1 toque):
          </p>
          <div className="grid grid-cols-3 gap-1.5 text-left">
            <button
              type="button"
              onClick={() => handleFillDemo('armando.luthier@oficina.com', 'Luthier@2026')}
              className="p-2 rounded-xl bg-surface border border-line-subtle hover:border-amber-600/60 text-xs transition-colors"
            >
              <span className="text-[10px] text-amber-700 dark:text-amber-400 block font-bold">Luthier/Dono</span>
              <p className="font-semibold text-ink-strong truncate text-[11px]">Armando</p>
            </button>
            <button
              type="button"
              onClick={() => handleFillDemo('mariana.balcao@oficina.com', 'Balcao@2026')}
              className="p-2 rounded-xl bg-surface border border-line-subtle hover:border-amber-600/60 text-xs transition-colors"
            >
              <span className="text-[10px] text-amber-700 dark:text-amber-400 block font-bold">Atendente</span>
              <p className="font-semibold text-ink-strong truncate text-[11px]">Mariana</p>
            </button>
            <button
              type="button"
              onClick={() => handleFillDemo('lucas.silveira@guitar.com', 'Cliente@2026')}
              className="p-2 rounded-xl bg-surface border border-line-subtle hover:border-amber-600/60 text-xs transition-colors"
            >
              <span className="text-[10px] text-amber-700 dark:text-amber-400 block font-bold">Cliente</span>
              <p className="font-semibold text-ink-strong truncate text-[11px]">Lucas S.</p>
            </button>
          </div>
          <p className="text-[10px] text-ink-muted text-center">
            Ou teste usando CPF com máscara: <span className="font-mono text-ink-muted">123.456.789-09</span>
          </p>
        </div>
        )}
      </div>

      {/* Footer Info & LGPD notice */}
      <footer className="text-center pt-2 pb-safe">
        <p className="text-[11px] text-ink-muted flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-ink-muted inline" />
          Acesso seguro e auditado conforme LGPD
        </p>
      </footer>
    </div>
  );
};
