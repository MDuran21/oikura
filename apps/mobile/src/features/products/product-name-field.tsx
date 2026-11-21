import { Smile } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { EmojiPicker } from '@/components/emoji-picker';
import { TextField } from '@/components/text-field';
import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  name: string;
  onNameChange: (value: string) => void;
  emoji: string | null;
  onEmojiChange: (value: string | null) => void;
};

// Nombre del producto con el círculo del emoji a su izquierda (toca para elegir otro).
export function ProductNameField({ name, onNameChange, emoji, onEmojiChange }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [picking, setPicking] = useState(false);

  return (
    <View className="flex-row items-end gap-3">
      <Pressable
        onPress={() => setPicking(true)}
        accessibilityRole="button"
        accessibilityLabel={t('emojiPickerTitle')}
        className="h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
        {emoji ? <Text className="text-2xl">{emoji}</Text> : <Smile size={24} color={icons.muted} />}
      </Pressable>

      <View className="flex-1">
        <TextField
          label={t('productNameLabel')}
          placeholder={t('productNamePlaceholder')}
          value={name}
          onChangeText={onNameChange}
          autoCapitalize="sentences"
          maxLength={80}
        />
      </View>

      <EmojiPicker visible={picking} selected={emoji} onSelect={onEmojiChange} onClose={() => setPicking(false)} />
    </View>
  );
}
