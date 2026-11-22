const DAY_MS = 86_400_000;

// Umbrales de color (en días). Un único sitio para ajustarlos.
export const URGENT_MAX_DAYS = 2; // rojo suave: hoy, mañana, pasado mañana
export const SOON_MAX_DAYS = 7; // amarillo: hasta una semana
export const UPCOMING_WINDOW_DAYS = 14; // "caduca pronto" no mira más allá
export const MAX_CAROUSEL_ITEMS = 10;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Una fecha como AAAA-MM-DD (local), que es lo que guarda el servidor. */
export const toIsoDate = (date: Date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

/** Fecha (local) dentro de N días, también como AAAA-MM-DD que es lo que guarda el servidor. */
export function dateInDays(days: number): { date: Date; iso: string } {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return { date, iso: toIsoDate(date) };
}

/**
 * Caducidad que tendrá al abrirlo: hoy más los días que dura abierto, pero nunca más tarde
 * que la fecha que ya tenía. Sin duración tras abrir, se queda como estaba.
 */
export function expiryAfterOpening(expiresAt: Date | null, openedDays: number | null): Date | null {
  if (openedDays === null) return expiresAt;
  const afterOpening = dateInDays(openedDays).date;
  return expiresAt && expiresAt < afterOpening ? expiresAt : afterOpening;
}

export type ExpiryTone = 'expired' | 'urgent' | 'soon' | 'ok' | 'frozen';

/** Días de calendario hasta la fecha. Negativo = ya caducó. */
export function daysUntil(date: Date, now: Date = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return Math.round((end - start) / DAY_MS);
}

export function expiryTone(days: number): Exclude<ExpiryTone, 'frozen'> {
  if (days < 0) return 'expired';
  if (days <= URGENT_MAX_DAYS) return 'urgent';
  if (days <= SOON_MAX_DAYS) return 'soon';
  return 'ok';
}

type Expirable = { expiresAt: Date | null; frozenAt: Date | null };

/**
 * Separa lo ya caducado (lo más reciente primero, que es lo dudoso)
 * de lo que caduca pronto (lo más próximo primero). Los congelados y
 * los que no tienen fecha no entran.
 */
export function groupByExpiry<T extends Expirable>(items: T[], now: Date = new Date()) {
  const dated = items.flatMap((item) =>
    item.frozenAt === null && item.expiresAt !== null
      ? [{ item, days: daysUntil(item.expiresAt, now) }]
      : [],
  );

  const expired = dated.filter((d) => d.days < 0).sort((a, b) => b.days - a.days);
  const upcoming = dated
    .filter((d) => d.days >= 0 && d.days <= UPCOMING_WINDOW_DAYS)
    .sort((a, b) => a.days - b.days)
    .slice(0, MAX_CAROUSEL_ITEMS);

  return { expired, upcoming };
}
