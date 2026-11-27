import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

type Props = {
  storeName: string;
  open: number;
  // Hasta saber a qué compra llevar, el botón espera.
  loading: boolean;
  onGo: () => void;
};

// La cesta tiene el máximo de compras sin cerrar: no se empieza otra hasta gestionar alguna.
export function PurchaseLimitCard({ storeName, open, loading, onGo }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View collapsable={false} className="gap-3 rounded-2xl bg-amber-50 p-4 dark:bg-amber-950">
      <Text className="text-base font-semibold text-black dark:text-white">{t('purchaseLimitTitle')}</Text>
      <Text className="text-sm text-neutral-600 dark:text-neutral-300">
        {t('purchaseLimitText', { count: open, store: storeName })}
      </Text>
      <ActionButton label={t('purchaseLimitAction')} loading={loading} onPress={onGo} />
    </View>
  );
}
