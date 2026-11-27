import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Switch, Text, View, useColorScheme } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  icon: LucideIcon;
  title: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
  // Algo debajo (p. ej. un aviso si no se pudo activar).
  children?: ReactNode;
};

// Opción de Configuración con interruptor: verde activado, gris apagado.
export function SwitchRow({ icon: Icon, title, hint, value, onChange, children }: Props) {
  const icons = useIconColors();
  const dark = useColorScheme() === 'dark';
  const off = dark ? '#525252' : '#d4d4d4';

  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        <Icon size={20} color={icons.strong} />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-medium text-black dark:text-white">{title}</Text>
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{hint}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ false: off, true: '#16a34a' }}
          thumbColor="#ffffff"
          ios_backgroundColor={off}
        />
      </View>
      {children}
    </View>
  );
}
