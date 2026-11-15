import React from 'react';
import { useEffect, useState } from 'react';
import { IconButton } from '../ui/IconButton';
import { useToast } from '../../context/ToastContext';
import { triggerHaptic } from '../../utils/haptics';
import {
  Clock,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';

const TIMER_PRESETS = [
  { label: 'Titebond (30m)', seconds: 30 * 60 },
  { label: 'Verniz (60m)', seconds: 60 * 60 },
  { label: 'Cianoacrilato (10m)', seconds: 10 * 60 },
] as const;

const TIMER_DONE_VIBRATION = [200, 100, 200];
const BEEP_HZ = 880;
const BEEP_SECONDS = 0.6;

/** Fim do timer: vibra e toca um bipe curto (a bancada costuma estar barulhenta). */
function alertTimerDone(): void {
  try {
    navigator.vibrate?.(TIMER_DONE_VIBRATION);
  } catch {
    // sem vibração no aparelho
  }
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = BEEP_HZ;
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + BEEP_SECONDS);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + BEEP_SECONDS);
    osc.onended = () => void ctx.close();
  } catch {
    // sem áudio: o toast e a vibração bastam
  }
}

/** Mantém a tela acesa enquanto `active` (o timer corre com o celular parado na bancada). */
function useScreenWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) void lock.release();
        else sentinel = lock;
      } catch {
        // negado (bateria fraca, aba em segundo plano): segue sem
      }
    };
    // O lock cai quando a aba fica oculta; pede de novo ao voltar.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release();
    };
  }, [active]);
}

/** Intervalo de atualização do mostrador; o tempo vem do relógio, não da contagem de ticks. */
const TICK_MS = 250;

const formatTimer = (total: number): string => {
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
};

/**
 * Timer de prensa / secagem. Guarda o instante-alvo (deadline): com a aba em segundo plano
 * o navegador atrasa os intervalos, mas o tempo restante continua certo.
 */
export const BenchTimer: React.FC = () => {
  const { showToast } = useToast();
  const [presetSeconds, setPresetSeconds] = useState<number>(TIMER_PRESETS[0].seconds);
  // Pausado: quanto falta. Rodando: o instante em que acaba.
  const [remainingMs, setRemainingMs] = useState<number>(TIMER_PRESETS[0].seconds * 1000);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const isTimerRunning = deadline !== null;
  const timerSeconds = Math.max(0, Math.ceil((deadline !== null ? deadline - now : remainingMs) / 1000));

  useEffect(() => {
    if (deadline === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t < deadline) return;
      setDeadline(null);
      setRemainingMs(0);
      alertTimerDone();
      showToast({
        title: 'Tempo de prensa / secagem esgotado!',
        description: 'Verifique a cola ou acabamento do instrumento na bancada.',
        type: 'warning',
        duration: 8000,
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [deadline, showToast]);

  useScreenWakeLock(isTimerRunning);

  const toggleTimer = () => {
    triggerHaptic();
    const t = Date.now();
    if (deadline !== null) {
      setRemainingMs(Math.max(0, deadline - t));
      setDeadline(null);
      return;
    }
    if (remainingMs <= 0) return;
    setNow(t);
    setDeadline(t + remainingMs);
  };

  const selectPreset = (seconds: number) => {
    triggerHaptic();
    setDeadline(null);
    setPresetSeconds(seconds);
    setRemainingMs(seconds * 1000);
  };

  return (
    <div className="p-4 rounded-2xl bg-surface border border-line-subtle space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-ink-soft">
          <Clock className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Timer de Prensa / Secagem
          </span>
        </div>
        <span className="text-xl font-mono font-black text-amber-400">
          {formatTimer(timerSeconds)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTimer}
          className={`flex-1 min-h-target-bench px-4 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-colors ${
            isTimerRunning
              ? 'bg-amber-600 hover:bg-amber-500 text-stone-950'
              : 'bg-emerald-700 hover:bg-emerald-800 text-white'
          }`}
        >
          {isTimerRunning ? (
            <>
              <Pause className="w-4 h-4" /> Pausar
            </>
          ) : (
            <>
              <Play className="w-4 h-4" /> Iniciar Cronômetro
            </>
          )}
        </button>
        <IconButton
          tone="ghost"
          size="bench"
          icon={RotateCcw}
          label="Reiniciar timer"
          onClick={() => selectPreset(presetSeconds)}
        />
      </div>

      <div className="flex gap-2">
        {TIMER_PRESETS.map((p) => (
          <button
            key={p.seconds}
            type="button"
            aria-pressed={presetSeconds === p.seconds}
            onClick={() => selectPreset(p.seconds)}
            className={`flex-1 min-h-target-bench px-2 rounded-xl border text-xs font-semibold leading-tight ${
              presetSeconds === p.seconds
                ? 'bg-amber-950 border-amber-600 text-amber-200'
                : 'bg-canvas hover:bg-surface-2 border-line text-ink-soft'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
};
