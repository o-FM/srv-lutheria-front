import { useState, useEffect, useMemo, useRef } from 'react';
import { matchesCpfQuery } from '../../../utils/cpfValidator';
import { formatPhoneInput } from '../../../utils/phone';
import { useToast } from '../../../context/ToastContext';
import { useCamera } from '../../../context/CameraContext';
import { useUi } from '../../../context/UiContext';
import { useData } from '../../../context/DataContext';
import { triggerHaptic } from '../../../utils/haptics';
import { InstrumentType, Photo, ServiceItem } from '../../../types';
import { newId } from '../../../utils/ids';
import { addDays, nowTimestamp } from '../../../utils/dates';
import { isPlainObject, readJson, removeKeys, writeJson } from '../../../utils/storage';
import { getSpeechRecognition } from '../../../utils/browserApis';

const DEFAULT_SERVICE = { title: 'Diagnóstico e Regulagem Padrão', laborPrice: 150 };
const RECENT_CLIENTS_COUNT = 3;

const COMMON_SERVICES = [
  { title: 'Regulagem Completa (Ação, tensor, oitavas, hidratação)', laborPrice: 160 },
  { title: 'Retífica, coroamento e polimento de trastes', laborPrice: 280 },
  { title: 'Confecção de nut artesanal em osso bovino', laborPrice: 140 },
  { title: 'Blindagem total das cavidades com cobre', laborPrice: 130 },
  { title: 'Colagem estrutural de cavalete / trinca de tampo', laborPrice: 350 },
  { title: 'Troca de cordas e limpeza da escala', laborPrice: 60 },
];

const DRAFT_KEY = 'luthier_os_wizard_draft';
/** Espera depois da última tecla para gravar o rascunho. */
const DRAFT_SAVE_DELAY_MS = 500;

interface WizardDraft {
  reportedIssue?: string;
  selectedClientId?: string;
}

const isWizardDraft = (value: unknown): value is WizardDraft =>
  isPlainObject<WizardDraft>(value);

type WizardFieldErrors = Partial<Record<'clientName' | 'instBrand' | 'instModel' | 'reportedIssue', string>>;

/** Estado e ações do wizard de nova OS (os passos só exibem; o estado sobrevive à troca de passo). */
export function useNewOrderWizard() {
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

  // Rascunho gravado 500 ms depois da última mudança. O pendente é gravado ao fechar o wizard
  // (Escape logo após digitar), exceto quando a OS foi aberta: aí o rascunho foi apagado de propósito.
  const pendingDraftRef = useRef<WizardDraft | null>(null);
  useEffect(() => {
    pendingDraftRef.current = { reportedIssue, selectedClientId };
    const id = setTimeout(() => {
      if (pendingDraftRef.current) writeJson(DRAFT_KEY, pendingDraftRef.current);
      pendingDraftRef.current = null;
    }, DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [reportedIssue, selectedClientId]);
  useEffect(
    () => () => {
      if (pendingDraftRef.current) writeJson(DRAFT_KEY, pendingDraftRef.current);
    },
    []
  );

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

  const handlePhoneChange = (val: string) => setNewClientPhone(formatPhoneInput(val));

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
    pendingDraftRef.current = null;
    removeKeys([DRAFT_KEY]);

    setIsNewOrderWizardOpen(false);
    setActiveOrderId(created.id);
  };

  return {
    step,
    setStep,
    fieldErrors,
    isAddingNewClient,
    setIsAddingNewClient,
    setSelectedInstrumentId,
    setIsAddingNewInstrument,
    newClientName,
    setNewClientName,
    newClientPhone,
    handlePhoneChange,
    clientQuery,
    setClientQuery,
    visibleClients,
    selectedClientId,
    handleSelectClient,
    clientInstruments,
    isAddingNewInstrument,
    photos,
    setPhotos,
    handleTakePhoto,
    isNewInstrument,
    selectedInstrumentId,
    instType,
    setInstType,
    instBrand,
    setInstBrand,
    instModel,
    setInstModel,
    handleVoiceDictation,
    isListening,
    reportedIssue,
    setReportedIssue,
    selectedServices,
    setSelectedServices,
    estimatedDeliveryDays,
    setEstimatedDeliveryDays,
    priority,
    setPriority,
    summaryServiceCount,
    summaryTotal,
    handleNextStep,
    handleQuickFinish,
    handleFinishOrder,
    setIsNewOrderWizardOpen,
  };
}

export type NewOrderWizardState = ReturnType<typeof useNewOrderWizard>;
