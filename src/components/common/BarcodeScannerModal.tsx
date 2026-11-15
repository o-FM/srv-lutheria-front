import React, { useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { useCamera } from '../../context/CameraContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { QrCode } from 'lucide-react';
import { TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { getAudioContext } from '../../utils/browserApis';

export const BarcodeScannerModal: React.FC = () => {
  const { showToast } = useToast();
  const { isBarcodeModalOpen, closeBarcodeScanner, barcodeCallback } = useCamera();
  const { stock } = useData();

  const [manualCode, setManualCode] = useState('');

  const playBeep = () => {
    try {
      const AudioCtx = getAudioContext();
      if (!AudioCtx) return;
      const audioCtx = new AudioCtx();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, audioCtx.currentTime); // High pitch beep
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } catch {
      // AudioContext unavailable or blocked
    }
  };

  const handleScanCode = (code: string) => {
    triggerHaptic();
    playBeep();
    if (barcodeCallback) {
      barcodeCallback(code);
    }
    showToast({
      title: 'Código escaneado!',
      description: `Código: ${code}`,
      type: 'success',
    });
    closeBarcodeScanner();
  };

  return (
    <Modal
      open={isBarcodeModalOpen}
      onClose={closeBarcodeScanner}
      title={
        <span className="flex items-center gap-2">
          <QrCode className="w-5 h-5 text-amber-700 dark:text-amber-500" aria-hidden="true" />
          Leitor de Código de Barras / QR
        </span>
      }
      widthClassName="max-w-sm"
    >
        {/* Viewfinder simulator */}
        <div className="p-4 space-y-4">
          <div className="relative aspect-square max-w-[240px] mx-auto bg-canvas rounded-2xl overflow-hidden border-2 border-line-subtle flex items-center justify-center">
            {/* Viewfinder brackets */}
            <div className="absolute inset-4 border-2 border-dashed border-amber-500/50 rounded-xl pointer-events-none" />
            
            {/* Laser scanning beam animation */}
            <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_8px_rgba(239,68,68,0.8)] motion-safe:animate-bounce duration-1000" />

            <div className="text-center p-4">
              <QrCode className="w-16 h-16 text-stone-700 mx-auto stroke-1" />
              <p className="text-[11px] text-ink-muted mt-2">
                Aponte a câmera da bancada para a etiqueta do produto
              </p>
            </div>
          </div>

          {/* Quick simulation buttons of existing stock items */}
          {import.meta.env.DEV && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
              Simular Leitura Instantânea (1 toque):
            </p>
            <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
              {stock.slice(0, 4).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleScanCode(item.barcode)}
                  className="w-full flex items-center justify-between min-h-target px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-line/60 text-xs text-left transition-colors"
                >
                  <span className="truncate text-ink">{item.name}</span>
                  <span className="text-[10px] font-mono text-amber-700 dark:text-amber-400 font-semibold shrink-0 ml-2">
                    {item.barcode.slice(-5)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          )}

          {/* Manual input fallback */}
          {/* <form>: Enter envia o código digitado. */}
          <form
            className="pt-2 border-t border-line-subtle flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (manualCode.trim()) handleScanCode(manualCode.trim());
            }}
          >
            <TextField
              label="Código manual"
              className="flex-1"
              type="text"
              autoComplete="off"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Código de barras ou SKU"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="min-h-target px-4 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-stone-950 text-sm font-bold rounded-xl"
            >
              OK
            </button>
          </form>
        </div>
    </Modal>
  );
};
