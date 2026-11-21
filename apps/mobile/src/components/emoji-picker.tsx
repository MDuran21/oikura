import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';

// Selección corta de emojis de comida y hogar. Sin dependencias nativas.
const EMOJIS = [
  '🥛', '🧀', '🥚', '🧈', '🍞', '🥖', '🥐', '🥞', '🍎', '🍌', '🍊', '🍋', '🍇', '🍓', '🍐', '🍑',
  '🍉', '🥝', '🥑', '🍅', '🥕', '🥦', '🥬', '🥒', '🌽', '🥔', '🧅', '🧄', '🍄', '🌶️', '🥩', '🍗',
  '🥓', '🍖', '🐟', '🍤', '🍝', '🍚', '🍕', '🍔', '🌭', '🥪', '🌮', '🥫', '🍜', '🥣', '🥗', '🍿',
  '🍫', '🍪', '🍰', '🍦', '🍯', '🥜', '🧂', '🫒', '🥤', '🧃', '☕', '🍵', '🍷', '🍺', '💧', '🧊',
  '🧻', '🧼', '🧴', '🧽', '🧹', '🪥', '💊', '🐶', '🐱', '👶', '🔋', '💡',
];

type Props = {
  visible: boolean;
  selected: string | null;
  onSelect: (emoji: string | null) => void;
  onClose: () => void;
};

export function EmojiPicker({ visible, selected, onSelect, onClose }: Props) {
  const { t } = useTranslation('shopping');

  return (
    <Sheet visible={visible} title={t('emojiPickerTitle')} onClose={onClose}>
      <ScrollView>
        <View className="flex-row flex-wrap gap-2">
          {EMOJIS.map((e) => (
            <Pressable
              key={e}
              onPress={() => {
                onSelect(e);
                onClose();
              }}
              className={`h-12 w-12 items-center justify-center rounded-xl ${selected === e ? 'bg-neutral-300 dark:bg-neutral-600' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
              <Text className="text-2xl">{e}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {selected ? (
        <Pressable
          onPress={() => {
            onSelect(null);
            onClose();
          }}
          className="items-center py-2">
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('emojiRemove')}</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}
