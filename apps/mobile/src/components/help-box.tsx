import type { ReactNode } from 'react';
import { View } from 'react-native';

// Cuadro con el texto de ayuda que se despliega al tocar un "?".
export function HelpBox({ children }: { children: ReactNode }) {
  return <View className="gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">{children}</View>;
}
