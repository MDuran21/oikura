import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

type Props = {
  line: { id: string; name: string; quantity: number };
  onCreate: () => void;
  onAssociate: () => void;
  onIgnore: () => void;
};

// Una línea comprada que aún no es ningún producto: crearlo, asociarla a uno que ya tienes o ignorarla.
export function LooseLineCard({ line, onCreate, onAssociate, onIgnore }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-3 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <View className="flex-row items-center gap-3">
        <Text numberOfLines={2} className="flex-1 text-base font-semibold text-black dark:text-white">
          {line.name}
        </Text>
        {line.quantity > 1 ? (
          <Text className="text-base font-semibold text-neutral-600 dark:text-neutral-300">×{line.quantity}</Text>
        ) : null}
      </View>

      <View className="flex-row flex-wrap items-center gap-2">
        <Pressable
          onPress={onCreate}
          accessibilityRole="button"
          className="rounded-lg bg-neutral-900 px-4 py-2 dark:bg-white">
          <Text className="text-sm font-semibold text-white dark:text-neutral-900">{t('createAsProduct')}</Text>
        </Pressable>
        <Pressable
          onPress={onAssociate}
          accessibilityRole="button"
          className="rounded-lg bg-white px-4 py-2 dark:bg-neutral-700">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{t('associate')}</Text>
        </Pressable>
        <Pressable onPress={onIgnore} accessibilityRole="button" hitSlop={6} className="px-2 py-2">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('ignore')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
