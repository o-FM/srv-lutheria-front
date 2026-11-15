import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import React, { useState } from 'react';
import { formatBRL, formatShortDate } from '../../utils/format';
import { INSTRUMENT_TYPE_LABEL } from '../../domain/orderStatus';
import { StatusBadge } from '../ui/StatusBadge';
import { TextField, TextAreaField, SelectField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { formatCpf, isValidCpf, maskCpf, matchesCpfQuery } from '../../utils/cpfValidator';
import { openWhatsApp } from '../../utils/whatsapp';
import {
  Search,
  Plus,
  Phone,
  MessageCircle,
  ChevronRight,
} from 'lucide-react';
import { InstrumentType } from '../../types';

export const ClientsModule: React.FC = () => {
  // A ficha aberta vem do contexto: a busca global consegue abrir um cliente.
  const { showToast } = useToast();
  const { setActiveOrderId, openNewOrderWizard, activeClientId: selectedClientId, setActiveClientId: setSelectedClientId } = useUi();
  const { clients, instruments, orders, createClient, createInstrument } = useData();

  const [search, setSearch] = useState('');

  // New Client Form
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // New Instrument Modal for selected client
  const [isNewInstOpen, setIsNewInstOpen] = useState(false);
  const [instType, setInstType] = useState<InstrumentType>('guitarra');
  const [instBrand, setInstBrand] = useState('');
  const [instModel, setInstModel] = useState('');
  const [instSerial, setInstSerial] = useState('');
  const [instGauge, setInstGauge] = useState('0.10');

  const filteredClients = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      matchesCpfQuery(c.cpf, q)
    );
  });

  const selectedClient = clients.find((c) => c.id === selectedClientId);
  const clientInstruments = instruments.filter((i) => i.clientId === selectedClientId);
  const clientOrders = orders.filter((o) => o.clientId === selectedClientId);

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
    setIsNewClientOpen(false);
    setSelectedClientId(created.id);
  };

  const handleCreateInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || !instBrand.trim() || !instModel.trim()) {
      showToast({ title: 'Informe a marca e modelo', type: 'warning' });
      return;
    }
    triggerHaptic();
    createInstrument({
      clientId: selectedClientId,
      type: instType,
      brand: instBrand.trim(),
      model: instModel.trim(),
      serialNumber: instSerial.trim(),
      stringsGauge: instGauge.trim(),
      tuningPreference: 'Padrão E (440Hz)',
      conditionNotes: '',
    });
    setInstBrand('');
    setInstModel('');
    setInstSerial('');
    setIsNewInstOpen(false);
  };

  return (
    <div className="space-y-4 pb-24 max-w-4xl mx-auto">
      {/* Header with Search and New Client */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar cliente por nome, telefone ou CPF"
            placeholder="Buscar por nome, telefone ou CPF..."
            className="w-full min-h-target pl-9 pr-3 py-2.5 bg-surface border border-line-strong rounded-xl text-base text-ink-strong placeholder-ink-muted focus:outline-none focus:border-amber-500"
          />
        </div>
        <button
          type="button"
          onClick={() => setIsNewClientOpen(true)}
          className="flex items-center justify-center gap-1.5 min-h-target px-4 bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold rounded-xl shadow-md active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Cliente
        </button>
      </div>

      {/* Main Client List or Selected Client View */}
      {!selectedClientId ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
              Clientes Cadastrados ({filteredClients.length})
            </span>
          </div>

          <div className="space-y-2">
            {filteredClients.map((client) => {
              const insts = instruments.filter((i) => i.clientId === client.id);
              const osCount = orders.filter((o) => o.clientId === client.id).length;

              return (
                <div
                  key={client.id}
                  className="p-3.5 rounded-2xl bg-surface border border-line-subtle hover:border-line transition-all shadow-md flex items-center justify-between gap-3"
                >
                  <button type="button"
                    onClick={() => {
                      triggerHaptic();
                      setSelectedClientId(client.id);
                    }}
                    className="w-full text-left flex items-center gap-3 min-w-0 cursor-pointer flex-1"
                  >
                    <div className="w-11 h-11 rounded-full bg-canvas border border-line-subtle overflow-hidden flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-500 font-bold">
                      {client.avatarUrl ? (
                        <img
                          src={client.avatarUrl}
                          alt={client.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        client.name[0]
                      )}
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-bold text-xs text-ink-strong truncate">{client.name}</h3>
                      <p className="text-[11px] text-ink-muted truncate mt-0.5">
                        {client.phone} · {client.address || 'São Paulo'}
                      </p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-400/90 font-medium mt-0.5">
                        {insts.length} instrumento(s) · {osCount} OS no histórico
                      </p>
                    </div>
                  </button>

                  {/* 1-Touch WhatsApp & Call Quick Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <IconButton
                      tone="whatsapp"
                      icon={MessageCircle}
                      label={`WhatsApp de ${client.name}`}
                      onClick={() => {
                        if (!openWhatsApp(client.phone)) {
                          showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
                        }
                      }}
                    />
                    <IconButton
                      tone="ghost"
                      icon={Phone}
                      label={`Ligar para ${client.name}`}
                      onClick={() => {
                        const clean = client.phone.replace(/\D/g, '');
                        window.location.href = `tel:${clean}`;
                      }}
                    />
                    <IconButton
                      icon={ChevronRight}
                      label={`Abrir ficha de ${client.name}`}
                      onClick={() => {
                        triggerHaptic();
                        setSelectedClientId(client.id);
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Selected Client Detail Card */
        selectedClient && (
          <div className="space-y-4 animate-in fade-in">
            {/* Top Back Header */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedClientId(null)}
                className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1"
              >
                ← Voltar para lista de clientes
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!openWhatsApp(selectedClient.phone)) {
                      showToast({ title: 'Cliente sem telefone cadastrado', type: 'warning' });
                    }
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const clean = selectedClient.phone.replace(/\D/g, '');
                    window.location.href = `tel:${clean}`;
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-2 text-ink text-xs font-semibold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Ligar
                </button>
              </div>
            </div>

            {/* Profile Card */}
            <div className="p-4 rounded-3xl bg-surface border border-line-subtle shadow-xl space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-full bg-canvas border border-line-subtle overflow-hidden flex items-center justify-center text-amber-700 dark:text-amber-500 font-bold text-xl">
                    {selectedClient.avatarUrl ? (
                      <img
                        src={selectedClient.avatarUrl}
                        alt={selectedClient.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      selectedClient.name[0]
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-black text-ink-strong">{selectedClient.name}</h2>
                    <p className="text-xs text-ink-muted">{selectedClient.email}</p>
                    {selectedClient.cpf && (
                      <p className="text-[11px] text-ink-muted font-mono mt-0.5">
                        CPF: {maskCpf(selectedClient.cpf)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {selectedClient.notes && (
                <div className="p-2.5 rounded-xl bg-canvas/70 border border-line-subtle text-xs text-ink-soft">
                  <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block mb-0.5">
                    Preferências do Músico:
                  </span>
                  {selectedClient.notes}
                </div>
              )}
            </div>

            {/* Client Instruments Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Instrumentos Registrados ({clientInstruments.length})
                </span>
                <button
                  type="button"
                  onClick={() => setIsNewInstOpen(true)}
                  className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Instrumento
                </button>
              </div>

              {clientInstruments.map((inst) => (
                <div
                  key={inst.id}
                  className="p-3.5 rounded-2xl bg-surface border border-line-subtle space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-xs text-ink-strong">
                        {inst.brand} {inst.model}
                      </h4>
                      <p className="text-[11px] text-ink-muted capitalize">
                        {INSTRUMENT_TYPE_LABEL[inst.type]} · {inst.year || 'Ano N/I'} · {inst.finishColor || 'Acabamento Original'}
                      </p>
                    </div>
                    {inst.serialNumber && (
                      <span className="font-mono text-[10px] text-amber-700 dark:text-amber-400 bg-canvas px-2 py-0.5 rounded border border-line-subtle">
                        S/N: {inst.serialNumber}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-ink-soft pt-1 border-t border-line-subtle">
                    <div>
                      <span className="text-ink-muted">Calibre:</span> {inst.stringsGauge || 'Padrão'}
                    </div>
                    <div>
                      <span className="text-ink-muted">Afinação:</span> {inst.tuningPreference || 'E Standard'}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Client OS History Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Histórico de Serviços ({clientOrders.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    openNewOrderWizard(selectedClient.id);
                  }}
                  className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Abrir Nova OS
                </button>
              </div>

              {clientOrders.map((ord) => (
                <button type="button"
                  key={ord.id}
                  onClick={() => {
                    triggerHaptic();
                    setActiveOrderId(ord.id);
                  }}
                  className="w-full text-left p-3 rounded-xl bg-surface border border-line-subtle hover:border-amber-600/60 cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                        OS #{ord.orderNumber}
                      </span>
                      <span className="text-xs text-ink-strong font-semibold">
                        {ord.reportedIssue}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      Entrada: {formatShortDate(ord.entryDate)} · Total: {formatBRL(ord.totalAmount)}
                    </p>
                  </div>
                  <StatusBadge status={ord.status} className="shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {/* New Client Modal */}
      <Modal
        open={isNewClientOpen}
        onClose={() => setIsNewClientOpen(false)}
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
                onClick={() => setIsNewClientOpen(false)}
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

      {/* New Instrument Modal */}
      <Modal
        open={isNewInstOpen}
        onClose={() => setIsNewInstOpen(false)}
        title="Cadastrar Instrumento"
        dismissible={false}
      >
          <form onSubmit={handleCreateInstrument} className="p-4 space-y-3 overflow-y-auto">
            <div>
              <SelectField label="Tipo"
                value={instType}
                onChange={(e) => setInstType(e.target.value as InstrumentType)}
                className="w-full px-3 py-2 bg-canvas border border-line rounded-xl text-xs text-ink-strong"
              >
                <option value="guitarra">Guitarra</option>
                <option value="violao_aco">Violão de Aço</option>
                <option value="violao_nylon">Violão de Nylon</option>
                <option value="baixo">Baixo</option>
                <option value="cavaquinho">Cavaquinho</option>
                <option value="violino">Violino</option>
                <option value="viola">Viola Caipira</option>
                <option value="outro">Outro Instrumento</option>
              </SelectField>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <TextField label="Marca"
                  type="text"
                  required
                  value={instBrand}
                  onChange={(e) => setInstBrand(e.target.value)}
                  placeholder="Ex: Fender, Gibson, Rozini"
                />
              </div>
              <div>
                <TextField label="Modelo"
                  type="text"
                  required
                  value={instModel}
                  onChange={(e) => setInstModel(e.target.value)}
                  placeholder="Ex: Stratocaster, Les Paul"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <TextField label="Nº de Série"
                  type="text"
                  value={instSerial}
                  onChange={(e) => setInstSerial(e.target.value)}
                  placeholder="Ex: US2109841"
                />
              </div>
              <div>
                <TextField label="Calibre Cordas"
                  type="text"
                  value={instGauge}
                  onChange={(e) => setInstGauge(e.target.value)}
                  placeholder="0.10, 0.11, etc."
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-line-subtle">
              <button
                type="button"
                onClick={() => setIsNewInstOpen(false)}
                className="flex-1 min-h-target rounded-xl bg-surface-2 text-xs font-semibold text-ink-soft"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-target rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold"
              >
                Cadastrar Instrumento
              </button>
            </div>
          </form>
      </Modal>
    </div>
  );
};
