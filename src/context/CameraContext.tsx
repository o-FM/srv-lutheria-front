import React, { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CameraCallback, PhotoTag } from '../types';

type BarcodeCallback = (code: string) => void;

export interface CameraContextValue {
  isCameraModalOpen: boolean;
  cameraCallback: CameraCallback | null;
  cameraDefaultTag: PhotoTag;
  isBarcodeModalOpen: boolean;
  barcodeCallback: BarcodeCallback | null;
  /** Abre a câmera com a categoria padrão de quem chamou (o usuário pode trocar). */
  openCamera: (callback: CameraCallback, defaultTag?: PhotoTag) => void;
  closeCamera: () => void;
  openBarcodeScanner: (callback: BarcodeCallback) => void;
  closeBarcodeScanner: () => void;
}

const CameraContext = createContext<CameraContextValue | undefined>(undefined);

export const CameraProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraCallback, setCameraCallback] = useState<CameraCallback | null>(null);
  const [cameraDefaultTag, setCameraDefaultTag] = useState<PhotoTag>('bancada');
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [barcodeCallback, setBarcodeCallback] = useState<BarcodeCallback | null>(null);

  // Funções guardadas no estado: o updater evita que o React as chame.
  const openCamera = useCallback((callback: CameraCallback, defaultTag: PhotoTag = 'bancada') => {
    setCameraCallback(() => callback);
    setCameraDefaultTag(defaultTag);
    setIsCameraModalOpen(true);
  }, []);

  const closeCamera = useCallback(() => {
    setIsCameraModalOpen(false);
    setCameraCallback(null);
  }, []);

  const openBarcodeScanner = useCallback((callback: BarcodeCallback) => {
    setBarcodeCallback(() => callback);
    setIsBarcodeModalOpen(true);
  }, []);

  const closeBarcodeScanner = useCallback(() => {
    setIsBarcodeModalOpen(false);
    setBarcodeCallback(null);
  }, []);

  const value = useMemo(
    () => ({
      isCameraModalOpen,
      cameraCallback,
      cameraDefaultTag,
      isBarcodeModalOpen,
      barcodeCallback,
      openCamera,
      closeCamera,
      openBarcodeScanner,
      closeBarcodeScanner,
    }),
    [
      isCameraModalOpen,
      cameraCallback,
      cameraDefaultTag,
      isBarcodeModalOpen,
      barcodeCallback,
      openCamera,
      closeCamera,
      openBarcodeScanner,
      closeBarcodeScanner,
    ]
  );

  return <CameraContext.Provider value={value}>{children}</CameraContext.Provider>;
};

export function useCamera(): CameraContextValue {
  const ctx = useContext(CameraContext);
  if (!ctx) throw new Error('useCamera deve ser usado dentro de CameraProvider');
  return ctx;
}
