import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { useProductSearch } from '@/features/products/use-product-search';
import { useIconColors } from '@/lib/use-icon-colors';

const MAX_SUGGESTIONS = 4;

type Props = {
  storeId: string;
  onAddNames: (names: string[]) => void;
  onAddExisting: (productId: string) => void;
  adding: boolean;
};

// Campo para apuntar. Acepta varias cosas separadas por comas y, mientras escribes,
// propone moldes que ya tienes para no crear duplicados parecidos.
export function AddToList({ storeId, onAddNames, onAddExisting, adding }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [text, setText] = useState('');

  const names = text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  // Con varias cosas separadas por comas, se busca solo la que estás escribiendo (la última).
  const lastComma = text.lastIndexOf(',');
  const current = text.slice(lastComma + 1);
  const search = useProductSearch(current, {
    storeId,
    excludeOnList: true,
    suggestedFirst: true,
    pageSize: MAX_SUGGESTIONS,
    minLength: 2,
  });
  const suggestions = search.items;

  const submit = () => {
    if (names.length === 0) return;
    onAddNames(names);
    setText('');
  };

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          placeholder={t('addPlaceholder')}
          placeholderTextColor="#9ca3af"
          returnKeyType="done"
          autoCapitalize="sentences"
          autoCorrect={false}
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
        />
        <Pressable
          onPress={submit}
          disabled={names.length === 0 || adding}
          accessibilityRole="button"
          accessibilityLabel={t('add')}
          className={`h-11 w-11 items-center justify-center rounded-lg bg-neutral-900 dark:bg-white ${
            names.length === 0 || adding ? 'opacity-40' : ''
          }`}>
          {adding ? <ActivityIndicator color={icons.onButton} /> : <Plus size={22} color={icons.onButton} />}
        </Pressable>
      </View>

      {suggestions.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => {
            onAddExisting(p.id);
            // Se quita lo que estabas escribiendo y se conserva lo anterior a la última coma.
            setText(lastComma >= 0 ? `${text.slice(0, lastComma + 1)} ` : '');
          }}
          className="flex-row items-center gap-3 rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800">
          {p.emoji ? <Text className="text-base">{p.emoji}</Text> : null}
          <Text className="flex-1 text-sm text-neutral-700 dark:text-neutral-200">{p.name}</Text>
          <Text className="text-xs text-neutral-400 dark:text-neutral-500">
            {p.suggested ? t('suggestedTag') : t('alreadyHave')}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
