import { Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { Sheet } from '@/components/sheet';

type Props = {
  line: { id: string; name: string } | null;
  onClose: () => void;
  onRemove: (line: { id: string; name: string }) => void;
};

// Menú de una línea mientras compras: de momento, solo "no lo quiero".
export function LineMenuSheet({ line, onClose, onRemove }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <Sheet visible={line !== null} title={line?.name ?? ''} onClose={onClose}>
      <Pressable
        onPress={() => line && onRemove(line)}
        accessibilityRole="button"
        className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
        <Trash2 size={20} color="#dc2626" />
        <Text className="text-base text-red-600 dark:text-red-400">{t('dontWant')}</Text>
      </Pressable>
    </Sheet>
  );
}
