import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { triggerHaptic } from '../../utils/haptics';
import { Field } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { authApi, type AuditLogItem } from '../../services/authApi';
import {
  User,
  ShieldCheck,
  Lock,
  Mail,
  Phone,
  Key,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';

const MIN_PASSWORD_LENGTH = 8;

export const AccountSettingsModal: React.FC = () => {
  const {
    user,
    token,
    isAccountSettingsOpen,
    setIsAccountSettingsOpen,
    requestReauthentication,
    updateUserInMemory,
  } = useAuth();
  const { showToast } = useToast();
  const { syncStatus } = useUi();

  const [email, setEmail] = useState(user?.email || '');
  // O portal identifica o cliente pelo e-mail; só a oficina pode trocá-lo (o servidor também recusa).
  const isEmailLocked = user?.role === 'cliente';
  const [phone, setPhone] = useState(user?.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Audit logs tab for Admin
  const [showLogs, setShowLogs] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const closeAccount = () => setIsAccountSettingsOpen(false);
  const accountTitle = (
    <span className="flex items-center gap-2">
      <User className="w-4 h-4 text-amber-700 dark:text-amber-500" aria-hidden="true" />
      Dados da Conta & Segurança
    </span>
  );

  // Mesmo <Modal> na mesma posição nos dois retornos: o <dialog> continua montado.
  if (!user) {
    return (
      <Modal open={false} onClose={closeAccount} title={accountTitle}>
        {null}
      </Modal>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    triggerHaptic();

    if (syncStatus === 'offline' || !navigator.onLine) {
      setStatusMsg({
        type: 'error',
        text: 'Sem conexão com a internet. Alteração de dados sensíveis requer conexão.',
      });
      return;
    }

    // Mesmo limite do servidor: avisa antes de pedir a senha de reautenticação.
    if (newPassword.trim() && newPassword.length < MIN_PASSWORD_LENGTH) {
      setStatusMsg({
        type: 'error',
        text: `A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
      });
      return;
    }

    try {
      // RULE 2: Open Reauth Bottom Sheet requiring identifier & password before sensitive update
      const ticket = await requestReauthentication({
        actionType: 'SENSITIVE_UPDATE',
        title: 'Confirme para Salvar Dados',
        description: 'Digite seu E-mail ou CPF e senha atual para autorizar as alterações na conta.',
      });

      setIsLoading(true);
      setStatusMsg(null);

      if (!token) throw new Error('Não autenticado.');

      // Submit to backend with ticket
      const res = await authApi.updateSensitiveData(token, ticket, {
        email: email !== user.email ? email : undefined,
        phone: phone !== user.phone ? phone : undefined,
        newPassword: newPassword.trim() ? newPassword : undefined,
      });

      updateUserInMemory(res.user);
      setNewPassword('');
      setStatusMsg({
        type: 'success',
        text: 'Dados sensíveis atualizados com sucesso no servidor!',
      });
      showToast({
        title: 'Dados Atualizados com Sucesso',
        description: 'Alterações registradas com reautenticação válida.',
        type: 'success',
      });
    } catch (err: unknown) {
      // If user canceled the reauth sheet, do nothing
      if (err instanceof Error && err.message) {
        setStatusMsg({ type: 'error', text: err.message });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loadAuditLogs = async () => {
    if (!token) return;
    try {
      const logs = await authApi.getAuditLogs(token);
      setAuditLogs(logs);
      setShowLogs(true);
    } catch {
      showToast({ title: 'Acesso restrito ao Administrador', type: 'warning' });
    }
  };

  return (
    <Modal
      open={isAccountSettingsOpen}
      onClose={closeAccount}
      title={accountTitle}
      variant="sheet"
      widthClassName="max-w-lg"
      panelClassName="pb-safe"
      dismissible={false}
    >
        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto">
          {/* Identity info */}
          <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-ink-strong">{user.name}</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold capitalize mt-0.5">
                Perfil: {user.role}
              </p>
              <p className="text-[11px] font-mono text-ink-muted mt-0.5">
                CPF: {user.maskedCpf} (Protegido por LGPD)
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          {!showLogs || user.role !== 'luthier' ? (
            <form onSubmit={handleSave} className="space-y-3.5">
              <p className="text-xs text-ink-muted">
                Qualquer alteração em e-mail, telefone ou senha exigirá <strong>reautenticação obrigatória</strong> com identificação e senha atual.
              </p>

              <Field
                label="E-mail"
                hint={isEmailLocked ? 'Para trocar o e-mail, fale com a oficina.' : undefined}
              >
                {(control) => (
                  <div className="relative">
                    <input
                      {...control}
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      readOnly={isEmailLocked}
                      className={`${control.className} pr-10 read-only:text-ink-muted`}
                    />
                    <Mail className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  </div>
                )}
              </Field>

              <Field label="Telefone de Contato">
                {(control) => (
                  <div className="relative">
                    <input
                      {...control}
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={`${control.className} pr-10`}
                    />
                    <Phone className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  </div>
                )}
              </Field>

              <Field label="Nova Senha" hint="Deixe em branco se não quiser alterar.">
                {(control) => (
                  <div className="relative">
                    <input
                      {...control}
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo de 8 caracteres"
                      className={`${control.className} pr-10`}
                    />
                    <Key className="w-4 h-4 text-ink-muted absolute right-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  </div>
                )}
              </Field>

              <div className="pt-2 flex items-center justify-between gap-2">
                {user.role === 'luthier' && (
                  <button
                    type="button"
                    onClick={loadAuditLogs}
                    className="min-h-target px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-soft text-xs font-semibold flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Logs de Auditoria
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 min-h-target px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Salvar Dados Sensíveis
                </button>
              </div>
            </form>
          ) : (
            /* Audit Logs View for Admin */
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-ink-muted">
                  Logs de Auditoria de Segurança
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogs(false)}
                  className="text-xs text-amber-700 dark:text-amber-400 hover:underline"
                >
                  ← Voltar aos dados
                </button>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-xl bg-canvas border border-line-subtle text-[11px]"
                  >
                    <div className="flex justify-between items-center font-mono">
                      <span className="font-bold text-amber-700 dark:text-amber-400">{log.action}</span>
                      <span
                        className={log.result === 'SUCCESS' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}
                      >
                        {log.result}
                      </span>
                    </div>
                    <p className="text-ink-muted mt-0.5">
                      Id: {log.maskedIdentifier} · IP: {log.ip}
                    </p>
                    {log.details && <p className="text-ink-soft mt-0.5">{log.details}</p>}
                    <span className="text-[10px] text-ink-muted block mt-0.5">
                      {log.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
    </Modal>
  );
};
