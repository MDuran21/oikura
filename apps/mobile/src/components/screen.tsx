import { View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function Screen({ style, ...props }: Omit<ViewProps, 'className'>) {
  const insets = useSafeAreaInsets();

  return (
    <View
      {...props}
      className="flex-1 bg-white dark:bg-neutral-900"
      style={[{ paddingTop: insets.top, paddingBottom: insets.bottom }, style]}
    />
  );
}
