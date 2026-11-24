import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Chip } from '@/components/chip';
import { Sheet } from '@/components/sheet';
import { DurationFields } from '@/features/products/duration-fields';
import { LocationPicker } from '@/features/products/location-picker';

type Props = {
  // null = cerrada.
  line: { id: string; name: string } | null;
  locations: { id: string; name: string }[] | undefined;
  creating: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (input: {
    id: string;
    name: string;
    category: 'food' | 'non_food';
    locationId: string;
    shelfLifeDays?: number;
    openedShelfLifeDays?: number;
  }) => void;
};

// Crea el producto de una línea comprada: nombre, si es comestible, dónde se guarda y, opcionalmente,
// sus duraciones. El emoji lo propone la IA justo después.
export function CreateProductSheet({ line, locations, creating, error, onClose, onCreate }: Props) {
  const { t } = useTranslation('shopping');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'food' | 'non_food' | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [shelfLife, setShelfLife] = useState('');
  const [openedLife, setOpenedLife] = useState('');

  useEffect(() => {
    setName(line?.name ?? '');
    setCategory(null);
    setLocationId(null);
    setShelfLife('');
    setOpenedLife('');
  }, [line?.id]);

  const ready = line !== null && name.trim().length > 0 && category !== null && locationId !== null;

  return (
    <Sheet visible={line !== null} title={t('createProductTitle')} onClose={onClose}>
      <View className="gap-5">
        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('productNameLabel')}</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={80}
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
          />
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('edibleLabel')}</Text>
          <View className="flex-row gap-2">
            <Chip size="md" label={t('edibleYes')} selected={category === 'food'} onPress={() => setCategory('food')} />
            <Chip
              size="md"
              label={t('edibleNo')}
              selected={category === 'non_food'}
              onPress={() => setCategory('non_food')}
            />
          </View>
        </View>

        <LocationPicker locations={locations} value={locationId} onChange={setLocationId} />

        <DurationFields
          helpAsAlert
          category={category}
          shelfLife={shelfLife}
          onShelfLifeChange={setShelfLife}
          openedLife={openedLife}
          onOpenedLifeChange={setOpenedLife}
        />

        {error ? (
          <Text className="text-sm text-red-600">
            {error === 'PRODUCT_ALREADY_EXISTS' ? t('productExists') : t('createProductError')}
          </Text>
        ) : null}

        <ActionButton
          label={t('createProduct')}
          loading={creating}
          disabled={!ready}
          onPress={() => {
            if (line && category && locationId) {
              const days = (v: string) => (v ? Number(v) : undefined);
              onCreate({
                id: line.id,
                name: name.trim(),
                category,
                locationId,
                shelfLifeDays: category === 'food' ? days(shelfLife) : undefined,
                openedShelfLifeDays: category === 'food' ? days(openedLife) : undefined,
              });
            }
          }}
        />
      </View>
    </Sheet>
  );
}
