import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

type Props = {
  // Qué pasó: el error traducido, o que faltan fotos por leer.
  message: string;
  canRetry: boolean;
  canAddMissing: boolean;
  canContinue: boolean;
  onRetry: () => void;
  onAddMissing: () => void;
  onContinue: () => void;
  onDiscard: () => void;
};

// El ticket falló o se cortó a medias: qué pasó y cómo seguir.
export function TicketPending(props: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-4 py-2">
      <View className="gap-1">
        <Text className="text-base font-medium text-black dark:text-white">{t('ticketCardPendingTitle')}</Text>
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{props.message}</Text>
      </View>
      {props.canRetry ? <ActionButton label={t('ticketRetry')} onPress={props.onRetry} /> : null}
      {props.canAddMissing ? <ActionButton label={t('ticketAddMissing')} onPress={props.onAddMissing} /> : null}
      {props.canContinue ? (
        <Pressable
          onPress={props.onContinue}
          accessibilityRole="button"
          className="items-center rounded-xl border border-neutral-300 py-3 dark:border-neutral-700">
          <Text className="text-base font-medium text-black dark:text-white">{t('ticketContinueRead')}</Text>
        </Pressable>
      ) : null}
      <Pressable onPress={props.onDiscard} hitSlop={8} className="items-center">
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('ticketDiscard')}</Text>
      </Pressable>
    </View>
  );
}
