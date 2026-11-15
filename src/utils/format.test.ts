import { describe, expect, it } from 'vitest';
import { formatBRL, formatDateTime, formatShortDate, shortMonth } from './format';

// Intl separa "R$" do número com espaço não separável (U+00A0).
const nbsp = (s: string) => s.replace(/ /g, ' ');

describe('formatBRL', () => {
  it('usa vírgula decimal e ponto de milhar', () => {
    expect(formatBRL(820)).toBe(nbsp('R$ 820,00'));
    expect(formatBRL(1234.5)).toBe(nbsp('R$ 1.234,50'));
  });

  it('pode omitir os centavos (totais de painel)', () => {
    expect(formatBRL(12345.67, { cents: false })).toBe(nbsp('R$ 12.346'));
  });

  it('trata valores inválidos como zero', () => {
    expect(formatBRL(Number.NaN)).toBe(nbsp('R$ 0,00'));
  });
});

describe('datas', () => {
  it('formatShortDate mostra dia e mês abreviado', () => {
    expect(formatShortDate('2026-10-14')).toBe('14 out');
    expect(formatShortDate('2026-01-03')).toBe('3 jan');
  });

  it('shortMonth devolve o mês da data (não um mês fixo)', () => {
    expect(shortMonth('2026-11-20')).toBe('nov');
    expect(shortMonth('2026-03-01')).toBe('mar');
  });

  it('formatDateTime inclui a hora', () => {
    expect(formatDateTime('2026-10-08 09:30')).toBe('8 out, 09:30');
  });

  it('devolve o texto original quando não reconhece o formato', () => {
    expect(formatShortDate('sem data')).toBe('sem data');
    expect(formatDateTime('')).toBe('');
  });
});
