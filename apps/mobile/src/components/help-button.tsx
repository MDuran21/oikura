import { CircleQuestionMark } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { useShowHelp } from '@/lib/help-preference';
import { useIconColors } from '@/lib/use-icon-colors';

type Props = { label: string; onPress: () => void };

// El icono de ayuda que va junto al título. No se pinta si el usuario desactivó las ayudas.
export function HelpButton({ label, onPress }: Props) {
  const showHelp = useShowHelp();
  const colors = useIconColors();

  if (!showHelp) return null;

  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
      <CircleQuestionMark size={22} color={colors.muted} />
    </Pressable>
  );
}
