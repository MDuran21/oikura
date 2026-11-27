import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Sheet } from '@/components/sheet';

// Emojis para los productos, por secciones del súper. Lo justo para cubrir casi todo lo que se compra,
// sin dependencias nativas (solo emojis que se ven bien en móviles de hace unos años).
const GROUPS = [
  { key: 'fruit', emojis: ['🍎', '🍏', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝'] },
  { key: 'veg', emojis: ['🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🧄', '🧅', '🥔', '🍠', '🍄', '🫘'] },
  { key: 'meat', emojis: ['🥩', '🍗', '🍖', '🥓', '🌭', '🐟', '🦐', '🦑', '🐙', '🦀', '🦞', '🦪', '🍤'] },
  { key: 'dairy', emojis: ['🥛', '🧀', '🧈', '🥚', '🍳', '🍼'] },
  { key: 'bakery', emojis: ['🍞', '🥖', '🥐', '🥯', '🫓', '🥞', '🧇', '🥣'] },
  { key: 'pantry', emojis: ['🍝', '🍚', '🍜', '🥫', '🫙', '🧂', '🫒', '🍯', '🌰', '🥜', '🍲', '🥘', '🌮', '🥙', '🥟'] },
  { key: 'frozen', emojis: ['🧊', '🍕', '🍦', '🍨', '🍟', '🍔', '🥪', '🍣', '🥗', '🌯', '🍱'] },
  { key: 'sweets', emojis: ['🍫', '🍬', '🍭', '🍮', '🍩', '🍪', '🧁', '🍰', '🎂', '🥧', '🍿', '🥨'] },
  { key: 'drinks', emojis: ['💧', '🥤', '🧃', '🧋', '☕', '🍵', '🫖', '🍷', '🍾', '🥂', '🍺', '🥃', '🍸', '🍹', '🧉'] },
  { key: 'cleaning', emojis: ['🧻', '🧼', '🧽', '🧴', '🧹', '🧺', '🪣', '🗑️', '🧤', '🕯️', '💡', '🔋'] },
  { key: 'hygiene', emojis: ['🪥', '🪒', '💊', '🩹', '🌡️', '💄', '🧷'] },
  { key: 'babyPets', emojis: ['👶', '🧸', '🐶', '🐱', '🐾', '🦴', '🐦'] },
] as const;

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
      <ScrollView contentContainerStyle={{ gap: 16 }}>
        {GROUPS.map((group) => (
          <View key={group.key} className="gap-2">
            <Text className="text-xs font-semibold uppercase text-neutral-500 dark:text-neutral-400">
              {t(`emojiGroup.${group.key}`)}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {group.emojis.map((e) => (
                <Pressable
                  key={e}
                  onPress={() => {
                    onSelect(e);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={e}
                  className={`h-12 w-12 items-center justify-center rounded-xl ${selected === e ? 'bg-neutral-300 dark:bg-neutral-600' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                  <Text className="text-2xl">{e}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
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
