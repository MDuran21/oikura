import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CARD_HEIGHT, SwipeDeck } from '@/components/swipe-deck';
import { Skeleton } from '@/components/skeleton';

import { useSuggestions } from './use-suggestions';

type Suggestion = { name: string; emoji: string | null; storeName: string; everStocked: boolean };

function CardContent({ item }: { item: Suggestion }) {
  const { t } = useTranslation('home');

  return (
    <View className="flex-row items-center gap-3 pt-5">
      <Text className="text-3xl">{item.emoji ?? '•'}</Text>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-lg font-semibold text-black dark:text-white">
          {item.name}
        </Text>
        <Text numberOfLines={1} className="text-sm text-neutral-500 dark:text-neutral-400">
          {item.everStocked ? `${item.storeName} · ${t('suggestions.ranOut')}` : item.storeName}
        </Text>
      </View>
    </View>
  );
}

// Zona fija de sugerencias. Siempre está, y cuando no hay nada que sugerir la carta se sigue
// arrastrando (vuelve al centro) para que se entienda cómo funciona.
export function SuggestionDeck() {
  const { t } = useTranslation('home');
  const { items, loading, decide } = useSuggestions();
  const [top, next] = items;

  if (loading) {
    return (
      <View className="mx-6" style={{ height: CARD_HEIGHT }}>
        <Skeleton className="h-full rounded-2xl" />
      </View>
    );
  }

  return (
    <View className="gap-2">
      <SwipeDeck
        enabled={top !== undefined}
        onDecide={decide}
        leftHint={t('suggestions.toList')}
        rightHint={t('suggestions.dismiss')}
        behind={next ? <CardContent item={next} /> : undefined}>
        {top ? (
          <CardContent item={top} />
        ) : (
          <View className="gap-1">
            <Text className="text-base font-medium text-black dark:text-white">{t('suggestions.emptyTitle')}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('suggestions.emptyText')}</Text>
          </View>
        )}
      </SwipeDeck>

      <Text className="px-6 text-xs text-neutral-500 dark:text-neutral-400">
        {items.length > 1 ? t('suggestions.helpWithCount', { n: items.length }) : t('suggestions.help')}
      </Text>
    </View>
  );
}
