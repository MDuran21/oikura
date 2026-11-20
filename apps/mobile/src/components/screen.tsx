import { View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = Omit<ViewProps, 'className'> & {
  // Las pantallas dentro de pestañas no necesitan el margen inferior del sistema:
  // la barra de pestañas ya lo cubre.
  withBottomInset?: boolean;
};

export function Screen({ style, withBottomInset = true, ...props }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      {...props}
      className="flex-1 bg-white dark:bg-neutral-900"
      style={[{ paddingTop: insets.top, paddingBottom: withBottomInset ? insets.bottom : 0 }, style]}
    />
  );
}
