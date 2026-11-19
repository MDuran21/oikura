// Forma canónica de un nombre de producto para compararlo con los alias de ticket:
// minúsculas, sin tildes, sin signos y con espacios simples.
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}
