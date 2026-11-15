import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  User,
  Guitar,
  Camera,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Plus,
  Mic,
  Clock,
  Sparkles,
  Phone,
  Tag,
} from 'lucide-react';
import { InstrumentType, Photo, ServiceItem } from '../../types';
import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import { newId } from '../../utils/ids';
import { addDays, nowTimestamp } from '../../utils/dates';
import { isPlainObject, readJson, removeKeys, writeJson } from '../../utils/storage';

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

// Casca sempre montada (o <dialog> devolve o foco ao fechar). O conteúdo é montado
// a cada abertura, então o passo e os campos começam do zero.
// Clique no fundo não fecha (dados digitados); Escape fecha e o rascunho fica salvo.
export const NewOrderWizardModal: React.FC = () => {
  const { isNewOrderWizardOpen, setIsNewOrderWizardOpen } = useApp();
  return (
    <Modal
      open={isNewOrderWizardOpen}
      onClose={() => setIsNewOrderWizardOpen(false)}
      title="Nova Ordem de Serviço"
      variant="sheet"
      widthClassName="max-w-lg"
      panelClassName="max-h-[94dvh]"
      hideHeader
      labelledById={WIZARD_TITLE_ID}
      dismissible={false}
    >
      <NewOrderWizardContent />
    </Modal>
  );
};

const NewOrderWizardContent: React.FC = () => {
  const {
    setIsNewOrderWizardOpen,
    clients,
    createClient,
    instruments,
    createInstrument,
    createOrder,
    openCamera,
    setActiveOrderId,
    triggerHaptic,
    showToast,
  } = useApp();

  // Rascunho: só o defeito relatado e o cliente escolhido são restaurados.
  const [draft] = useState<WizardDraft>(() => readJson<WizardDraft>(DRAFT_KEY, {}, isWizardDraft));

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Client Selection / Quick Add
  const [selectedClientId, setSelectedClientId] = useState<string>(() =>
    typeof draft.selectedClientId === 'string' &&
    clients.some((c) => c.id === draft.selectedClientId)
      ? draft.selectedClientId
      : ''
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
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event: any) => {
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
  const handleNextStep = () => {
    triggerHaptic();
    if (step === 1) {
      if (isAddingNewClient && !newClientName.trim()) {
        showToast({ title: 'Informe o nome do cliente', type: 'warning' });
        return;
      }
      if (!isAddingNewClient && !selectedClientId) {
        showToast({ title: 'Selecione ou cadastre um cliente', type: 'warning' });
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (isNewInstrument && (!instBrand.trim() || !instModel.trim())) {
        showToast({ title: 'Informe marca e modelo do instrumento', type: 'warning' });
        return;
      }
      if (!isNewInstrument && !selectedInstrumentId) {
        showToast({ title: 'Selecione o instrumento ou cadastre outro', type: 'warning' });
        return;
      }

      if (!reportedIssue.trim()) {
        showToast({ title: 'Informe o defeito relatado ou serviço', type: 'warning' });
        return;
      }
      setStep(3);
    }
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
      .map((s, idx) => ({
        id: newId('srv'),
        title: s.title,
        laborPrice: s.laborPrice,
        done: false,
        partsUsed: [],
      }));

    // If no service selected, create one with default
    if (finalServices.length === 0) {
      finalServices.push({
        id: newId('srv'),
        title: 'Diagnóstico e Regulagem Padrão',
        laborPrice: 150,
        done: false,
        partsUsed: [],
      });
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
        <div className="flex items-center justify-between px-4 py-3 border-b border-stone-800 bg-stone-950/80">
          <div>
            <div className="flex items-center gap-2">
              <h2 id={WIZARD_TITLE_ID} className="font-bold text-sm text-white">
                Nova Ordem de Serviço
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800 text-[10px] font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" /> &lt; 60 segundos
              </span>
            </div>
            <p className="text-[11px] text-stone-400 mt-0.5">
              Passo {step} de 3 · {step === 1 ? 'Cliente' : step === 2 ? 'Instrumento & Foto' : 'Serviços & Prazo'}
            </p>
          </div>
          <IconButton icon={X} label="Fechar" onClick={() => setIsNewOrderWizardOpen(false)} />
        </div>

        {/* Stepper Progress Bar */}
        <div className="w-full bg-stone-800 h-1">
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
                <span className="text-xs font-bold uppercase tracking-wider text-stone-300">
                  1. Quem é o Músico / Cliente?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingNewClient(!isAddingNewClient);
                    setSelectedInstrumentId('');
                    setIsAddingNewInstrument(false);
                  }}
                  className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isAddingNewClient ? 'Escolher Existente' : 'Cadastrar Novo'}
                </button>
              </div>

              {isAddingNewClient ? (
                <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Ex: João Silva ou Banda Sol"
                      className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                      WhatsApp / Celular
                    </label>
                    <input
                      type="tel"
                      value={newClientPhone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="(11) 98765-4321"
                      className="w-full px-3 py-2.5 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-stone-400">
                    Selecione o cliente que está na oficina:
                  </p>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {clients.map((cli) => {
                      const isSelected = cli.id === selectedClientId;
                      return (
                        <button
                          key={cli.id}
                          type="button"
                          onClick={() => handleSelectClient(cli.id)}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-amber-950/60 border-amber-500 text-amber-100 shadow-md ring-1 ring-amber-500'
                              : 'bg-stone-800/80 border-stone-700/60 text-stone-300 hover:bg-stone-800'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-white">{cli.name}</p>
                            <p className="text-[11px] text-stone-400">{cli.phone} · {cli.address || 'São Paulo'}</p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />}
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
                <span className="text-xs font-bold uppercase tracking-wider text-stone-300">
                  2. Instrumento & Fotos de Entrada
                </span>
                {clientInstruments.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsAddingNewInstrument(!isAddingNewInstrument)}
                    className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {isAddingNewInstrument ? 'Instrumento Salvo' : 'Outro Instrumento'}
                  </button>
                )}
              </div>

              {/* Existing instrument of this client or create */}
              {!isNewInstrument ? (
                <div className="space-y-2">
                  <p className="text-xs text-stone-400">Instrumentos deste cliente:</p>
                  <div className="space-y-2">
                    {clientInstruments.map((inst) => {
                      const isSelected = inst.id === selectedInstrumentId;
                      return (
                        <button
                          key={inst.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic();
                            setSelectedInstrumentId(inst.id);
                          }}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-amber-950/60 border-amber-500 text-amber-100 ring-1 ring-amber-500'
                              : 'bg-stone-800/80 border-stone-700/60 text-stone-300'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-white">
                              {inst.brand} {inst.model}
                            </p>
                            <p className="text-[11px] text-stone-400 capitalize">
                              {inst.type.replace('_', ' ')} · {inst.finishColor || 'Original'}
                            </p>
                          </div>
                          {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-stone-950 border border-stone-800 space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1.5">
                      Tipo de Instrumento
                    </label>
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
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setInstType(t.id)}
                          className={`py-2 px-1 text-[11px] font-semibold rounded-lg border text-center transition-colors ${
                            instType === t.id
                              ? 'bg-amber-600 text-white border-amber-500'
                              : 'bg-stone-900 border-stone-800 text-stone-300 hover:bg-stone-800'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                        Marca
                      </label>
                      <input
                        type="text"
                        value={instBrand}
                        onChange={(e) => setInstBrand(e.target.value)}
                        placeholder="Ex: Fender, Martin, Rozini"
                        className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                        Modelo
                      </label>
                      <input
                        type="text"
                        value={instModel}
                        onChange={(e) => setInstModel(e.target.value)}
                        placeholder="Ex: Stratocaster, D-28"
                        className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-700 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Photos Capture (Fluxo Foto Primeiro) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                    Fotos de Entrada ({photos.length})
                  </label>
                  <button
                    type="button"
                    onClick={handleTakePhoto}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-950/70 px-2.5 py-1 rounded-lg border border-amber-800"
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
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-stone-700 shrink-0"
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
                  <div
                    onClick={handleTakePhoto}
                    className="p-4 rounded-xl border border-dashed border-stone-700 bg-stone-950/40 text-center cursor-pointer hover:border-amber-500 transition-colors"
                  >
                    <Camera className="w-6 h-6 text-stone-500 mx-auto mb-1" />
                    <p className="text-xs text-stone-400">
                      Toque para registrar fotos do estado de entrada
                    </p>
                  </div>
                )}
              </div>

              {/* Defeito Relatado with Voice Dictation */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                    Defeito Relatado / Queixa do Cliente *
                  </label>
                  <button
                    type="button"
                    onClick={handleVoiceDictation}
                    className={`flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full transition-colors ${
                      isListening
                        ? 'bg-rose-900 text-rose-300 animate-pulse'
                        : 'bg-stone-800 text-amber-400 hover:bg-stone-700'
                    }`}
                  >
                    <Mic className="w-3 h-3" />
                    {isListening ? 'Ouvindo...' : 'Falar'}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={reportedIssue}
                  onChange={(e) => setReportedIssue(e.target.value)}
                  placeholder="Ex: Trastejando na 7ª casa, ação muito alta, ruído no jack..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          )}

          {/* STEP 3: SERVIÇOS & PRAZO & CONFIRMAÇÃO */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-300 block">
                3. Serviços & Prazo de Entrega
              </span>

              {/* Quick Services Checkboxes */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Serviços Sugeridos (Selecione os aplicáveis):
                </label>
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
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left text-xs transition-colors ${
                        svc.selected
                          ? 'bg-amber-950/60 border-amber-500 text-amber-100'
                          : 'bg-stone-950 border-stone-800 text-stone-300 hover:bg-stone-850'
                      }`}
                    >
                      <span className="truncate pr-2 font-medium">{svc.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-amber-400">
                          R$ {svc.laborPrice}
                        </span>
                        <div
                          className={`w-4 h-4 rounded border flex items-center justify-center ${
                            svc.selected
                              ? 'bg-amber-600 border-amber-500 text-white'
                              : 'border-stone-600'
                          }`}
                        >
                          {svc.selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Days & Priority */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    Prazo Estimado
                  </label>
                  <div className="flex items-center gap-1">
                    {[3, 5, 10].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setEstimatedDeliveryDays(days)}
                        className={`flex-1 py-2 text-xs font-semibold rounded-lg border ${
                          estimatedDeliveryDays === days
                            ? 'bg-amber-600 text-white border-amber-500'
                            : 'bg-stone-900 border-stone-800 text-stone-400'
                        }`}
                      >
                        {days} dias
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    Prioridade
                  </label>
                  <div className="flex items-center gap-1">
                    {(['normal', 'alta', 'urgente'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`flex-1 py-2 text-[10px] uppercase font-bold rounded-lg border capitalize ${
                          priority === p
                            ? p === 'urgente'
                              ? 'bg-rose-600 text-white border-rose-500'
                              : 'bg-amber-600 text-white border-amber-500'
                            : 'bg-stone-900 border-stone-800 text-stone-400'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="p-3 border-t border-stone-800 bg-stone-950/90 flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setStep((s) => (s - 1) as any);
              }}
              className="py-3 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" /> Voltar
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="flex-1 py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              Avançar para Passo {step + 1}
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinishOrder}
              className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/50 active:scale-95 transition-all"
            >
              <CheckCircle2 className="w-4 h-4 stroke-[3]" />
              ABRIR ORDEM DE SERVIÇO AGORA
            </button>
          )}
        </div>
    </>
  );
};
