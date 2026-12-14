import React from 'react';
import { useState } from 'react';
import { TextField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { triggerHaptic } from '../../utils/haptics';
import type { PhotoTag } from '../../types';
import { getSpeechRecognition } from '../../utils/browserApis';
import {
  Mic,
} from 'lucide-react';

interface PhotoDetailsFormProps {
  tag: PhotoTag;
  setTag: (tag: PhotoTag) => void;
  caption: string;
  setCaption: React.Dispatch<React.SetStateAction<string>>;
}

/** Etapa da foto e legenda técnica (com ditado por voz), depois que a foto foi escolhida. */
export const PhotoDetailsForm: React.FC<PhotoDetailsFormProps> = ({ tag, setTag, caption, setCaption }) => {
  const { showToast } = useToast();
  const [isListening, setIsListening] = useState<boolean>(false);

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
      setCaption((prev) => (prev ? `${prev}. Nivelamento conferido com régua entalhada.` : 'Nivelamento conferido com régua entalhada na bancada.'));
      showToast({
        title: 'Ditado simulado inserido',
        description: 'Texto de observação preenchido com sucesso.',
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
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setCaption((prev) => (prev ? `${prev}. ${transcript}` : transcript));
        triggerHaptic();
      };

      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <div className="space-y-3 pt-2 border-t border-line-subtle animate-in fade-in">
      <fieldset className="min-w-0">
        <legend className="block text-[11px] font-bold text-ink-muted uppercase tracking-wider mb-1.5">
          Etapa / Categoria da Foto
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'entrada', label: 'Entrada' },
              { id: 'diagnostico', label: 'Diagnóstico' },
              { id: 'bancada', label: 'Em Andamento' },
              { id: 'finalizado', label: 'Antes & Depois' },
              { id: 'detalhe_defeito', label: 'Defeito' },
            ] as const
          ).map((item) => (
            <button aria-pressed={tag === item.id}
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic();
                setTag(item.id);
              }}
              className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                tag === item.id
                  ? 'bg-amber-600 text-stone-950 font-semibold shadow-sm'
                  : 'bg-surface-2 text-ink-soft hover:bg-surface-3'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <TextField
          label="Legenda Técnica"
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
              {isListening ? 'Ouvindo...' : 'Ditado por voz'}
            </button>
          }
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Ex: Fissura de 3cm no cavalete após limpeza..."
        />
      </div>
    </div>
  );
};
