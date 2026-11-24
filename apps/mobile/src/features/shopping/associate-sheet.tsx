import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { Sheet } from '@/components/sheet';
import { normalizeText } from '@/lib/text';

const MAX_RESULTS = 8;

type Props = {
  // null = cerrada.
  line: { id: string; name: string } | null;
  products: { id: string; name: string; emoji: string | null }[] | undefined;
  failed: boolean;
  onClose: () => void;
  onPick: (lineId: string, productId: string) => void;
};

// Asocia una línea comprada con un producto de la cesta que ya existe.
export function AssociateSheet({ line, products, failed, onClose, onPick }: Props) {
  const { t } = useTranslation('shopping');
  const [text, setText] = useState('');

  useEffect(() => setText(''), [line?.id]);

  const query = normalizeText(text);
  const results = (products ?? [])
    .filter((p) => query.length === 0 || normalizeText(p.name).includes(query))
    .slice(0, MAX_RESULTS);

  return (
    <Sheet visible={line !== null} title={t('associateTitle', { name: line?.name ?? '' })} onClose={onClose}>
      <View className="gap-3">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('associateSearch')}
          placeholderTextColor="#9ca3af"
          autoCorrect={false}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
        />

        <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
          {results.length === 0 ? (
            <Text className="py-2 text-base text-neutral-500 dark:text-neutral-400">{t('associateNone')}</Text>
          ) : (
            results.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => line && onPick(line.id, p.id)}
                className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                {p.emoji ? <Text className="text-lg">{p.emoji}</Text> : null}
                <Text numberOfLines={1} className="flex-1 text-base text-black dark:text-white">
                  {p.name}
                </Text>
              </Pressable>
            ))
          )}
        </ScrollView>

        {failed ? <Text className="text-sm text-red-600">{t('associateError')}</Text> : null}
      </View>
    </Sheet>
  );
}
