import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useUi } from '../../context/UiContext';
import { triggerHaptic } from '../../utils/haptics';
import { authApi } from '../../services/authApi';
import { formatIdentifierInput } from '../../utils/identifier';
import { errorMessage } from '../../utils/errors';
import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import {
  Lock,
  X,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Clock,
} from 'lucide-react';

export const ReauthBottomSheet: React.FC = () => {
  const {
    token,
    user,
    reauthModal,
    closeReauthModal,
    confirmReauthSuccess,
    switchProfileWithTicket,
  } = useAuth();
  const { syncStatus } = useUi();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  // When sheet opens, auto-fill current user's email if action is sensitive update, or clear if switching
  useEffect(() => {
    if (reauthModal.isOpen) {
      if (reauthModal.actionType === 'SENSITIVE_UPDATE' && user) {
        // oxlint-disable-next-line react/set-state-in-effect -- o sheet fica sempre montado (<dialog>); o formulário é reiniciado quando ele abre.
        setIdentifier(user.email);
      } else if (reauthModal.targetRole && import.meta.env.DEV) {
        // Só em desenvolvimento: preenche o e-mail da persona demo de destino
        const targetEmails = {
          luthier: 'armando.luthier@oficina.com',
          atendente: 'mariana.balcao@oficina.com',
          cliente: 'lucas.silveira@guitar.com',
        };
        setIdentifier(targetEmails[reauthModal.targetRole] || '');
      } else {
        setIdentifier('');
      }
      setPassword('');
      setErrorMsg(null);
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [reauthModal.isOpen, reauthModal.actionType, reauthModal.targetRole, user]);

  const handleIdentifierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setIdentifier(formatIdentifierInput(e.target.value));
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    triggerHaptic();

    if (!identifier.trim()) {
      setErrorMsg('Informe seu e-mail ou CPF.');
      inputRef.current?.focus();
      return;
    }

    if (!password) {
      setErrorMsg('Informe a senha.');
      return;
    }

    if (syncStatus === 'offline' || !navigator.onLine) {
      setErrorMsg('Sem conexão. A reautenticação requer rede ativa.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      if (!token) throw new Error('Sessão expirada. Faça login novamente.');

      // Call backend reauthentication endpoint
      const res = await authApi.reauthenticate(
        token,
        identifier,
        password,
        reauthModal.actionType,
        reauthModal.targetRole
      );

      triggerHaptic();

      if (reauthModal.actionType === 'SWITCH_PROFILE') {
        // Troca no servidor; o AppProvider remonta para o novo usuário e mostra o aviso.
        await switchProfileWithTicket(res.ticket);
      }

      confirmReauthSuccess(res.ticket);
    } catch (err: unknown) {
      triggerHaptic();
      setErrorMsg(errorMessage(err, 'E-mail/CPF ou senha incorretos.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // Sempre montado; aberto por cima da Conta, o showModal() o põe acima dela (top layer).
    // Clique no fundo não fecha (senha digitada); Escape cancela.
    <Modal
      open={reauthModal.isOpen}
      onClose={closeReauthModal}
      title={reauthModal.title}
      variant="sheet"
      widthClassName="max-w-lg"
      panelClassName="pb-safe"
      hideHeader
      labelledById="reauth-title"
      dismissible={false}
    >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-line-subtle bg-canvas/80">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-400">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 id="reauth-title" className="font-bold text-sm text-ink-strong">
                {reauthModal.title}
              </h2>
              <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3" /> Janela de segurança de 5 minutos
              </span>
            </div>
          </div>
          <IconButton icon={X} label="Cancelar reautenticação" onClick={closeReauthModal} />
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto">
          <p className="text-xs text-ink-soft leading-relaxed">
            {reauthModal.description}
          </p>

          {errorMsg && (
            <div
              role="alert"
              aria-live="assertive"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleConfirm} className="space-y-3.5">
            <div>
              <label
                htmlFor="reauth-identifier"
                className="block text-xs font-bold text-ink-muted uppercase tracking-wider mb-1"
              >
                E-mail ou CPF
              </label>
              <input
                ref={inputRef}
                id="reauth-identifier"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={identifier}
                onChange={handleIdentifierChange}
                placeholder="nome@email.com ou 000.000.000-00"
                className="w-full min-h-target px-3.5 bg-canvas border border-line-strong rounded-xl text-base text-ink-strong focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="reauth-password"
                className="block text-xs font-bold text-ink-muted uppercase tracking-wider mb-1"
              >
                Senha
              </label>
              <div className="relative">
                <input
                  id="reauth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Digite sua senha"
                  className="w-full min-h-target pl-3.5 pr-12 bg-canvas border border-line-strong rounded-xl text-base text-ink-strong focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1 top-1 bottom-1 w-11 flex items-center justify-center text-ink-muted hover:text-ink-strong"
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Senhas demo: só em desenvolvimento */}
            {import.meta.env.DEV && (
              <div className="p-2.5 rounded-xl bg-canvas/60 border border-line-subtle/80 text-[11px] text-ink-muted">
                <span className="font-semibold text-ink-soft">Senhas de teste: </span>
                Luthier: <code className="text-amber-700 dark:text-amber-400 font-mono">Luthier@2026</code> ·
                Balcão: <code className="text-amber-700 dark:text-amber-400 font-mono">Balcao@2026</code> ·
                Cliente: <code className="text-amber-700 dark:text-amber-400 font-mono">Cliente@2026</code>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={closeReauthModal}
                className="flex-1 min-h-target px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-soft text-xs font-semibold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 min-h-target px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-stone-950 text-xs font-bold transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5"
              >
                {isLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full motion-safe:animate-spin" />
                    <span>Verificando...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Confirmar Ação</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
    </Modal>
  );
};
