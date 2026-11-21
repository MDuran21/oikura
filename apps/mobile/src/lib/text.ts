// Forma canónica de un texto para buscar y comparar: minúsculas, sin tildes y sin espacios de sobra.
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
