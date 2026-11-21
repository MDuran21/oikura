import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import type { SortKey } from '@/lib/inventory-view';

const SORTS: SortKey[] = ['expiry', 'name', 'recent'];

type Props = { visible: boolean; value: SortKey; onSelect: (key: SortKey) => void; onClose: () => void };

export function SortSheet({ visible, value, onSelect, onClose }: Props) {
  const { t } = useTranslation('inventory');

  return (
    <Sheet visible={visible} title={t('sort.label')} onClose={onClose}>
      <View className="gap-2">
        {SORTS.map((key) => (
          <Pressable
            key={key}
            onPress={() => {
              onSelect(key);
              onClose();
            }}
            className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base text-black dark:text-white">{t(`sort.${key}`)}</Text>
            {value === key ? <Text className="text-base text-black dark:text-white">✓</Text> : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
