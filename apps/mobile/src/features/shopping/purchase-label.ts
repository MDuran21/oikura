// Cómo se nombra una compra: el día y la hora en que se terminó (dos compras del mismo día se
// distinguen por la hora). P. ej. "jue, 26 nov · 18:40".
export function purchaseDate(value: string | Date, language: string) {
  const date = new Date(value);
  const day = date.toLocaleDateString(language, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = date.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
}

type Summary = { toSort: number; ticketStatus: 'reading' | 'review' | 'applied' | null };

// En qué está una compra abierta, en pocas palabras: lo que más pide tu atención primero.
export function purchaseState(p: Summary): { key: string; count?: number } {
  if (p.ticketStatus === 'review') return { key: 'purchaseTicketReady' };
  if (p.ticketStatus === 'reading') return { key: 'purchaseTicketReading' };
  if (p.toSort > 0) return { key: 'purchaseToSort', count: p.toSort };
  return { key: 'purchaseToClose' };
}
