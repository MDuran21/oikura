import { Text, View } from 'react-native';

type Props = { label: string; count: number; hint?: string };

// Título de sección en mayúsculas con su contador, y una línea de ayuda opcional debajo.
export function SectionTitle({ label, count, hint }: Props) {
  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-2">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">{label}</Text>
        <View className="rounded-full bg-neutral-200 px-2 py-0.5 dark:bg-neutral-700">
          <Text className="text-xs font-semibold text-neutral-700 dark:text-neutral-200">{count}</Text>
        </View>
      </View>
      {hint ? <Text className="text-sm text-neutral-500 dark:text-neutral-400">{hint}</Text> : null}
    </View>
  );
}
