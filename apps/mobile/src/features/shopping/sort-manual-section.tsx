import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { PendingStockCard } from '@/features/stock/pending-stock-card';
import type { StockDraft } from '@/features/stock/use-stock-draft';

import { LooseLineCard } from './loose-line-card';
import { SectionTitle } from './section-title';
import type { useSortPurchase } from './use-sort-purchase';

type Sorter = ReturnType<typeof useSortPurchase>;
type Line = Sorter['loose'][number];

type Props = {
  // Con un ticket en marcha se termina primero el ticket: lo de a mano se ve, pero no se toca.
  locked: boolean;
  draft: StockDraft;
  locations: { id: string; name: string }[] | undefined;
  lines: Sorter['lines'];
  loose: Line[];
  accepted: Set<string>;
  onToggleAccepted: (productId: string) => void;
  collapsed: Set<string>;
  onToggleCollapsed: (productId: string) => void;
  // Quitar una card borra sus líneas de la compra.
  onRemoveCard: (productId: string) => void;
  onCreate: (line: Line) => void;
  onAssociate: (line: Line) => void;
  onIgnore: (line: Line) => void;
  // Guardar lo aceptado: cuántas, por qué no se puede (o null) y cómo va.
  acceptedCount: number;
  problem: string | null;
  canSave: boolean;
  saving: boolean;
  saveFailed: boolean;
  onSave: () => void;
};

// "Ajustar a mano": las cards de lo que ya es producto, lo comprado sin producto y el botón de guardar.
export function SortManualSection(props: Props) {
  const { t } = useTranslation('shopping');
  const { t: ti } = useTranslation('inventory');
  const { draft, lines, loose, accepted, collapsed } = props;

  return (
    <>
      <Text className="text-2xl font-bold text-black dark:text-white">{t('sortManual')}</Text>
      {props.locked ? (
        <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('sortLockedByTicket')}</Text>
      ) : null}
      <View
        pointerEvents={props.locked ? 'none' : 'auto'}
        style={{ opacity: props.locked ? 0.45 : 1 }}
        className="gap-6">
        {draft.cards.length > 0 ? (
          <View className="gap-3">
            <SectionTitle label={t('sortToSave')} count={draft.cards.length} />
            <View className="gap-4">
              {draft.cards.map((card) => (
                <PendingStockCard
                  key={card.product.id}
                  card={card}
                  locations={props.locations}
                  draft={draft}
                  accepted={accepted.has(card.product.id)}
                  onToggleAccepted={() => props.onToggleAccepted(card.product.id)}
                  collapsed={collapsed.has(card.product.id)}
                  onToggleCollapsed={() => props.onToggleCollapsed(card.product.id)}
                  emoji={lines.find((l) => l.productId === card.product.id)?.emoji}
                  onRemove={() => props.onRemoveCard(card.product.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {loose.length > 0 ? (
          <View className="gap-3">
            <SectionTitle label={t('sortLoose')} count={loose.length} hint={t('sortLooseHint')} />
            <View className="gap-3">
              {loose.map((line) => (
                <LooseLineCard
                  key={line.id}
                  line={line}
                  onCreate={() => props.onCreate(line)}
                  onAssociate={() => props.onAssociate(line)}
                  onIgnore={() => props.onIgnore(line)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {draft.cards.length > 0 ? (
          <View className="gap-2">
            {props.acceptedCount === 0 ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">{ti('stock.nothingAccepted')}</Text>
            ) : props.problem ? (
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">{props.problem}</Text>
            ) : null}
            {props.saveFailed ? <Text className="text-sm text-red-600">{ti('stock.error')}</Text> : null}
            <ActionButton
              label={props.acceptedCount > 0 ? `${ti('stock.save')} (${props.acceptedCount})` : ti('stock.save')}
              onPress={props.onSave}
              disabled={!props.canSave}
              loading={props.saving}
            />
          </View>
        ) : null}
      </View>
    </>
  );
}
