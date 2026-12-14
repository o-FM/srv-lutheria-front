const HAPTIC_PULSE_MS = 20;

/** Vibração curta de confirmação (quando o aparelho suporta). */
export function triggerHaptic(): void {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(HAPTIC_PULSE_MS);
  } catch {
    // Alguns navegadores lançam sem gesto do usuário; a vibração é opcional.
  }
}
