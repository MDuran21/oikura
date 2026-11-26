import { CircleCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { HelpButton } from '@/components/help-button';
import type { TicketPhase } from '@/features/ticket/use-ticket';

type Props = {
  phase: TicketPhase;
  // Leyendo la foto `current` de `total`, o emparejando.
  progress: { current: number; total: number; pairing: boolean };
  // closing: ya no queda nada por ordenar y la compra está a punto de cerrarse.
  closing?: boolean;
  onUpload: () => void;
  onOpen: () => void;
  // Abriendo la pantalla del ticket: el botón enseña que está en ello.
  opening?: boolean;
  error?: string | null;
};

// El ticket en la pantalla de ordenar: invita a subirlo, dice cómo va o lleva a revisarlo.
export function TicketCard({ phase, progress, closing = false, onUpload, onOpen, opening = false, error }: Props) {
  const { t } = useTranslation('shopping');

  if (phase === 'applied') {
    return (
      <View className="flex-row items-center gap-2 rounded-2xl bg-green-50 px-4 py-3 dark:bg-green-950">
        <CircleCheck size={18} color="#16a34a" />
        <Text className="text-sm font-medium text-green-700 dark:text-green-300">{t('ticketAppliedDone')}</Text>
      </View>
    );
  }

  if (phase === 'none') {
    return (
      <View collapsable={false} className="gap-3 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
        <View className="flex-row items-center gap-2">
          <Text className="shrink text-base font-semibold text-black dark:text-white" numberOfLines={1}>
            {closing ? t('ticketCheckTitle') : t('ticketCardTitle')}
          </Text>
          {closing ? null : (
            <View className="rounded-full bg-green-100 px-2.5 py-0.5 dark:bg-green-950">
              <Text className="text-xs font-medium text-green-700 dark:text-green-300">{t('ticketRecommended')}</Text>
            </View>
          )}
          <HelpButton
            label={t('ticketHelpTitle')}
            paragraphs={[t('ticketHelpCheck'), t('ticketHelpLearn'), t('ticketHelpOptional')]}
          />
        </View>
        <Text className="text-sm text-neutral-600 dark:text-neutral-300">
          {closing ? t('ticketCheckText') : t('ticketCardText')}
        </Text>
        <ActionButton label={t('ticketUpload')} onPress={onUpload} />
        {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      </View>
    );
  }

  const working = phase === 'working';
  const title =
    phase === 'review'
      ? t('ticketCardReviewTitle')
      : working
        ? progress.pairing
          ? t('ticketPairing')
          : progress.total > 1
            ? t('ticketReadingProgress', { current: progress.current, total: progress.total })
            : t('ticketReading')
        : t('ticketCardPendingTitle');
  const text = phase === 'review' ? t('ticketCardReviewText') : working ? t('ticketCardWorkingText') : t('ticketCardPendingText');

  return (
    <View collapsable={false} className="gap-3 rounded-2xl bg-blue-50 p-4 dark:bg-blue-950">
      <View className="flex-row items-center gap-2">
        {working ? <ActivityIndicator size="small" /> : null}
        <Text className="shrink text-base font-semibold text-black dark:text-white" numberOfLines={2}>
          {title}
        </Text>
      </View>
      <Text className="text-sm text-neutral-600 dark:text-neutral-300">{text}</Text>
      <ActionButton
        label={phase === 'review' ? t('ticketReviewOpen') : t('ticketOpen')}
        onPress={onOpen}
        loading={opening}
      />
    </View>
  );
}
