import { describe, expect, it } from 'vitest';
import { errorMessage } from './errors';

describe('errorMessage', () => {
  it('usa a mensagem de um Error', () => {
    expect(errorMessage(new Error('Falhou'), 'padrão')).toBe('Falhou');
  });

  it('cai no padrão para Error sem mensagem', () => {
    expect(errorMessage(new Error(''), 'padrão')).toBe('padrão');
  });

  it('cai no padrão para valores que não são Error', () => {
    expect(errorMessage(undefined, 'padrão')).toBe('padrão');
    expect(errorMessage('texto solto', 'padrão')).toBe('padrão');
    expect(errorMessage({ message: 'objeto' }, 'padrão')).toBe('padrão');
  });
});
