import { Pressable, Text } from 'react-native';

type Props = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  // sm: filtros y etiquetas. md: opciones de un formulario (más grande, con la elegida en negrita).
  size?: 'sm' | 'md';
};

export function Chip({ label, selected = false, onPress, size = 'sm' }: Props) {
  const md = size === 'md';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border ${md ? 'px-4 py-2' : 'px-3 py-1.5'} ${selected ? 'border-neutral-900 bg-neutral-900 dark:border-white dark:bg-white' : 'border-neutral-300 bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-800'}`}>
      <Text
        className={`text-sm ${selected ? `${md ? 'font-semibold ' : ''}text-white dark:text-neutral-900` : 'text-neutral-700 dark:text-neutral-300'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
