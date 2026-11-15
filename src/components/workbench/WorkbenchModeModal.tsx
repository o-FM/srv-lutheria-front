import { IconButton } from '../ui/IconButton';
import React, { useState, useEffect } from 'react';
import { STATUS_LABEL } from '../../domain/orderStatus';
import { StatusBadge } from '../ui/StatusBadge';
import { useConfirm } from '../ui/ConfirmDialog';
import { nextStatus } from '../../domain/orderRules';
import { Modal } from '../ui/Modal';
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
  Clock,
  Play,
  Pause,
  RotateCcw,
} from 'lucide-react';

const WORKBENCH_TITLE_ID = 'workbench-title';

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

// Casca sempre montada (o <dialog> devolve o foco ao fechar). Os hooks ficam em
// WorkbenchContent, que é montado a cada abertura (estado e timer começam do zero).
export const WorkbenchModeModal: React.FC = () => {
  const { isWorkbenchModeOpen, setIsWorkbenchModeOpen, currentRole } = useUi();
  return (
    <Modal
      open={isWorkbenchModeOpen && currentRole === 'luthier'}
      onClose={() => setIsWorkbenchModeOpen(false)}
      title="Modo Bancada Luthier"
      variant="full"
      hideHeader
      labelledById={WORKBENCH_TITLE_ID}
      panelClassName="dark bg-canvas p-2 sm:p-4"
    >
      <WorkbenchContent />
    </Modal>
  );
};

const WorkbenchContent: React.FC = () => {
  const { showToast } = useToast();
  const { openCamera } = useCamera();
  const { setIsWorkbenchModeOpen } = useUi();
  const { orders, instruments, clients, advanceOrderStatus, toggleServiceDone, addOrderPhoto, instrumentById } = useData();

  // Find active orders on bench (em_execucao, diagnostico, recebido)
  const benchOrders = orders.filter(
    (o) => o.status === 'em_execucao' || o.status === 'diagnostico' || o.status === 'recebido'
  );

  const [selectedOrderId, setSelectedOrderId] = useState<string>(benchOrders[0]?.id ?? '');
  const [confirm, confirmDialog] = useConfirm();

  // Timer de prensa / secagem: o reset volta ao preset escolhido.
  const [presetSeconds, setPresetSeconds] = useState(TIMER_PRESETS[0].seconds);
  const [timerSeconds, setTimerSeconds] = useState(TIMER_PRESETS[0].seconds);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    if (isTimerRunning && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => prev - 1);
      }, 1000);
    } else if (timerSeconds === 0 && isTimerRunning) {
      // oxlint-disable-next-line react/set-state-in-effect -- o fim do timer é detectado aqui; a 3.11 troca por timestamp-alvo.
      setIsTimerRunning(false);
      alertTimerDone();
      showToast({
        title: 'Tempo de prensa / secagem esgotado!',
        description: 'Verifique a cola ou acabamento do instrumento na bancada.',
        type: 'warning',
        duration: 8000,
      });
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds, showToast]);

  useScreenWakeLock(isTimerRunning);

  const selectPreset = (seconds: number) => {
    triggerHaptic();
    setIsTimerRunning(false);
    setPresetSeconds(seconds);
    setTimerSeconds(seconds);
  };

  // A OS escolhida continua visível depois de avançar (sai da lista de bancada).
  const currentOrder = orders.find((o) => o.id === selectedOrderId) ?? benchOrders[0];
  const instrument = instruments.find((i) => i.id === currentOrder?.instrumentId);
  const client = clients.find((c) => c.id === currentOrder?.clientId);

  const formatTimer = (total: number) => {
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTakePhoto = () => {
    triggerHaptic();
    openCamera((url, caption, tag) => {
      if (currentOrder) {
        addOrderPhoto(currentOrder.id, {
          url,
          tag,
          caption: caption || 'Registro rápido na bancada de trabalho',
        });
      }
    }, 'bancada');
  };

  // Avançar na bancada pede confirmação: um toque com a mão suja não muda a OS sozinho.
  const handleAdvance = async () => {
    if (!currentOrder) return;
    triggerHaptic();
    const next = nextStatus(currentOrder.status);
    const ok = await confirm({
      title: next ? `Avançar para ${STATUS_LABEL[next]}?` : 'Avançar status?',
      description: `OS #${currentOrder.orderNumber} · ${instrument?.brand ?? ''} ${instrument?.model ?? ''}`,
      confirmLabel: 'Avançar',
      tone: 'success',
    });
    if (ok) advanceOrderStatus(currentOrder.id);
  };

  return (
    <>
      {confirmDialog}
      {/* Top Bar with Big Exit Touch Target */}
      <div className="flex items-center justify-between p-2 pb-3 border-b border-line-subtle">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-amber-500" aria-hidden="true" />
          <h2
            id={WORKBENCH_TITLE_ID}
            className="text-base sm:text-lg font-black tracking-tight text-amber-200 uppercase"
          >
            Modo Bancada Luthier
          </h2>
          <span className="text-[11px] font-semibold text-ink-muted bg-surface-2 px-2 py-0.5 rounded-full">
            Toques Grandes
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic();
            setIsWorkbenchModeOpen(false);
          }}
          className="min-h-target-bench px-5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-sm font-bold border border-line flex items-center gap-2 active:scale-95"
        >
          <X className="w-5 h-5" aria-hidden="true" />
          Sair do Modo
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto space-y-4 py-3 max-w-2xl mx-auto w-full">
        {/* Instrument Selector on Bench */}
        <div className="space-y-1.5">
          <p id="bench-selector-label" className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
            Instrumento Atual na Bancada:
          </p>
          {benchOrders.length === 0 && (
            <p className="text-sm text-ink-muted">Nenhuma OS recebida, em diagnóstico ou em execução.</p>
          )}
          <div role="group" aria-labelledby="bench-selector-label" className="flex gap-2 overflow-x-auto pb-1">
            {benchOrders.map((ord) => {
              const inst = instrumentById.get(ord.instrumentId);
              const isSelected = ord.id === selectedOrderId;
              return (
                <button aria-pressed={isSelected}
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setSelectedOrderId(ord.id);
                  }}
                  className={`min-h-target-bench px-3 py-2 rounded-xl border text-left shrink-0 transition-all ${
                    isSelected
                      ? 'bg-amber-900/60 border-amber-500 text-amber-100 shadow-md ring-2 ring-amber-500/30'
                      : 'bg-surface border-line-subtle text-ink-soft hover:bg-stone-850'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-amber-400">
                      OS #{ord.orderNumber}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-ink-muted">
                      · {STATUS_LABEL[ord.status]}
                    </span>
                  </div>
                  <p className="text-xs font-semibold truncate max-w-[160px]">
                    {inst?.brand} {inst?.model}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Big Instrument Card with Setup Specs */}
        {currentOrder && (
          <div className="bg-surface/90 border border-line-subtle rounded-2xl p-4 shadow-xl space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-mono font-bold text-amber-500">
                  OS #{currentOrder.orderNumber}
                </span>
                <h2 className="text-lg font-black text-ink-strong">
                  {instrument?.brand} {instrument?.model}
                </h2>
                <p className="text-xs text-ink-muted">
                  Cliente: <span className="text-ink font-semibold">{client?.name}</span>
                </p>
              </div>
              <div className="text-right">
                <StatusBadge status={currentOrder.status} className="text-xs px-2.5 py-1" />
              </div>
            </div>

            {/* Setup specs reminder */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-canvas/70 border border-line-subtle text-xs">
              <div>
                <span className="text-[10px] text-ink-muted block">Cordas / Calibre:</span>
                <span className="font-semibold text-ink">{instrument?.stringsGauge || 'Padrão'}</span>
              </div>
              <div>
                <span className="text-[10px] text-ink-muted block">Afinação:</span>
                <span className="font-semibold text-ink">{instrument?.tuningPreference || 'E Standard'}</span>
              </div>
            </div>

            {/* Checklist de Serviços (GIANT TOUCH CHECKBOXES) */}
            <div className="space-y-2 pt-2">
              <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider block">
                Serviços a Realizar (Toque para marcar):
              </span>
              <div className="space-y-2">
                {currentOrder.services.map((service) => (
                  <button
                    key={service.id}
                    type="button"
                    role="checkbox"
                    aria-checked={service.done}
                    onClick={() => toggleServiceDone(currentOrder.id, service.id)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all min-h-target-bench active:scale-98 ${
                      service.done
                        ? 'bg-emerald-950/40 border-emerald-800 text-emerald-200 line-through opacity-75'
                        : 'bg-canvas border-line/80 text-ink hover:border-amber-500'
                    }`}
                  >
                    <span className="text-sm font-semibold pr-3 leading-snug">
                      {service.title}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                        service.done
                          ? 'bg-emerald-700 border-emerald-500 text-white'
                          : 'border-line-strong bg-surface'
                      }`}
                    >
                      {service.done && <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bench Stopwatch / Clamp Timer */}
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
              onClick={() => {
                triggerHaptic();
                setIsTimerRunning(!isTimerRunning);
              }}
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
      </div>

      {/* Ações fixas no rodapé (zona do polegar), fora da rolagem. */}
      <div className="shrink-0 grid grid-cols-2 gap-3 pt-3 pb-safe border-t border-line-subtle max-w-2xl mx-auto w-full">
        <button
          type="button"
          onClick={handleTakePhoto}
          disabled={!currentOrder}
          className="flex flex-col items-center justify-center gap-1 min-h-20 rounded-2xl bg-gradient-to-br from-amber-700 to-amber-900 border border-amber-600/60 text-white shadow-xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
        >
          <Camera className="w-7 h-7 text-amber-300" aria-hidden="true" />
          <span className="text-sm font-black tracking-tight">FOTO DA BANCADA</span>
        </button>
        <button
          type="button"
          onClick={handleAdvance}
          disabled={!currentOrder}
          className="flex flex-col items-center justify-center gap-1 min-h-20 rounded-2xl bg-gradient-to-br from-emerald-800 to-emerald-950 border border-emerald-600/60 text-white shadow-xl hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
        >
          <ChevronRight className="w-7 h-7 text-emerald-300" aria-hidden="true" />
          <span className="text-sm font-black tracking-tight">AVANÇAR STATUS</span>
        </button>
      </div>
    </>
  );
};
