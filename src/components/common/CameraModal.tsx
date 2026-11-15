import React, { useState, useRef, useEffect } from 'react';
import { TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { triggerHaptic } from '../../utils/haptics';
import { downscaleToDataUrl } from '../../utils/image';
import type { PhotoTag } from '../../types';
import { getSpeechRecognition } from '../../utils/browserApis';
import {
  Camera,
  Check,
  Upload,
  Mic,
} from 'lucide-react';

const PRESET_PHOTOS = [
  {
    name: 'Tampo com Fissura',
    tag: 'detalhe_defeito' as const,
    caption: 'Fissura estrutural de 4cm no tampo harmônico próximo ao cavalete',
    url: 'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?w=700&auto=format&fit=crop&q=80',
  },
  {
    name: 'Trastes Desgastados',
    tag: 'diagnostico' as const,
    caption: 'Desgaste e cavidades nos trastes 1 a 5 necessitando retífica',
    url: 'https://images.unsplash.com/photo-1516924962500-2b4b3b99ea02?w=700&auto=format&fit=crop&q=80',
  },
  {
    name: 'Blindagem na Bancada',
    tag: 'bancada' as const,
    caption: 'Aplicação de fita de cobre com continuidade aterrada na cavidade',
    url: 'https://images.unsplash.com/photo-1564186763535-ebb21ef5277f?w=700&auto=format&fit=crop&q=80',
  },
  {
    name: 'Pestana de Osso Concluída',
    tag: 'finalizado' as const,
    caption: 'Nut esculpido artesanalmente em osso bovino, polido e regulado',
    url: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=700&auto=format&fit=crop&q=80',
  },
  {
    name: 'Inspeção do Tensor',
    tag: 'diagnostico' as const,
    caption: 'Porca do tensor lubrificada e aliviada sob a campânula',
    url: 'https://images.unsplash.com/photo-1550985616-10810253b84d?w=700&auto=format&fit=crop&q=80',
  },
];

const stopStream = (stream: MediaStream | null) => {
  stream?.getTracks().forEach((track) => track.stop());
};

// Casca sempre montada (o <dialog> devolve o foco ao fechar). O conteúdo é montado
// a cada abertura (estado limpo) e desmontado ao fechar, o que também desliga a webcam.
export const CameraModal: React.FC = () => {
  const { isCameraModalOpen, closeCamera } = useCamera();
  return (
    <Modal
      open={isCameraModalOpen}
      onClose={closeCamera}
      title={
        <span className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-amber-700 dark:text-amber-500" aria-hidden="true" />
          Câmera da Bancada
        </span>
      }
      variant="sheet"
      widthClassName="max-w-lg"
    >
      <CameraContent />
    </Modal>
  );
};

const CameraContent: React.FC = () => {
  const { showToast } = useToast();
  const { closeCamera, cameraCallback, cameraDefaultTag } = useCamera();

  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [tag, setTag] = useState<PhotoTag>(cameraDefaultTag);
  const [isWebcamActive, setIsWebcamActive] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);

  // Ao fechar (desmontar), desliga a câmera.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // O <video> só existe depois que isWebcamActive vira true: liga o stream aqui.
  useEffect(() => {
    const video = videoRef.current;
    if (!isWebcamActive || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    video.play().catch(() => {
      // autoplay bloqueado: o usuário ainda pode usar galeria ou câmera nativa
    });
  }, [isWebcamActive]);

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 } },
        audio: false,
      });
      // A câmera foi fechada enquanto o navegador pedia permissão: não deixa a câmera ligada.
      if (!isMountedRef.current) {
        stopStream(stream);
        return;
      }
      streamRef.current = stream;
      setIsWebcamActive(true);
    } catch {
      showToast({
        title: 'Câmera nativa não disponível',
        description: 'Você pode enviar uma foto da galeria do aparelho.',
        type: 'info',
      });
    }
  };

  const showPhotoError = () => {
    showToast({
      title: 'Não foi possível processar a foto',
      description: 'Tente outra imagem ou use a câmera ao vivo.',
      type: 'error',
    });
  };

  const captureWebcamFrame = async () => {
    if (!videoRef.current) return;
    triggerHaptic();
    try {
      setSelectedPhotoUrl(await downscaleToDataUrl(videoRef.current));
    } catch {
      showPhotoError();
      return;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsWebcamActive(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!file) return;
    triggerHaptic();
    try {
      setSelectedPhotoUrl(await downscaleToDataUrl(file));
      setCaption(`Foto de ${file.name.replace(/\.[^/.]+$/, '')}`);
    } catch {
      showPhotoError();
    }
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

  const handleConfirm = () => {
    if (!selectedPhotoUrl) return;
    triggerHaptic();
    if (cameraCallback) {
      cameraCallback(selectedPhotoUrl, caption.trim(), tag);
    }
    closeCamera();
  };

  return (
    <>
        {/* Viewport / Preview Area */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Main preview or active camera */}
          <div className="relative aspect-[4/3] bg-canvas rounded-2xl overflow-hidden border border-line-subtle flex items-center justify-center">
            {selectedPhotoUrl ? (
              <img
                src={selectedPhotoUrl}
                alt="Foto selecionada"
                className="w-full h-full object-cover"
              />
            ) : isWebcamActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-6 space-y-3">
                <div className="w-16 h-16 rounded-full bg-surface border border-line-subtle mx-auto flex items-center justify-center text-amber-700 dark:text-amber-500 shadow-inner">
                  <Camera className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Pronto para fotografar
                  </p>
                  <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                    Tire uma foto ao vivo ou selecione uma do aparelho.
                  </p>
                </div>
              </div>
            )}

            {/* In-viewport shutter button if webcam active */}
            {isWebcamActive && (
              <button
                type="button"
                onClick={captureWebcamFrame}
                aria-label="Tirar foto"
                title="Tirar foto"
                className="absolute bottom-4 left-1/2 -translate-x-1/2 w-14 h-14 rounded-full bg-white border-4 border-amber-600 shadow-2xl flex items-center justify-center active:scale-95"
              >
                <div className="w-10 h-10 rounded-full bg-amber-600" />
              </button>
            )}
          </div>

          {/* Quick Capture Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            {!isWebcamActive ? (
              <button
                type="button"
                onClick={startWebcam}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-semibold border border-line active:scale-95 transition-all"
              >
                <Camera className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                Abrir Câmera ao Vivo
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopStream(streamRef.current);
                  streamRef.current = null;
                  setIsWebcamActive(false);
                }}
                className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-surface-2 text-ink-soft text-xs font-semibold"
              >
                Cancelar Câmera
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-semibold border border-line active:scale-95 transition-all"
            >
              <Upload className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              Galeria / Arquivo
            </button>
            {/* Galeria: sem `capture`, para o celular oferecer as fotos já tiradas */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => nativeCameraInputRef.current?.click()}
              className="col-span-2 flex items-center justify-center gap-2 min-h-target px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-xs font-semibold border border-line active:scale-95 transition-all"
            >
              <Camera className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              Câmera Nativa do Celular
            </button>
            <input
              ref={nativeCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {/* Lutherie Quick Test Presets (Instant Desktop Simulation) */}
          {import.meta.env.DEV && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
                Exemplos Rápidos de Bancada (1 toque)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESET_PHOTOS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setSelectedPhotoUrl(preset.url);
                    setTag(preset.tag);
                    setCaption(preset.caption);
                  }}
                  className={`text-left p-2 rounded-xl border text-xs transition-all ${
                    selectedPhotoUrl === preset.url
                      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-600 text-amber-900 dark:text-amber-200 shadow-sm'
                      : 'bg-surface-2/80 border-line/60 text-ink-soft hover:bg-surface-2'
                  }`}
                >
                  <p className="font-semibold truncate">{preset.name}</p>
                  <span className="text-[10px] text-amber-500/90 capitalize">{preset.tag}</span>
                </button>
              ))}
            </div>
          </div>
          )}

          {/* Tags & Caption (Only if photo is chosen) */}
          {selectedPhotoUrl && (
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
          )}
        </div>

        {/* Footer sticky */}
        <div className="p-3 border-t border-line-subtle bg-canvas/80 flex items-center gap-2">
          <button
            type="button"
            onClick={closeCamera}
            className="flex-1 min-h-target px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-soft text-xs font-semibold transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!selectedPhotoUrl}
            onClick={handleConfirm}
            className={`flex-1 min-h-target px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md ${
              selectedPhotoUrl
                ? 'bg-amber-600 hover:bg-amber-500 text-stone-950 active:scale-95'
                : 'bg-surface-2 text-ink-muted cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4 stroke-[3]" />
            Salvar Foto na OS
          </button>
        </div>
    </>
  );
};
