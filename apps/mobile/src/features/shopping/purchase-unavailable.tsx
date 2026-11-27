import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

type Props = { gone: boolean; onBack: () => void };

// La compra ya no está (se borró su cesta) o se cerró (aquí o en otro móvil).
export function PurchaseUnavailable({ gone, onBack }: Props) {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');

  return (
    <View className="gap-4 py-2">
      <View className="gap-1">
        <Text className="text-base font-medium text-black dark:text-white">
          {gone ? t('purchaseGoneTitle') : t('purchaseClosedTitle')}
        </Text>
        <Text className="text-base text-neutral-500 dark:text-neutral-400">
          {gone ? t('purchaseGoneText') : t('purchaseClosedText')}
        </Text>
      </View>
      <ActionButton label={tc('back')} onPress={onBack} />
    </View>
  );
}
