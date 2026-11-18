import esCommon from './locales/es/common.json';
import esAuth from './locales/es/auth.json';
import esHousehold from './locales/es/household.json';
import esSettings from './locales/es/settings.json';
import enCommon from './locales/en/common.json';
import enAuth from './locales/en/auth.json';
import enHousehold from './locales/en/household.json';
import enSettings from './locales/en/settings.json';

export const defaultNS = 'common';

export const resources = {
  es: { common: esCommon, auth: esAuth, household: esHousehold, settings: esSettings },
  en: { common: enCommon, auth: enAuth, household: enHousehold, settings: enSettings },
} as const;
