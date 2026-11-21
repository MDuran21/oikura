import { useRouter } from 'expo-router';
import { Mic, PackagePlus, Receipt } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { useIconColors } from '@/lib/use-icon-colors';
import { useTicketEntry } from '@/lib/use-ticket-entry';

type Props = { visible: boolean; onClose: () => void };

// Formas de añadir productos desde el inventario: desde tus productos, por voz o con un ticket.
export function AddSheet({ visible, onClose }: Props) {
  const { t } = useTranslation('inventory');
  const router = useRouter();
  const openTicket = useTicketEntry();
  const icons = useIconColors();

  // Primero se cierra la hoja y después se navega.
  const goTo = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Sheet visible={visible} title={t('add.title')} onClose={onClose}>
      <View className="gap-2">
        <Pressable
          onPress={goTo(() => router.push('/add-stock'))}
          className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
          <PackagePlus size={20} color={icons.strong} />
          <Text className="text-base text-black dark:text-white">{t('add.fromProducts')}</Text>
        </Pressable>
        <Pressable
          onPress={goTo(() => router.push('/voice'))}
          className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
          <Mic size={20} color={icons.strong} />
          <Text className="text-base text-black dark:text-white">{t('add.speak')}</Text>
        </Pressable>
        <Pressable
          onPress={goTo(openTicket)}
          className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
          <Receipt size={20} color={icons.strong} />
          <Text className="text-base text-black dark:text-white">{t('add.ticket')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}
