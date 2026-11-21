const pad = (n: number) => String(n).padStart(2, '0');

// Escribir una fecha a mano como dd/mm/aa: solo se teclean números y las barras se ponen solas.
export function formatDateInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '').slice(0, 6);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 6)].filter((p) => p.length > 0);
  return parts.join('/');
}

// Una fecha completa y real, o null si falta algo o no existe (31/02/26...). El año de 2 cifras es 20xx.
export function parseDateInput(text: string): { date: Date; iso: string } | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = 2000 + Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { date, iso: `${year}-${pad(month)}-${pad(day)}` };
}

export function dateToInput(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${pad(date.getFullYear() % 100)}`;
}

// Escrita pero incompleta o imposible: hay que avisar. Vacía es válida (sin fecha).
export const isDateInputInvalid = (text: string) => text !== '' && parseDateInput(text) === null;
