import esCommon from './locales/es/common.json';
import esAuth from './locales/es/auth.json';
import enCommon from './locales/en/common.json';
import enAuth from './locales/en/auth.json';

export const defaultNS = 'common';

export const resources = {
  es: { common: esCommon, auth: esAuth },
  en: { common: enCommon, auth: enAuth },
} as const;