/**
 * APIs de navegador que ainda não são padrão em todos os motores (prefixo webkit no Safari/Chrome).
 * Tipos mínimos, só com o que o app usa.
 */

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  start(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

type WindowWithVendorApis = typeof window & {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
  webkitAudioContext?: typeof AudioContext;
};

/** Construtor do reconhecimento de voz, ou `undefined` se o navegador não suporta. */
export function getSpeechRecognition(): SpeechRecognitionCtor | undefined {
  const w = window as WindowWithVendorApis;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Construtor do AudioContext (com fallback webkit), ou `undefined`. */
export function getAudioContext(): typeof AudioContext | undefined {
  const w = window as WindowWithVendorApis;
  return w.AudioContext ?? w.webkitAudioContext;
}
