import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { OutcomeIcon, type OutcomeKind } from './outcome';

// Lo reconocido, plegado. Desplegarlo solo vuelve a pintar este bloque, no toda la revisión.
export function SureGroup({
  rows,
  onPress,
}: {
  rows: { index: number; text: string; kind: OutcomeKind }[];
  onPress: (index: number) => void;
}) {
  const { t } = useTranslation('shopping');
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-2">
      <Pressable onPress={() => setOpen((v) => !v)} className="rounded-xl bg-green-100 px-4 py-3 dark:bg-green-950">
        <Text className="text-base font-medium text-green-700 dark:text-green-300">
          {t('ticketRecognized', { count: rows.length })}
        </Text>
      </Pressable>
      {open
        ? rows.map((r) => (
            <Pressable
              key={r.index}
              onPress={() => onPress(r.index)}
              className="flex-row items-center gap-2 rounded-lg px-2 py-1.5">
              <OutcomeIcon kind={r.kind} size={14} />
              <Text numberOfLines={1} className="flex-1 text-sm text-neutral-600 dark:text-neutral-300">
                {r.text}
              </Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}
