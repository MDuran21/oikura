import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { HelpBox } from '@/components/help-box';
import { HelpButton } from '@/components/help-button';
import { useShowHelp } from '@/lib/help-preference';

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

// Cabecera de las pestañas: título con su "?", subtítulo y, si se despliega, la explicación.
export function TabHeader({ title, subtitle, helpTitle, helpText, action, bottomSpace = false }: Props) {
  const showHelp = useShowHelp();
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <View className={`gap-3 pt-4 ${bottomSpace ? 'pb-4' : ''}`}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-3">
          <Text className="text-2xl font-bold text-black dark:text-white">{title}</Text>
          <HelpButton label={helpTitle} onPress={() => setHelpOpen((o) => !o)} />
        </View>
        {action}
      </View>
      <Text className="text-base text-neutral-500 dark:text-neutral-400">{subtitle}</Text>
      {showHelp && helpOpen ? (
        <HelpBox>
          <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{helpTitle}</Text>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">{helpText}</Text>
        </HelpBox>
      ) : null}
    </View>
  );
}
