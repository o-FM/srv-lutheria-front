import React from 'react';
import { useUi } from '../../context/UiContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  X,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { IconButton } from '../ui/IconButton';
import { useNewOrderWizard } from './wizard/useNewOrderWizard';
import { StepClient } from './wizard/StepClient';
import { StepInstrument } from './wizard/StepInstrument';
import { StepServices } from './wizard/StepServices';


const WIZARD_TITLE_ID = 'new-order-wizard-title';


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
  const wizard = useNewOrderWizard();
  const { step, setStep, setIsNewOrderWizardOpen, handleNextStep, handleQuickFinish, handleFinishOrder } = wizard;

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
            <StepClient wizard={wizard} />
          )}

          {/* STEP 2: INSTRUMENTO & FOTOS & DEFEITO */}
          {step === 2 && (
            <StepInstrument wizard={wizard} />
          )}

          {/* STEP 3: SERVIÇOS & PRAZO & CONFIRMAÇÃO */}
          {step === 3 && (
            <StepServices wizard={wizard} />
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
