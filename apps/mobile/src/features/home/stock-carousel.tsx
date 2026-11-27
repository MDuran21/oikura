import { ScrollView } from 'react-native';

import { StockCard } from '@/components/stock-card';
import type { StockEntry } from '@/features/inventory/use-stock-entries';

const CAROUSEL_STYLE = { gap: 12, paddingHorizontal: 24 } as const;

type Props = { entries: { item: StockEntry }[]; onSelect: (item: StockEntry) => void };

// Fila deslizable de cards de stock (lo caducado, lo que caduca pronto).
export function StockCarousel({ entries, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={CAROUSEL_STYLE}>
      {entries.map(({ item }) => (
        <StockCard
          key={item.id}
          name={item.name}
          emoji={item.emoji}
          quantity={item.quantity}
          onPress={() => onSelect(item)}
          locationName={item.locationName}
          opened={item.status === 'opened'}
          expiresAt={item.expiresAt}
          frozenAt={item.frozenAt}
        />
      ))}
    </ScrollView>
  );
}
