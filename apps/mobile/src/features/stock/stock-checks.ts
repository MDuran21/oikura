import { isDateInputInvalid } from '@/lib/date-input';

import type { DraftCard } from './use-stock-draft';

// Nombres que se enseñan como mucho en un aviso; el resto va como "y N más".
export const MAX_NAMES_SHOWN = 3;

// Lo primero que impide guardar unas cards, para decirlo con el nombre del producto (clave de
// traducción dentro de `inventory.stock`).
export function stockProblem(cards: DraftCard[]): { key: 'missingLocation' | 'fixDate'; name: string } | null {
  for (const card of cards) {
    if (card.locationId === null) return { key: 'missingLocation', name: card.product.name };
    if (card.lots.some((l) => isDateInputInvalid(l.date))) return { key: 'fixDate', name: card.product.name };
  }
  return null;
}

// Comestibles a los que les falta alguna fecha de caducidad: se avisa antes de guardar.
export function foodWithoutDate(cards: DraftCard[]): string[] {
  return cards
    .filter((c) => c.product.category === 'food' && c.lots.some((l) => l.date.trim() === ''))
    .map((c) => c.product.name);
}

// Unos pocos nombres separados por comas, y cuántos quedan sin enseñar.
export function shortNames(names: string[]): { shown: string; more: number } {
  return { shown: names.slice(0, MAX_NAMES_SHOWN).join(', '), more: Math.max(0, names.length - MAX_NAMES_SHOWN) };
}
