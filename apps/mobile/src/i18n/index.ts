import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { defaultNS, resources } from './resources';

export const LANGUAGE_KEY = 'oikura.language';

const isSupported = (code: string | null | undefined): code is 'es' | 'en' => code === 'es' || code === 'en';

// Manda lo que el usuario eligió en Ajustes; si nunca eligió, el idioma del móvil;
// y si ese no está traducido, español.
const savedLanguage = SecureStore.getItem(LANGUAGE_KEY);
const deviceLanguage = getLocales()[0]?.languageCode;
const lng = isSupported(savedLanguage) ? savedLanguage : isSupported(deviceLanguage) ? deviceLanguage : 'es';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng,
    fallbackLng: 'es',
    defaultNS,
    initAsync: false,
    interpolation: {
      escapeValue: false,
    },
  });

export default i18n;
