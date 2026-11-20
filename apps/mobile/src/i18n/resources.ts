import esCommon from './locales/es/common.json';
import esAuth from './locales/es/auth.json';
import esHousehold from './locales/es/household.json';
import esSettings from './locales/es/settings.json';
import esHome from './locales/es/home.json';
import esInventory from './locales/es/inventory.json';
import esShopping from './locales/es/shopping.json';
import esTicket from './locales/es/ticket.json';
import enCommon from './locales/en/common.json';
import enAuth from './locales/en/auth.json';
import enHousehold from './locales/en/household.json';
import enSettings from './locales/en/settings.json';
import enHome from './locales/en/home.json';
import enInventory from './locales/en/inventory.json';
import enShopping from './locales/en/shopping.json';
import enTicket from './locales/en/ticket.json';

export const defaultNS = 'common';

export const resources = {
  es: {
    common: esCommon,
    auth: esAuth,
    household: esHousehold,
    settings: esSettings,
    home: esHome,
    inventory: esInventory,
    shopping: esShopping,
    ticket: esTicket,
  },
  en: {
    common: enCommon,
    auth: enAuth,
    household: enHousehold,
    settings: enSettings,
    home: enHome,
    inventory: enInventory,
    shopping: enShopping,
    ticket: enTicket,
  },
} as const;
