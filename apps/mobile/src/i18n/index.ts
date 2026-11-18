import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';
import { defaultNS, resources } from './resources';

export const LANGUAGE_KEY = 'oikura.language';

const savedLanguage = SecureStore.getItem(LANGUAGE_KEY);
const lng = savedLanguage === 'en' || savedLanguage === 'es' ? savedLanguage : 'es';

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
