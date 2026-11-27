import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

type Props = { title: string; children: ReactNode };

// Bloque de Configuración: título en mayúsculas y una card con su contenido.
export function SettingsBlock({ title, children }: Props) {
  return (
    <View className="gap-2">
      <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">{title}</Text>
      <View className="gap-5 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">{children}</View>
    </View>
  );
}

// Separador fino entre opciones de un mismo bloque.
export function SettingsDivider() {
  return <View className="h-px bg-neutral-200 dark:bg-neutral-700" />;
}
