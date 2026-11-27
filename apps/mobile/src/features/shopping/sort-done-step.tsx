import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

type Props = {
  ticketInProgress: boolean;
  // La card del ticket, en su versión de "¿la compruebas con el ticket?".
  ticketCard: ReactNode;
  closing: boolean;
  closeFailed: boolean;
  onClose: () => void;
};

// Todo ordenado: último paso de la compra, comprobarla con el ticket si quieres y cerrarla.
export function SortDoneStep({ ticketInProgress, ticketCard, closing, closeFailed, onClose }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <View className="gap-4 py-2">
      <View className="gap-1">
        <Text className="text-base font-medium text-black dark:text-white">{t('sortDoneTitle')}</Text>
        <Text className="text-base text-neutral-500 dark:text-neutral-400">
          {ticketInProgress ? t('sortDoneTicketText') : t('sortDoneText')}
        </Text>
      </View>
      {ticketCard}
      {closeFailed ? <Text className="text-sm text-red-600">{t('closePurchaseError')}</Text> : null}
      <Pressable
        onPress={onClose}
        disabled={closing}
        accessibilityRole="button"
        className={`items-center rounded-xl border border-neutral-300 py-3 dark:border-neutral-700 ${
          closing ? 'opacity-50' : ''
        }`}>
        <Text className="text-base font-medium text-black dark:text-white">{t('closePurchase')}</Text>
      </Pressable>
    </View>
  );
}
