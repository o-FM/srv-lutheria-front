/**
 * Formatação para exibição em pt-BR. Datas no formato das seeds e de `utils/dates`
 * ('2026-10-08' e '2026-10-08 09:30'), lidas sem `new Date(...)` para não sofrer
 * com fuso (a string já é a data local).
 */

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const BRL_NO_CENTS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

/** "R$ 1.234,50". `cents: false` arredonda para reais (painéis). */
export function formatBRL(value: number, options: { cents?: boolean } = {}): string {
  const safe = Number.isFinite(value) ? value : 0;
  return (options.cents === false ? BRL_NO_CENTS : BRL).format(safe);
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/;

interface DateParts {
  day: number;
  month: string;
  time?: string;
}

function parse(value: string): DateParts | null {
  const m = DATE_RE.exec(value);
  if (!m) return null;
  const monthIndex = Number(m[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return null;
  return {
    day: Number(m[3]),
    month: MONTHS[monthIndex],
    time: m[4] ? `${m[4]}:${m[5]}` : undefined,
  };
}

/** "14 out". */
export function formatShortDate(value: string): string {
  const p = parse(value);
  return p ? `${p.day} ${p.month}` : value;
}

/** Mês abreviado da data ("out"), para tiles de agenda. */
export function shortMonth(value: string): string {
  return parse(value)?.month ?? '';
}

/** "8 out, 09:30" (só a data quando não há hora). */
export function formatDateTime(value: string): string {
  const p = parse(value);
  if (!p) return value;
  return p.time ? `${p.day} ${p.month}, ${p.time}` : `${p.day} ${p.month}`;
}
