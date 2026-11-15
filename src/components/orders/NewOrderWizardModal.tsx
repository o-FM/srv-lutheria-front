import React, { useState, useEffect, useMemo } from 'react';
import { formatBRL } from '../../utils/format';
import { matchesCpfQuery } from '../../utils/cpfValidator';
import { INSTRUMENT_TYPE_LABEL } from '../../domain/orderStatus';
import { TextField, TextAreaField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { useUi } from '../../context/UiContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  X,
  Camera,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Plus,
  Mic,
} from 'lucide-react';
import { InstrumentType, Photo, ServiceItem } from '../../types';
import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import { newId } from '../../utils/ids';
import { addDays, nowTimestamp } from '../../utils/dates';
import { isPlainObject, readJson, removeKeys, writeJson } from '../../utils/storage';
import { getSpeechRecognition } from '../../utils/browserApis';

const DEFAULT_SERVICE = { title: 'Diagnóstico e Regulagem Padrão', laborPrice: 150 };
const RECENT_CLIENTS_COUNT = 3;

const COMMON_SERVICES = [
  {
    title: 'Regulagem Completa (Ação, tensor, oitavas, hidratação)',
    laborPrice: 160,
  },
  {
    title: 'Retífica, coroamento e polimento de trastes',
    laborPrice: 280,
  },
  {
    title: 'Confecção de nut artesanal em osso bovino',
    laborPrice: 140,
  },
  {
    title: 'Blindagem total das cavidades com cobre',
    laborPrice: 130,
  },
  {
    title: 'Colagem estrutural de cavalete / trinca de tampo',
    laborPrice: 350,
  },
  {
    title: 'Troca de cordas e limpeza da escala',
    laborPrice: 60,
  },
];

const DRAFT_KEY = 'luthier_os_wizard_draft';

interface WizardDraft {
  reportedIssue?: string;
  selectedClientId?: string;
}

const isWizardDraft = (value: unknown): value is WizardDraft =>
  isPlainObject<WizardDraft>(value);

const WIZARD_TITLE_ID = 'new-order-wizard-title';

type WizardFieldErrors = Partial<Record<'clientName' | 'instBrand' | 'instModel' | 'reportedIssue', string>>;

// Casca sempre montada (o <dialog> devolve o foco ao fechar). O conteúdo é montado
// a cada abertura, então o passo e os campos começam do zero.
// Clique no fundo não fecha (dados digitados); Escape fecha e o rascunho fica salvo.
export const NewOrderWizardModal: React.FC = () => {
  const { isNewOrderWizardOpen, setIsNewOrderWizardOpen } = useUi();
  return (
    <Modal
      open={isNewOrderWizardOpen}
      onClose={() => setIsNewOrderWizardOpen(false)}
      title="Nova Ordem de Serviço"
      variant="sheet"
      widthClassName="max-w-lg"
      hideHeader
      labelledById={WIZARD_TITLE_ID}
      dismissible={false}
    >
      <NewOrderWizardContent />
    </Modal>
  );
};

const NewOrderWizardContent: React.FC = () => {
  const { showToast } = useToast();
  const { openCamera } = useCamera();
  const { setIsNewOrderWizardOpen, newOrderPrefillClientId, setActiveOrderId } = useUi();
  const { orders, clients, createClient, instruments, createInstrument, createOrder } = useData();

  // Rascunho: só o defeito relatado e o cliente escolhido são restaurados.
  const [draft] = useState<WizardDraft>(() => readJson<WizardDraft>(DRAFT_KEY, {}, isWizardDraft));

  // Aberto pela ficha do cliente: cliente já escolhido, começa no passo 2.
  const prefillClientId =
    newOrderPrefillClientId && clients.some((c) => c.id === newOrderPrefillClientId)
      ? newOrderPrefillClientId
      : null;
  const [step, setStep] = useState<1 | 2 | 3>(prefillClientId ? 2 : 1);
  const [fieldErrors, setFieldErrors] = useState<WizardFieldErrors>({});

  // Client Selection / Quick Add
  const [selectedClientId, setSelectedClientId] = useState<string>(() =>
    prefillClientId ??
    (typeof draft.selectedClientId === 'string' &&
    clients.some((c) => c.id === draft.selectedClientId)
      ? draft.selectedClientId
      : '')
  );
  const [isAddingNewClient, setIsAddingNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');

  // Instrument Selection / Quick Add
  const [selectedInstrumentId, setSelectedInstrumentId] = useState<string>('');
  const [isAddingNewInstrument, setIsAddingNewInstrument] = useState(false);
  const [instType, setInstType] = useState<InstrumentType>('guitarra');
  const [instBrand, setInstBrand] = useState('');
  const [instModel, setInstModel] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);

  // Issue & Voice
  const [reportedIssue, setReportedIssue] = useState(() =>
    typeof draft.reportedIssue === 'string' ? draft.reportedIssue : ''
  );
  const [isListening, setIsListening] = useState(false);

  // Services & Timeline
  const [selectedServices, setSelectedServices] = useState<
    { title: string; laborPrice: number; selected: boolean }[]
  >(COMMON_SERVICES.map((s) => ({ ...s, selected: false })));
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState(5);
  const [priority, setPriority] = useState<'normal' | 'alta' | 'urgente'>('normal');

  // Resumo do passo 3: sem serviço marcado, vale o serviço padrão.
  const chosenServices = selectedServices.filter((s) => s.selected);
  const summaryServiceCount = Math.max(chosenServices.length, 1);
  const summaryTotal =
    chosenServices.length > 0
      ? chosenServices.reduce((sum, s) => sum + s.laborPrice, 0)
      : DEFAULT_SERVICE.laborPrice;

  // Passo 1: busca por nome/telefone/CPF; sem busca, os clientes com OS mais recente.
  const [clientQuery, setClientQuery] = useState('');
  const visibleClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (q) {
      const digits = q.replace(/\D/g, '');
      return clients.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (digits.length > 0 && c.phone.replace(/\D/g, '').includes(digits)) ||
          matchesCpfQuery(c.cpf, q)
      );
    }
    const lastVisit = new Map<string, string>();
    for (const o of orders) {
      const prev = lastVisit.get(o.clientId);
      if (!prev || o.entryDate > prev) lastVisit.set(o.clientId, o.entryDate);
    }
    const recent = [...clients]
      .sort((a, b) => (lastVisit.get(b.id) ?? b.createdAt).localeCompare(lastVisit.get(a.id) ?? a.createdAt))
      .slice(0, RECENT_CLIENTS_COUNT);
    // O cliente já escolhido (rascunho ou atalho da ficha) continua visível.
    const selected = clients.find((c) => c.id === selectedClientId);
    return selected && !recent.includes(selected) ? [selected, ...recent] : recent;
  }, [clientQuery, clients, orders, selectedClientId]);

  // Auto-save draft
  useEffect(() => {
    writeJson(DRAFT_KEY, { reportedIssue, selectedClientId });
  }, [reportedIssue, selectedClientId]);

  // Filter instruments belonging to selected client (cliente novo ainda não tem instrumentos)
  const clientInstruments = isAddingNewClient
    ? []
    : instruments.filter((i) => i.clientId === selectedClientId);
  const isNewInstrument = isAddingNewInstrument || clientInstruments.length === 0;

  // Trocar de cliente invalida o instrumento escolhido (ele pertence ao cliente anterior).
  const handleSelectClient = (clientId: string) => {
    triggerHaptic();
    setSelectedClientId(clientId);
    setSelectedInstrumentId('');
    setIsAddingNewInstrument(false);
  };

  const handlePhoneChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    let formatted = digits;
    if (digits.length > 2) {
      formatted = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    if (digits.length > 7) {
      formatted = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    setNewClientPhone(formatted);
  };

  const handleVoiceDictation = () => {
    triggerHaptic();
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      // Sem reconhecimento de voz: em produção avisa; o texto simulado é só para DEV.
      if (!import.meta.env.DEV) {
        showToast({
          title: 'Ditado por voz indisponível neste navegador',
          description: 'Digite o texto no campo.',
          type: 'warning',
        });
        return;
      }
      setReportedIssue((prev) =>
        prev
          ? `${prev}. Trastejamento na 5ª corda e ruído no potenciômetro de volume.`
          : 'Trastejamento na 5ª corda e ruído no potenciômetro de volume.'
      );
      showToast({
        title: 'Ditado simulado inserido',
        type: 'info',
      });
      return;
    }

    try {
      const SpeechRecognition = getSpeechRecognition();
      if (!SpeechRecognition) return;
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setReportedIssue((prev) => (prev ? `${prev}. ${transcript}` : transcript));
        triggerHaptic();
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleTakePhoto = () => {
    triggerHaptic();
    openCamera((url, caption, tag) => {
      const newPh: Photo = {
        id: newId('ph'),
        url,
        tag,
        caption: caption || 'Foto de entrada na oficina',
        timestamp: nowTimestamp(),
      };
      setPhotos((prev) => [newPh, ...prev]);
    }, 'entrada');
  };

  // Os passos 1 e 2 só validam. Cliente e instrumento novos são criados apenas em
  // "Abrir OS" (handleFinishOrder): abandonar o wizard não deixa registros órfãos.
  // Erro aparece no próprio campo (e também no toast); recalculado a cada "Próximo".
  const handleNextStep = () => {
    triggerHaptic();
    if (step === 1) {
      if (isAddingNewClient && !newClientName.trim()) {
        setFieldErrors({ clientName: 'Informe o nome do cliente.' });
        showToast({ title: 'Informe o nome do cliente', type: 'warning' });
        return;
      }
      if (!isAddingNewClient && !selectedClientId) {
        setFieldErrors({});
        showToast({ title: 'Selecione ou cadastre um cliente', type: 'warning' });
        return;
      }
      setFieldErrors({});
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  /** Instrumento e defeito preenchidos (erros no campo e no toast). */
  const validateStep2 = (): boolean => {
    const errors: WizardFieldErrors = {};
    if (isNewInstrument && !instBrand.trim()) errors.instBrand = 'Informe a marca.';
    if (isNewInstrument && !instModel.trim()) errors.instModel = 'Informe o modelo.';
    if (!reportedIssue.trim()) errors.reportedIssue = 'Descreva o defeito ou o serviço pedido.';
    setFieldErrors(errors);

    if (errors.instBrand || errors.instModel) {
      showToast({ title: 'Informe marca e modelo do instrumento', type: 'warning' });
      return false;
    }
    if (!isNewInstrument && !selectedInstrumentId) {
      showToast({ title: 'Selecione o instrumento ou cadastre outro', type: 'warning' });
      return false;
    }
    if (errors.reportedIssue) {
      showToast({ title: 'Informe o defeito relatado ou serviço', type: 'warning' });
      return false;
    }
    return true;
  };

  // Atalho do passo 2: abre a OS com o serviço padrão, prazo de 5 dias e prioridade normal.
  const handleQuickFinish = () => {
    if (validateStep2()) handleFinishOrder();
  };

  const handleFinishOrder = () => {
    triggerHaptic();

    // Instrumento existente precisa ser do cliente escolhido.
    if (!isAddingNewClient && !isNewInstrument) {
      const instrument = instruments.find((i) => i.id === selectedInstrumentId);
      if (!instrument || instrument.clientId !== selectedClientId) {
        showToast({
          title: 'Instrumento não pertence ao cliente',
          description: 'Volte ao passo 2 e escolha o instrumento novamente.',
          type: 'error',
        });
        setSelectedInstrumentId('');
        setStep(2);
        return;
      }
    }

    // Sem dados inventados: telefone e e-mail ficam vazios se não informados.
    const clientId = isAddingNewClient
      ? createClient({ name: newClientName.trim(), phone: newClientPhone.trim(), email: '' }).id
      : selectedClientId;

    const instrumentId = isNewInstrument
      ? createInstrument(
          {
            clientId,
            type: instType,
            brand: instBrand.trim(),
            model: instModel.trim(),
            stringsGauge: '0.10',
            tuningPreference: 'Padrão E',
            conditionNotes: reportedIssue,
          },
          [] // as fotos de entrada ficam só na OS, sem duplicar no instrumento
        ).id
      : selectedInstrumentId;

    const finalServices: ServiceItem[] = selectedServices
      .filter((s) => s.selected)
      .map((s) => ({
        id: newId('srv'),
        title: s.title,
        laborPrice: s.laborPrice,
        done: false,
        partsUsed: [],
      }));

    // Sem serviço escolhido (ou atalho "Abrir OS agora"): serviço padrão.
    if (finalServices.length === 0) {
      finalServices.push({ id: newId('srv'), ...DEFAULT_SERVICE, done: false, partsUsed: [] });
    }

    const estimatedDate = addDays(estimatedDeliveryDays);

    const created = createOrder(
      {
        priority,
        reportedIssue: reportedIssue.trim(),
        diagnosisNotes: 'Aguardando posicionamento na bancada.',
        estimatedDeliveryDate: estimatedDate,
        services: finalServices,
        photos,
      },
      clientId,
      instrumentId
    );

    // Clear draft
    removeKeys([DRAFT_KEY]);

    setIsNewOrderWizardOpen(false);
    setActiveOrderId(created.id);
  };

  return (
    <>
        {/* Header with 60-Second Badge */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-line-subtle bg-canvas/80">
          <div>
            <div className="flex items-center gap-2">
              <h2 id={WIZARD_TITLE_ID} className="font-bold text-sm text-ink-strong">
                Nova Ordem de Serviço
              </h2>
            </div>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Passo {step} de 3 · {step === 1 ? 'Cliente' : step === 2 ? 'Instrumento & Foto' : 'Serviços & Prazo'}
            </p>
          </div>
          <IconButton icon={X} label="Fechar" onClick={() => setIsNewOrderWizardOpen(false)} />
        </div>

        {/* Stepper Progress Bar */}
        <div className="w-full bg-surface-2 h-1">
          <div
            className="bg-amber-500 h-1 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Step Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* STEP 1: CLIENTE */}
          {step === 1 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                  1. Quem é o Músico / Cliente?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingNewClient(!isAddingNewClient);
                    setSelectedInstrumentId('');
                    setIsAddingNewInstrument(false);
                  }}
                  className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isAddingNewClient ? 'Escolher Existente' : 'Cadastrar Novo'}
                </button>
              </div>

              {isAddingNewClient ? (
                <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle space-y-3">
                  <div>
                    <TextField label="Nome Completo" error={fieldErrors.clientName}
 required
                      type="text"
                      // oxlint-disable-next-line jsx-a11y/no-autofocus -- campo principal de um diálogo/formulário aberto por ação do usuário.
                      autoFocus
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Ex: João Silva ou Banda Sol"
                    />
                  </div>
                  <div>
                    <TextField label="WhatsApp / Celular"
                      type="tel"
                      value={newClientPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="(11) 98765-4321"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <TextField
                    label="Buscar cliente"
                    type="search"
                    autoComplete="off"
                    value={clientQuery}
                    onChange={(e) => setClientQuery(e.target.value)}
                    placeholder="Nome, telefone ou CPF"
                  />
                  <p className="text-xs text-ink-muted">
                    {clientQuery.trim()
                      ? `${visibleClients.length} cliente(s) encontrado(s)`
                      : 'Atendidos recentemente:'}
                  </p>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {visibleClients.map((cli) => {
                      const isSelected = cli.id === selectedClientId;
                      return (
                        <button aria-pressed={isSelected}
                          key={cli.id}
                          type="button"
                          onClick={() => handleSelectClient(cli.id)}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-100 shadow-md ring-1 ring-amber-500'
                              : 'bg-surface-2/80 border-line/60 text-ink-soft hover:bg-surface-2'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-ink-strong">{cli.name}</p>
                            <p className="text-[11px] text-ink-muted">{cli.phone} · {cli.address || 'São Paulo'}</p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: INSTRUMENTO & FOTOS & DEFEITO */}
          {step === 2 && (
            <div className="space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">
                  2. Instrumento & Fotos de Entrada
                </span>
                {clientInstruments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsAddingNewInstrument(!isAddingNewInstrument)}
                    className="min-h-target px-2 -mr-2 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isAddingNewInstrument ? 'Instrumento Salvo' : 'Outro Instrumento'}
                  </button>
                )}
              </div>

              {/* Photos Capture (Fluxo Foto Primeiro) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
                    Fotos de Entrada ({photos.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleTakePhoto}
                    className="flex items-center gap-1.5 min-h-target px-3 text-xs font-bold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 bg-amber-50 dark:bg-amber-950/70 px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-800"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Fotografar Agora
                  </button>
                </div>

                {photos.length > 0 ? (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {photos.map((ph, idx) => (
                      <div
                        key={idx}
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-line shrink-0"
                      >
                        <img
                          src={ph.url}
                          alt="Foto OS"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setPhotos((p) => p.filter((_, i) => i !== idx))}
                          aria-label={`Remover foto ${idx + 1}`}
                          title={`Remover foto ${idx + 1}`}
                          className="absolute top-0 right-0 size-8 flex items-center justify-center rounded-bl-xl bg-black/70 text-white"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button type="button"
                    onClick={handleTakePhoto}
                    className="w-full block p-4 rounded-xl border border-dashed border-line bg-canvas/40 text-center cursor-pointer hover:border-amber-500 transition-colors"
                  >
                    <Camera className="w-6 h-6 text-ink-muted mx-auto mb-1" />
                    <p className="text-xs text-ink-muted">
                      Toque para registrar fotos do estado de entrada
                    </p>
                  </button>
                )}
              </div>

              {/* Existing instrument of this client or create */}
              {!isNewInstrument ? (
                <div className="space-y-2">
                  <p className="text-xs text-ink-muted">Instrumentos deste cliente:</p>
                  <div className="space-y-2">
                    {clientInstruments.map((inst) => {
                      const isSelected = inst.id === selectedInstrumentId;
                      return (
                        <button aria-pressed={isSelected}
                          key={inst.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic();
                            setSelectedInstrumentId(inst.id);
                          }}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-100 ring-1 ring-amber-500'
                              : 'bg-surface-2/80 border-line/60 text-ink-soft'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-ink-strong">
                              {inst.brand} {inst.model}
                            </p>
                            <p className="text-[11px] text-ink-muted capitalize">
                              {INSTRUMENT_TYPE_LABEL[inst.type]} · {inst.finishColor || 'Original'}
                            </p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-700 dark:text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-canvas border border-line-subtle space-y-3">
                  <fieldset className="min-w-0">
                    <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block mb-1.5">
                      Tipo de Instrumento
                    </legend>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'guitarra', label: 'Guitarra' },
                          { id: 'violao_aco', label: 'Violão Aço' },
                          { id: 'violao_nylon', label: 'Violão Nylon' },
                          { id: 'baixo', label: 'Baixo' },
                          { id: 'cavaquinho', label: 'Cavaquinho' },
                          { id: 'violino', label: 'Violino' },
                        ] as const
                      ).map((t) => (
                        <button aria-pressed={instType === t.id}
                          key={t.id}
                          type="button"
                          onClick={() => setInstType(t.id)}
                          className={`py-2 px-1 text-[11px] font-semibold rounded-lg border text-center transition-colors ${
                            instType === t.id
                              ? 'bg-amber-600 text-stone-950 border-amber-500'
                              : 'bg-surface border-line-subtle text-ink-soft hover:bg-surface-2'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <TextField label="Marca" error={fieldErrors.instBrand}
                        type="text"
                        value={instBrand}
                        onChange={(e) => setInstBrand(e.target.value)}
                        placeholder="Ex: Fender, Martin, Rozini"
                      />
                    </div>
                    <div>
                      <TextField label="Modelo" error={fieldErrors.instModel}
                        type="text"
                        value={instModel}
                        onChange={(e) => setInstModel(e.target.value)}
                        placeholder="Ex: Stratocaster, D-28"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Defeito Relatado with Voice Dictation */}
              <TextAreaField
                label="Defeito Relatado / Queixa do Cliente"
                required
                error={fieldErrors.reportedIssue}
                labelAction={
                  <button
                    type="button"
                    onClick={handleVoiceDictation}
                    aria-pressed={isListening}
                    className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full transition-colors ${
                      isListening
                        ? 'bg-rose-100 dark:bg-rose-900 text-rose-800 dark:text-rose-300 motion-safe:animate-pulse'
                        : 'bg-surface-2 text-amber-700 dark:text-amber-400 hover:bg-surface-3'
                    }`}
                  >
                    <Mic className="w-3 h-3" aria-hidden="true" />
                    {isListening ? 'Ouvindo...' : 'Falar'}
                  </button>
                }
                rows={2}
                value={reportedIssue}
                onChange={(e) => setReportedIssue(e.target.value)}
                placeholder="Ex: Trastejando na 7ª casa, ação muito alta, ruído no jack..."
              />
            </div>
          )}

          {/* STEP 3: SERVIÇOS & PRAZO & CONFIRMAÇÃO */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-soft block">
                3. Serviços & Prazo de Entrega
              </span>

              {/* Quick Services Checkboxes */}
              <fieldset className="min-w-0 space-y-1.5">
                <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
                  Serviços Sugeridos (Selecione os aplicáveis):
                </legend>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {selectedServices.map((svc, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setSelectedServices((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, selected: !s.selected } : s
                          )
                        );
                      }}
                      className={`w-full flex items-center justify-between min-h-target px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                        svc.selected
                          ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-100'
                          : 'bg-canvas border-line-subtle text-ink-soft hover:bg-stone-850'
                      }`}
                    >
                      <span className="truncate pr-2 font-medium">{svc.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-amber-700 dark:text-amber-400">
                          R$ {svc.laborPrice}
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            svc.selected
                              ? 'bg-amber-600 border-amber-500 text-stone-950'
                              : 'border-line-strong'
                          }`}
                        >
                          {svc.selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Delivery Days & Priority */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <fieldset className="min-w-0">
                  <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block mb-1">
                    Prazo Estimado
                  </legend>
                  <div className="flex items-center gap-1">
                    {[3, 5, 10].map((days) => (
                      <button aria-pressed={estimatedDeliveryDays === days}
                        key={days}
                        type="button"
                        onClick={() => setEstimatedDeliveryDays(days)}
                        className={`flex-1 min-h-target text-xs font-semibold rounded-lg border ${
                          estimatedDeliveryDays === days
                            ? 'bg-amber-600 text-stone-950 border-amber-500'
                            : 'bg-surface border-line-subtle text-ink-muted'
                        }`}
                      >
                        {days} dias
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="min-w-0">
                  <legend className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block mb-1">
                    Prioridade
                  </legend>
                  <div className="flex items-center gap-1">
                    {(['normal', 'alta', 'urgente'] as const).map((p) => (
                      <button aria-pressed={priority === p}
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`flex-1 min-h-target text-xs uppercase font-bold rounded-lg border capitalize ${
                          priority === p
                            ? p === 'urgente'
                              ? 'bg-rose-700 text-white border-rose-500'
                              : 'bg-amber-600 text-stone-950 border-amber-500'
                            : 'bg-surface border-line-subtle text-ink-muted'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              {/* Resumo antes de abrir */}
              <div className="p-3 rounded-xl bg-canvas border border-line text-xs space-y-1">
                <p className="text-ink-muted uppercase font-bold tracking-wider text-[11px]">Resumo</p>
                <p className="text-ink">
                  {summaryServiceCount} serviço{summaryServiceCount > 1 ? 's' : ''} · prazo de{' '}
                  {estimatedDeliveryDays} dias · prioridade {priority}
                </p>
                <p className="text-base font-black text-amber-700 dark:text-amber-400">
                  Total estimado: {formatBRL(summaryTotal)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="p-3 border-t border-line-subtle bg-canvas/90 flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setStep((s) => (s === 3 ? 2 : 1));
              }}
              className="min-h-target px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-soft text-xs font-semibold flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Voltar
            </button>
          )}

          {step === 2 ? (
            // Caminho rápido: serviço padrão e prazo de 5 dias; "Serviços" leva ao passo 3.
            <>
              <button
                type="button"
                onClick={handleNextStep}
                className="min-h-target px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-semibold flex items-center gap-1"
              >
                Serviços
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleQuickFinish}
                className="flex-1 min-h-target px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all"
              >
                <CheckCircle2 className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                Abrir OS agora
              </button>
            </>
          ) : step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="flex-1 min-h-target px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              Avançar para Passo {step + 1}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishOrder}
              className="flex-1 min-h-target px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 active:scale-95 transition-all"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[3]" />
              ABRIR ORDEM DE SERVIÇO AGORA
            </button>
          )}
        </div>
    </>
  );
};
