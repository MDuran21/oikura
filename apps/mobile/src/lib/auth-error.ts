import type { TFunction } from 'i18next';

// Códigos de Better Auth que tenemos traducidos (auth.json → errors.<CÓDIGO>).
const TRANSLATED_CODES = new Set([
  'INVALID_EMAIL_OR_PASSWORD',
  'INVALID_EMAIL',
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'USER_ALREADY_EXISTS',
  'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
]);

// Nunca se muestra el texto del servidor (viene en inglés): solo nuestra traducción.
export function authErrorMessage(error: { code?: string }, t: TFunction): string {
  if (error.code && TRANSLATED_CODES.has(error.code)) return t(`errors.${error.code}`);
  return t('genericError');
}
