import { Text, TextInput, View, type TextInputProps } from 'react-native';

type Props = TextInputProps & { label: string };

export function TextField({ label, ...props }: Props) {
  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</Text>
      <TextInput
        placeholderTextColor="#9ca3af"
        className="rounded-lg border border-neutral-300 bg-white px-3 py-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
        {...props}
      />
    </View>
  );
}
