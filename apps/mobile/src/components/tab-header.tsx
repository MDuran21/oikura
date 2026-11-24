import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { HelpButton } from '@/components/help-button';

type Props = {
  title: string;
  subtitle: string;
  helpTitle: string;
  helpText: string;
  // Botón a la derecha del título (p. ej. el "+").
  action?: ReactNode;
  // Margen inferior para listas con poco espacio entre filas.
  bottomSpace?: boolean;
};

// Cabecera de las pestañas: título con su "?" (que abre la explicación) y subtítulo.
export function TabHeader({ title, subtitle, helpTitle, helpText, action, bottomSpace = false }: Props) {
  return (
    <View className={`gap-3 pt-4 ${bottomSpace ? 'pb-4' : ''}`}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <Text className="text-2xl font-bold text-black dark:text-white">{title}</Text>
          <HelpButton label={helpTitle} paragraphs={[helpText]} />
        </View>
        {action}
      </View>
      <Text className="text-base text-neutral-500 dark:text-neutral-400">{subtitle}</Text>
    </View>
  );
}
