import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { HelpButton } from '@/components/help-button';

import type { ProductCategory } from './use-product-form';

type Props = { value: ProductCategory | null; onChange: (value: ProductCategory) => void };

// ¿Comestible o no? Obligatorio y sin nada elegido al principio.
export function CategoryPicker({ value, onChange }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2">
        <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('edibleLabel')}</Text>
        <HelpButton label={t('edibleHelpTitle')} paragraphs={[t('edibleHelpText')]} />
      </View>

      <View className="flex-row gap-2">
        <Chip size="md" label={t('edibleYes')} selected={value === 'food'} onPress={() => onChange('food')} />
        <Chip size="md" label={t('edibleNo')} selected={value === 'non_food'} onPress={() => onChange('non_food')} />
      </View>
    </View>
  );
}
