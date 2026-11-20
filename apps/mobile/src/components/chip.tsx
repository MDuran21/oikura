import { Pressable, Text } from 'react-native';

type Props = { label: string; selected?: boolean; onPress: () => void };

export function Chip({ label, selected = false, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-3 py-1.5 ${selected ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
      <Text
        className={`text-sm ${selected ? 'text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'}`}>
        {label}
      </Text>
    </Pressable>
  );
}
