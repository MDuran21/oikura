import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { ChipScroller } from '@/components/chip-scroller';
import { Skeleton } from '@/components/skeleton';

type Props = {
  // undefined mientras cargan las ubicaciones.
  locations: { id: string; name: string }[] | undefined;
  value: string | null;
  onChange: (id: string) => void;
};

// Dónde se guarda el producto. Obligatorio y sin nada elegido al principio.
export function LocationPicker({ locations, value, onChange }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('locationLabel')}</Text>
      <ChipScroller>
        {locations
          ? locations.map((l) => (
              <Chip key={l.id} size="md" label={l.name} selected={l.id === value} onPress={() => onChange(l.id)} />
            ))
          : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9 w-24 rounded-full" />)}
      </ChipScroller>
    </View>
  );
}
