import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';
import { Skeleton } from '@/components/skeleton';
import { useIconColors } from '@/lib/use-icon-colors';

export type ListSuggestion = { id: string; name: string; emoji: string | null };

type Props = {
  items: ListSuggestion[];
  loading?: boolean;
  onAccept: (productId: string, quantity: number) => void;
  onDismiss: (productId: string) => void;
};

function SuggestionCard({
  item,
  onAccept,
  onDismiss,
}: {
  item: ListSuggestion;
  onAccept: (quantity: number) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation('shopping');
  const [quantity, setQuantity] = useState(1);

  return (
    <View className="w-48 justify-between gap-3 rounded-2xl bg-neutral-100 p-3 dark:bg-neutral-800">
      <View className="flex-row items-center gap-2">
        {item.emoji ? <Text className="text-2xl">{item.emoji}</Text> : null}
        <Text numberOfLines={2} className="flex-1 text-sm font-semibold text-black dark:text-white">
          {item.name}
        </Text>
      </View>

      <View className="items-center">
        <QuantityStepper value={quantity} onChange={setQuantity} />
      </View>

      <View className="flex-row gap-2">
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          className="flex-1 items-center rounded-lg bg-white py-2 dark:bg-neutral-700">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{t('dismiss')}</Text>
        </Pressable>
        <Pressable
          onPress={() => onAccept(quantity)}
          accessibilityRole="button"
          className="flex-1 items-center rounded-lg bg-neutral-900 py-2 dark:bg-white">
          <Text className="text-sm font-semibold text-white dark:text-neutral-900">{t('note')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Lo que se te ha acabado y es de este súper. Se puede plegar para que no estorbe.
export function ListSuggestions({ items, loading = false, onAccept, onDismiss }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [open, setOpen] = useState(true);

  if (loading) {
    return (
      <View className="gap-3">
        <Skeleton className="h-5 w-32 rounded-md" />
        <View className="flex-row gap-3">
          <Skeleton className="h-36 w-48 rounded-2xl" />
          <Skeleton className="h-36 w-48 rounded-2xl" />
        </View>
      </View>
    );
  }

  if (items.length === 0) return null;

  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <View className="gap-3">
      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-2">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
          {t('suggestionsTitle')}
        </Text>
        <View className="rounded-full bg-neutral-200 px-2 py-0.5 dark:bg-neutral-700">
          <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{items.length}</Text>
        </View>
        <View className="flex-1" />
        <Chevron size={18} color={icons.muted} />
      </Pressable>

      {open ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -24 }}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 24 }}>
          {items.map((item) => (
            <SuggestionCard
              key={item.id}
              item={item}
              onAccept={(quantity) => onAccept(item.id, quantity)}
              onDismiss={() => onDismiss(item.id)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}
