import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

type Props = {
  badDates: boolean;
  inCart: number;
  busy: boolean;
  finishing: boolean;
  cancelling: boolean;
  onFinish: () => void;
  onCancel: () => void;
};

// Lo de abajo mientras compras: terminar la compra (con algo en el carro) o cancelarla.
export function ShoppingFooter({ badDates, inCart, busy, finishing, cancelling, onFinish, onCancel }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-3">
      {badDates ? <Text className="text-sm text-red-600">{t('finishBadDates')}</Text> : null}
      {inCart > 0 ? (
        <ActionButton
          disabled={badDates || busy}
          label={t('finishShopping')}
          onPress={onFinish}
          loading={finishing}
        />
      ) : null}
      <Pressable onPress={onCancel} disabled={cancelling || busy} hitSlop={8} className="items-center py-2">
        {cancelling ? (
          <ActivityIndicator />
        ) : (
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('cancelShopping')}</Text>
        )}
      </Pressable>
    </View>
  );
}
