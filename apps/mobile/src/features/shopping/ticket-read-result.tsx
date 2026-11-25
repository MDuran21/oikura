import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

type Props = { lines: { name: string; quantity: number }[]; onClose: () => void };

// Lo que la IA ha entendido del ticket, tal cual, sin emparejar ni guardar nada.
export function TicketReadResult({ lines, onClose }: Props) {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');

  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text className="text-lg font-semibold text-black dark:text-white">{t('ticketReadTitle')}</Text>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('ticketReadNote')}</Text>
        <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {t('ticketReadCount', { count: lines.length })}
        </Text>
      </View>

      {lines.length === 0 ? (
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('ticketReadNothing')}</Text>
      ) : (
        <View className="gap-2">
          {lines.map((line, index) => (
            <View
              key={`${line.name}-${index}`}
              className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
              <Text className="w-10 text-base font-semibold text-neutral-500 dark:text-neutral-400">
                {line.quantity}×
              </Text>
              <Text numberOfLines={2} className="flex-1 text-base text-black dark:text-white">
                {line.name}
              </Text>
            </View>
          ))}
        </View>
      )}

      <ActionButton label={tc('close')} onPress={onClose} />
    </View>
  );
}
