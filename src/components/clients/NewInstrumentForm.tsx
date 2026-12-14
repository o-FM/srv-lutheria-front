import { Modal } from '../ui/Modal';
import React, { useState } from 'react';
import { TextField, SelectField } from '../ui/Field';
import { useToast } from '../../context/ToastContext';
import { useData } from '../../context/DataContext';
import { triggerHaptic } from '../../utils/haptics';
import { InstrumentType } from '../../types';

interface NewInstrumentFormProps {
  open: boolean;
  onClose: () => void;
  /** Cliente dono do instrumento novo. */
  selectedClientId: string;
}

/** Modal de cadastro de instrumento na ficha do cliente. */
export const NewInstrumentForm: React.FC<NewInstrumentFormProps> = ({ open, onClose, selectedClientId }) => {
  const { showToast } = useToast();
  const { createInstrument } = useData();
  const [instType, setInstType] = useState<InstrumentType>('guitarra');
  const [instBrand, setInstBrand] = useState('');
  const [instModel, setInstModel] = useState('');
  const [instSerial, setInstSerial] = useState('');
  const [instGauge, setInstGauge] = useState('0.10');

  const handleCreateInstrument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId || !instBrand.trim() || !instModel.trim()) {
      showToast({ title: 'Informe a marca e modelo', type: 'warning' });
      return;
    }
    triggerHaptic();
    createInstrument({
      clientId: selectedClientId,
      type: instType,
      brand: instBrand.trim(),
      model: instModel.trim(),
      serialNumber: instSerial.trim(),
      stringsGauge: instGauge.trim(),
      tuningPreference: 'Padrão E (440Hz)',
      conditionNotes: '',
    });
    setInstBrand('');
    setInstModel('');
    setInstSerial('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cadastrar Instrumento"
      dismissible={false}
    >
        <form onSubmit={handleCreateInstrument} className="p-4 space-y-3 overflow-y-auto">
          <div>
            <SelectField label="Tipo"
              value={instType}
              onChange={(e) => setInstType(e.target.value as InstrumentType)}
              className="w-full px-3 py-2 bg-canvas border border-line rounded-xl text-xs text-ink-strong"
            >
              <option value="guitarra">Guitarra</option>
              <option value="violao_aco">Violão de Aço</option>
              <option value="violao_nylon">Violão de Nylon</option>
              <option value="baixo">Baixo</option>
              <option value="cavaquinho">Cavaquinho</option>
              <option value="violino">Violino</option>
              <option value="viola">Viola Caipira</option>
              <option value="outro">Outro Instrumento</option>
            </SelectField>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <TextField label="Marca"
                type="text"
                required
                value={instBrand}
                onChange={(e) => setInstBrand(e.target.value)}
                placeholder="Ex: Fender, Gibson, Rozini"
              />
            </div>
            <div>
              <TextField label="Modelo"
                type="text"
                required
                value={instModel}
                onChange={(e) => setInstModel(e.target.value)}
                placeholder="Ex: Stratocaster, Les Paul"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <TextField label="Nº de Série"
                type="text"
                value={instSerial}
                onChange={(e) => setInstSerial(e.target.value)}
                placeholder="Ex: US2109841"
              />
            </div>
            <div>
              <TextField label="Calibre Cordas"
                type="text"
                value={instGauge}
                onChange={(e) => setInstGauge(e.target.value)}
                placeholder="0.10, 0.11, etc."
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2 border-t border-line-subtle">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-target rounded-xl bg-surface-2 text-xs font-semibold text-ink-soft"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 min-h-target rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 text-xs font-bold"
            >
              Cadastrar Instrumento
            </button>
          </div>
        </form>
    </Modal>
  );
};
