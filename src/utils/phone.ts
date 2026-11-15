const MAX_PHONE_DIGITS = 11;

/** Máscara de telefone enquanto digita: "(11) 98765-4321" (só dígitos, até 11). */
export function formatPhoneInput(value: string): string {
  const digits = value.replace(/[^0-9]/g, '').slice(0, MAX_PHONE_DIGITS);
  if (digits.length <= 2) return digits;
  const ddd = '(' + digits.slice(0, 2) + ') ';
  if (digits.length <= 7) return ddd + digits.slice(2);
  return ddd + digits.slice(2, 7) + '-' + digits.slice(7);
}
