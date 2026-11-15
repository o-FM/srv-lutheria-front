import { describe, expect, it } from 'vitest';
import { formatPhoneInput } from './phone';

describe('formatPhoneInput', () => {
  it('formata celular com DDD enquanto digita', () => {
    expect(formatPhoneInput('1')).toBe('1');
    expect(formatPhoneInput('119')).toBe('(11) 9');
    expect(formatPhoneInput('11987654321')).toBe('(11) 98765-4321');
  });

  it('ignora o que não é dígito e corta em 11 dígitos', () => {
    expect(formatPhoneInput('(11) 98765-4321 ramal 9')).toBe('(11) 98765-4321');
  });

  it('vazio continua vazio', () => {
    expect(formatPhoneInput('')).toBe('');
  });
});
