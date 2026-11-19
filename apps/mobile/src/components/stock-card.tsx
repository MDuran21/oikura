import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ExpiryPill } from '@/components/expiry-pill';

type Props = {
  name: string;
  locationName: string;
  opened: boolean;
  expiresAt: Date | null;
  frozenAt: Date | null;
};

export function StockCard({ name, locationName, opened, expiresAt, frozenAt }: Props) {
  const { t } = useTranslation('inventory');

  return (
    <View className="w-40 gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
      <Text numberOfLines={2} className="text-base font-medium text-black dark:text-white">
        {name}
      </Text>
      <Text numberOfLines={1} className="text-sm text-neutral-500 dark:text-neutral-400">
        {opened ? `${locationName} · ${t('opened')}` : locationName}
      </Text>
      <ExpiryPill expiresAt={expiresAt} frozenAt={frozenAt} />
    </View>
  );
}
