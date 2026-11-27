import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

type Props = { photosRead: number; photosTotal: number; pairing: boolean };

// El ticket se está leyendo o emparejando: solo hay que esperar (o salir, que sigue solo).
export function TicketWorking({ photosRead, photosTotal, pairing }: Props) {
  const { t } = useTranslation('shopping');
  const current = Math.min(photosRead + 1, photosTotal);
  const text = pairing
    ? t('ticketPairing')
    : photosTotal > 1
      ? t('ticketReadingProgress', { current, total: photosTotal })
      : t('ticketReading');

  return (
    <View className="items-center gap-4 py-8">
      <ActivityIndicator size="large" />
      <Text className="text-center text-base font-medium text-black dark:text-white">{text}</Text>
      <Text className="text-center text-sm text-neutral-500 dark:text-neutral-400">{t('ticketLeaveHint')}</Text>
    </View>
  );
}
