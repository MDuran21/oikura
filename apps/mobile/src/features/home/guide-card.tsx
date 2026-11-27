import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type Props = { title: string; text: string; children: ReactNode };

// Card de primeros pasos del inicio (crear la primera cesta, el primer producto…).
export function GuideCard({ title, text, children }: Props) {
  return (
    <View className="mx-6 gap-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
      <View className="gap-1">
        <Text className="text-lg font-semibold text-black dark:text-white">{title}</Text>
        <Text className="text-base text-neutral-600 dark:text-neutral-300">{text}</Text>
      </View>
      {children}
    </View>
  );
}
