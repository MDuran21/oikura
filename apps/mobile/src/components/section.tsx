import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: ReactNode;
};

export function Section({ title, actionLabel, onAction, children }: Props) {
  return (
    <View className="gap-3">
      <View className="flex-row items-baseline justify-between px-6">
        <Text className="text-lg font-semibold text-black dark:text-white">{title}</Text>
        {actionLabel ? (
          <Pressable onPress={onAction} hitSlop={8}>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}
