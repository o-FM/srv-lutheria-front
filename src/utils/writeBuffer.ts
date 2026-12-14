export interface WriteBuffer {
  /** Agenda a escrita; outra chamada para a mesma chave antes do prazo substitui o valor. */
  schedule: (key: string, value: unknown) => void;
  /** Grava agora tudo o que está pendente. */
  flush: () => void;
  /** Descarta o pendente sem gravar. */
  cancel: () => void;
}

/**
 * Junta escritas próximas no tempo: cada chave é gravada uma vez, com o último valor,
 * `delayMs` depois da última mudança (ex.: marcar 10 itens seguidos = 1 escrita).
 */
export function createWriteBuffer(write: (key: string, value: unknown) => void, delayMs: number): WriteBuffer {
  let pending = new Map<string, unknown>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const cancelTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const flush = () => {
    cancelTimer();
    const batch = pending;
    pending = new Map();
    batch.forEach((value, key) => write(key, value));
  };

  return {
    schedule(key, value) {
      pending.set(key, value);
      cancelTimer();
      timer = setTimeout(flush, delayMs);
    },
    flush,
    cancel() {
      cancelTimer();
      pending = new Map();
    },
  };
}
