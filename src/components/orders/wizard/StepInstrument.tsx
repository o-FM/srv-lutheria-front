import React from 'react';
import { INSTRUMENT_TYPE_LABEL } from '../../../domain/orderStatus';
import { TextField, TextAreaField } from '../../ui/Field';
import { triggerHaptic } from '../../../utils/haptics';
import {
  X,
  Camera,
  CheckCircle2,
  Plus,
  Mic,
} from 'lucide-react';
import type { NewOrderWizardState } from './useNewOrderWizard';

/** Passo 2: fotos de entrada, instrumento e defeito relatado (com ditado). */
export const StepInstrument: React.FC<{ wizard: NewOrderWizardState }> = ({ wizard }) => {
  const { fieldErrors, setSelectedInstrumentId, setIsAddingNewInstrument, clientInstruments, isAddingNewInstrument, photos, setPhotos, handleTakePhoto, isNewInstrument, selectedInstrumentId, instType, setInstType, instBrand, setInstBrand, instModel, setInstModel, handleVoiceDictation, isListening, reportedIssue, setReportedIssue } = wizard;
  return (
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
                  loading="lazy"
                  decoding="async"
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
  );
};
