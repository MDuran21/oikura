export type TicketTarget = { kind: 'line' | 'product'; id: string; name: string } | null;
export type TicketItem = {
  index: number;
  rawName: string;
  quantity: number;
  confidence: 'certain' | 'high' | 'low' | 'none';
  target: TicketTarget;
  // Su propuesta ya no vale (lo que señalaba se ordenó o se borró mientras tanto).
  stale: boolean;
};
export type Choice = { kind: 'line' | 'product'; id: string; name: string } | { kind: 'new' } | { kind: 'ignore' };
export type ReviewState = {
  choices: Record<string, Choice>;
  confirmed: number[];
  quantities: Record<string, number>;
};
export type Resolution = { rawName: string; quantity: number; choice: Choice };

export type Option = { kind: 'line' | 'product'; id: string; name: string };
export type Line = { id: string; productId: string | null; name: string; quantity: number };
