import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { HelpButton } from '@/components/help-button';

type Props = {
  onPress: () => void;
  error: string | null;
};

// Invitación a subir el ticket al ordenar la compra: dice para qué sirve y que es lo más recomendable.
export function TicketCard({ onPress, error }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View collapsable={false} className="gap-3 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <View className="flex-row items-center gap-2">
        <Text className="shrink text-base font-semibold text-black dark:text-white" numberOfLines={1}>
          {t('ticketCardTitle')}
        </Text>
        <View className="rounded-full bg-green-100 px-2.5 py-0.5 dark:bg-green-950">
          <Text className="text-xs font-medium text-green-700 dark:text-green-300">{t('ticketRecommended')}</Text>
        </View>
        <HelpButton
          label={t('ticketHelpTitle')}
          paragraphs={[t('ticketHelpCheck'), t('ticketHelpLearn'), t('ticketHelpOptional')]}
        />
      </View>
      <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('ticketCardText')}</Text>
      <ActionButton label={t('ticketUpload')} onPress={onPress} />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
    </View>
  );
}
