import { Pressable, Text } from 'react-native';

import { useShowHelp } from '@/lib/help-preference';

type Props = { label: string; onPress: () => void };

// El circulito "?" que va junto al título. No se pinta si el usuario desactivó las ayudas.
export function HelpButton({ label, onPress }: Props) {
  const showHelp = useShowHelp();

  if (!showHelp) return null;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-6 w-6 items-center justify-center rounded-full border border-neutral-400 dark:border-neutral-500">
      <Text className="text-sm font-semibold text-neutral-500 dark:text-neutral-400">?</Text>
    </Pressable>
  );
}
