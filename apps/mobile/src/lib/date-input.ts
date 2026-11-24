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
  if (dateRangeProblem(date) !== null) return null;
  return { date, iso: `${year}-${pad(month)}-${pad(day)}` };
}

const MAX_YEARS_AHEAD = 10;

// Una caducidad puede ser hoy, pero no anterior a hoy ni a más de 10 años.
function dateRangeProblem(date: Date): 'past' | 'far' | null {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const limit = new Date(today.getFullYear() + MAX_YEARS_AHEAD, today.getMonth(), today.getDate());
  if (date < today) return 'past';
  if (date > limit) return 'far';
  return null;
}

// Por qué no vale una fecha ya completa: no existe ('format'), es anterior a hoy ('past') o pasa de 10 años ('far').
// Mientras se está escribiendo (incompleta) devuelve null: no hay nada que avisar todavía.
export function dateInputProblem(text: string): 'format' | 'past' | 'far' | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(text);
  if (!match) return null;
  const year = 2000 + Number(match[3]);
  const date = new Date(year, Number(match[2]) - 1, Number(match[1]));
  if (date.getFullYear() !== year || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[1])) {
    return 'format';
  }
  return dateRangeProblem(date);
}

export function dateToInput(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${pad(date.getFullYear() % 100)}`;
}

// Escrita pero incompleta o imposible: hay que avisar. Vacía es válida (sin fecha).
export const isDateInputInvalid = (text: string) => text !== '' && parseDateInput(text) === null;

// 'AAAA-MM-DD' (como lo guarda el servidor) a texto dd/mm/aa.
export function isoToInput(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return dateToInput(new Date(y, m - 1, d));
}
