import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

const CAROUSEL_STYLE = { gap: 12, paddingHorizontal: 24 } as const;

// Ancho fijo por estilo: así el texto siempre se parte en lugar de salirse de la tarjeta.
const CARD_STYLE = { width: 256 } as const;
const CARD = 'gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800';
const WRAP = { flexShrink: 1 } as const;

const LEGEND = [
  { color: '#dc2626', key: 'expired' },
  { color: '#f87171', key: 'urgent' },
  { color: '#fbbf24', key: 'soon' },
  { color: '#22c55e', key: 'ok' },
] as const;

/** Tarjetas explicativas que ocupan el sitio de "Caduca pronto" mientras no hay inventario. */
export function ExpiryHints() {
  const { t } = useTranslation('home');

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={CAROUSEL_STYLE}>
      <View className={CARD} style={CARD_STYLE}>
        <Text style={WRAP} className="text-base font-semibold text-black dark:text-white">
          {t('hints.whatTitle')}
        </Text>
        <Text style={WRAP} className="text-sm text-neutral-600 dark:text-neutral-300">
          {t('hints.whatText')}
        </Text>
      </View>

      <View className={CARD} style={CARD_STYLE}>
        <Text style={WRAP} className="text-base font-semibold text-black dark:text-white">
          {t('hints.colorsTitle')}
        </Text>
        <View className="gap-2">
          {LEGEND.map(({ color, key }) => (
            <View key={key} className="flex-row items-center gap-2">
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, flexShrink: 0 }} />
              <Text style={WRAP} className="text-sm text-neutral-600 dark:text-neutral-300">
                {t(`hints.legend.${key}`)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View className={CARD} style={CARD_STYLE}>
        <Text style={WRAP} className="text-base font-semibold text-black dark:text-white">
          {t('hints.fillTitle')}
        </Text>
        <Text style={WRAP} className="text-sm text-neutral-600 dark:text-neutral-300">
          {t('hints.fillText')}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <View className="rounded-full bg-white px-3 py-1 dark:bg-neutral-700">
            <Text className="text-xs font-medium text-neutral-700 dark:text-neutral-200">{t('speak')}</Text>
          </View>
          <View className="rounded-full bg-white px-3 py-1 dark:bg-neutral-700">
            <Text className="text-xs font-medium text-neutral-700 dark:text-neutral-200">{t('ticket')}</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
