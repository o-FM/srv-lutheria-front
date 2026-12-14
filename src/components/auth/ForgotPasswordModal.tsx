import React, { useState } from 'react';
import { TextField } from '../ui/Field';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../services/authApi';
import { formatIdentifierInput } from '../../utils/identifier';
import { errorMessage } from '../../utils/errors';
import { Modal } from '../ui/Modal';
import { KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';

export const ForgotPasswordModal: React.FC = () => {
  const { isForgotPasswordOpen, setIsForgotPasswordOpen } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const closeForgot = () => {
    setIsForgotPasswordOpen(false);
    setSuccessMsg(null);
  };

  const handleIdentifierChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setIdentifier(formatIdentifierInput(e.target.value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) {
      setErrorMsg('Informe seu e-mail ou CPF cadastrado.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await authApi.forgotPassword(identifier);
      setSuccessMsg(res.message);
    } catch (err: unknown) {
      setErrorMsg(errorMessage(err, 'Erro ao processar solicitação.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      open={isForgotPasswordOpen}
      onClose={closeForgot}
      title={
        <span className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-amber-700 dark:text-amber-500" aria-hidden="true" />
          Recuperação de Senha
        </span>
      }
      widthClassName="max-w-sm"
    >
        <div className="p-4 space-y-3.5">
          {successMsg ? (
            <div className="space-y-3 py-2 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-xs text-ink leading-relaxed">{successMsg}</p>
              <button
                type="button"
                onClick={() => {
                  setIsForgotPasswordOpen(false);
                  setSuccessMsg(null);
                }}
                className="w-full min-h-target rounded-xl bg-surface-2 hover:bg-surface-3 text-xs font-semibold text-ink-strong mt-2"
              >
                Voltar para o Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <p className="text-xs text-ink-soft">
                Digite seu e-mail ou CPF cadastrado. Enviaremos um link de uso único com expiração em 15 minutos.
              </p>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <TextField label="E-mail ou CPF"
                  type="text"
                  inputMode="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
                  autoFocus
                  value={identifier}
                  onChange={handleIdentifierChange}
                  placeholder="seu.email@exemplo.com ou 000.000.000-00"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(false)}
                  className="flex-1 min-h-target rounded-xl bg-surface-2 text-xs font-semibold text-ink-soft"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 min-h-target rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold"
                >
                  {isLoading ? 'Enviando...' : 'Enviar Link'}
                </button>
              </div>
            </form>
          )}
        </div>
    </Modal>
  );
};
