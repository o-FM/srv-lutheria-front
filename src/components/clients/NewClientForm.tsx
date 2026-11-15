import { Modal } from '../ui/Modal';
import React, { useState } from 'react';
import { TextField, TextAreaField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { formatCpf, isValidCpf } from '../../utils/cpfValidator';

interface NewClientFormProps {
  open: boolean;
  onClose: () => void;
  /** Chamado com o id do cliente criado (a tela abre a ficha dele). */
  onCreated: (clientId: string) => void;
}

/** Modal de cadastro de cliente (CPF opcional, validado quando informado). */
export const NewClientForm: React.FC<NewClientFormProps> = ({ open, onClose, onCreated }) => {
  const { showToast } = useToast();
  const { createClient } = useData();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const handlePhoneFormat = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 2) formatted = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length > 7) formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    setPhone(formatted);
  };

  const handleCpfFormat = (val: string) => {
    setCpf(formatCpf(val));
  };

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast({ title: 'Informe o nome do cliente', type: 'warning' });
      return;
    }
    if (cpf.trim() && !isValidCpf(cpf)) {
      showToast({
        title: 'CPF inválido',
        description: 'Confira os dígitos ou deixe o campo em branco.',
        type: 'error',
      });
      return;
    }
    triggerHaptic();
    const created = createClient({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      cpf: cpf.trim(),
      address: address.trim(),
      notes: notes.trim(),
    });
    setName('');
    setPhone('');
    setEmail('');
    setCpf('');
    setAddress('');
    setNotes('');
    onClose();
    onCreated(created.id);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cadastrar Novo Cliente"
      dismissible={false}
    >
        <form onSubmit={handleCreateClient} className="p-4 space-y-3 overflow-y-auto">
          <div>
            <TextField label="Nome Completo"
              type="text"
              required
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Carlos Eduardo ou Conservatório Villa-Lobos"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <TextField label="Celular / WhatsApp"
                type="tel"
                required
                value={phone}
                onChange={(e) => handlePhoneFormat(e.target.value)}
                placeholder="(11) 98765-4321"
              />
            </div>
            <div>
              <TextField label="CPF"
                type="text"
                value={cpf}
                onChange={(e) => handleCpfFormat(e.target.value)}
                placeholder="000.000.000-00"
              />
            </div>
          </div>

          <div>
            <TextField label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@dominio.com"
            />
          </div>

          <div>
            <TextField label="Bairro / Cidade"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ex: Pinheiros, São Paulo - SP"
            />
          </div>

          <div>
            <TextAreaField label="Observações de Músico"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Toca violino em orquestra; afinação barroca..."
            />
          </div>

          <div className="flex gap-2 pt-2 border-t border-line-subtle">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-target rounded-xl bg-surface-2 text-xs font-semibold text-ink-soft"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 min-h-target rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold"
            >
              Salvar Cliente
            </button>
          </div>
        </form>
    </Modal>
  );
};
