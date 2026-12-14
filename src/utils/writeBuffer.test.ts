import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createWriteBuffer } from './writeBuffer';

describe('createWriteBuffer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('várias mudanças rápidas na mesma chave viram uma única escrita com o último valor', () => {
    const write = vi.fn();
    const buffer = createWriteBuffer(write, 500);
    for (let i = 1; i <= 10; i++) buffer.schedule('luthier_orders', i);
    expect(write).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith('luthier_orders', 10);
  });

  it('chaves diferentes são gravadas uma vez cada no mesmo flush', () => {
    const write = vi.fn();
    const buffer = createWriteBuffer(write, 500);
    buffer.schedule('a', 1);
    buffer.schedule('b', 2);
    buffer.schedule('a', 3);
    vi.advanceTimersByTime(500);
    expect(write.mock.calls).toEqual([
      ['a', 3],
      ['b', 2],
    ]);
  });

  it('flush grava na hora e cancela o timer', () => {
    const write = vi.fn();
    const buffer = createWriteBuffer(write, 500);
    buffer.schedule('a', 1);
    buffer.flush();
    expect(write).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('cancel descarta o pendente sem gravar', () => {
    const write = vi.fn();
    const buffer = createWriteBuffer(write, 500);
    buffer.schedule('a', 1);
    buffer.cancel();
    vi.advanceTimersByTime(1000);
    buffer.flush();
    expect(write).not.toHaveBeenCalled();
  });
});
