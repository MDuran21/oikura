import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

// Fila de etiquetas que se desliza hacia los lados en vez de saltar a otra línea.
export function ChipScroller({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8 }}>
      {children}
    </ScrollView>
  );
}
