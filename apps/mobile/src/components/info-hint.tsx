import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useShowHelp } from '@/lib/help-preference';

type Props = { label: string; text: string; defaultOpen?: boolean };

// Un "?" que despliega una explicación corta (en móvil no hay hover).
export function InfoHint({ label, text, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const showHelp = useShowHelp();

  if (!showHelp) return null;

  return (
    <View className="gap-2">
      <Pressable onPress={() => setOpen((o) => !o)} hitSlop={8} className="flex-row items-center gap-2 self-start">
        <View className="h-5 w-5 items-center justify-center rounded-full border border-neutral-400 dark:border-neutral-500">
          <Text className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">?</Text>
        </View>
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">{label}</Text>
      </Pressable>
      {open ? (
        <View className="rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">{text}</Text>
        </View>
      ) : null}
    </View>
  );
}
