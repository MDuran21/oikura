import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ExpiryPill } from '@/components/expiry-pill';
import { Sheet } from '@/components/sheet';
import type { StockEntry } from '@/features/inventory/use-stock-entries';
import { daysUntil, expiryAfterOpening, toIsoDate } from '@/lib/expiry';
import { useIconColors } from '@/lib/use-icon-colors';

import { useStockActions } from './use-stock-actions';

type Step = 'menu' | 'consume' | 'open' | 'freeze';

type Props = {
  // null = cerrada.
  entry: StockEntry | null;
  onClose: () => void;
  // Si se pasa, aparece "Ver en el inventario". En la propia pantalla del item no hace falta.
  onView?: () => void;
};

const EMOJI = { consume: '🍽️', open: '🫙', freeze: '❄️', discard: '🗑️', view: '🔎' } as const;

function MenuRow({ label, emoji, onPress, danger = false }: { label: string; emoji: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
      <Text className="text-xl">{emoji}</Text>
      <Text className={`text-base ${danger ? 'text-red-600 dark:text-red-400' : 'text-black dark:text-white'}`}>{label}</Text>
    </Pressable>
  );
}

// Mini menú de una tanda de stock: lo que se puede hacer con ella. Cada acción solo afecta a esa
// tanda (las del mismo producto con otra fecha no se tocan), y con varias unidades se pregunta cuántas.
export function StockActionsSheet({ entry, onClose, onView }: Props) {
  const { t, i18n } = useTranslation('inventory');
  const icons = useIconColors();
  const [step, setStep] = useState<Step>('menu');
  const [quantity, setQuantity] = useState(1);

  const actions = useStockActions(onClose);

  // Cada vez que se abre para otro producto se empieza por el menú.
  useEffect(() => {
    setStep('menu');
    setQuantity(1);
    actions.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id]);

  const total = entry?.quantity ?? 1;
  const food = entry?.category === 'food';
  const frozen = entry?.frozenAt !== null && entry?.frozenAt !== undefined;
  const expired = !frozen && entry?.expiresAt != null && daysUntil(entry.expiresAt) < 0;
  const canOpen = food && !frozen && entry?.status !== 'opened';
  const canFreeze = food && !frozen;

  const formatDate = (date: Date) => date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' });
  const openedExpiry = entry ? expiryAfterOpening(entry.expiresAt, entry.openedShelfLifeDays) : null;
  const keepsOriginal =
    entry?.expiresAt != null && openedExpiry != null && toIsoDate(openedExpiry) === toIsoDate(entry.expiresAt);

  // Con una sola unidad no hace falta preguntar cuántas; las acciones que explican algo sí piden confirmar.
  const start = (next: Exclude<Step, 'menu'>) => {
    if (!entry) return;
    if (next === 'consume' && total === 1) return actions.consume(entry.id, 1);
    if (next === 'open' && total === 1 && entry.openedShelfLifeDays === null) return actions.open(entry.id, 1);
    setQuantity(1);
    setStep(next);
  };

  const confirm = () => {
    if (!entry) return;
    if (step === 'consume') actions.consume(entry.id, quantity);
    if (step === 'freeze') actions.freeze(entry.id, quantity);
    if (step === 'open') {
      actions.open(entry.id, quantity, entry.openedShelfLifeDays !== null && openedExpiry ? toIsoDate(openedExpiry) : undefined);
    }
  };

  const title = entry ? `${entry.emoji ?? '•'}  ${entry.name}` : '';

  return (
    <Sheet visible={entry !== null} title={title} onClose={onClose}>
      {entry ? (
        <View className="gap-4">
          <View className="flex-row flex-wrap items-center gap-2">
            <ExpiryPill expiresAt={entry.expiresAt} frozenAt={entry.frozenAt} />
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {[entry.locationName, total > 1 ? `×${total}` : null, entry.status === 'opened' ? t('opened') : null]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>

          {step === 'menu' ? (
            <View className="gap-2">
              {expired ? <MenuRow emoji={EMOJI.discard} label={t('actions.discard')} danger onPress={() => actions.discard(entry.id)} /> : null}
              {!expired ? <MenuRow emoji={EMOJI.consume} label={t('actions.consume')} onPress={() => start('consume')} /> : null}
              {!expired && canOpen ? <MenuRow emoji={EMOJI.open} label={t('actions.open')} onPress={() => start('open')} /> : null}
              {!expired && canFreeze ? <MenuRow emoji={EMOJI.freeze} label={t('actions.freeze')} onPress={() => start('freeze')} /> : null}
              {onView ? <MenuRow emoji={EMOJI.view} label={t('actions.view')} onPress={onView} /> : null}
            </View>
          ) : (
            <View className="gap-4">
              <Text className="text-lg font-semibold text-black dark:text-white">
                {EMOJI[step]} {t(`actions.${step}`)}
              </Text>

              <Text className="text-base text-neutral-600 dark:text-neutral-300">{t(`actions.${step}Help`)}</Text>

              {step === 'open' && entry.openedShelfLifeDays !== null && openedExpiry ? (
                <Text className="text-base font-medium text-black dark:text-white">
                  {keepsOriginal
                    ? t('actions.openKeepsDate', { date: formatDate(openedExpiry) })
                    : t('actions.openUntil', { n: entry.openedShelfLifeDays, date: formatDate(openedExpiry) })}
                </Text>
              ) : null}

              {total > 1 ? (
                <View className="flex-row items-center justify-between">
                  <Text className="text-base text-neutral-700 dark:text-neutral-300">{t('actions.howMany')}</Text>
                  <View className="flex-row items-center gap-3">
                    <Pressable
                      onPress={() => setQuantity(Math.max(1, quantity - 1))}
                      hitSlop={6}
                      accessibilityLabel={t('stock.less')}
                      className="h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                      <Minus size={16} color={icons.strong} />
                    </Pressable>
                    <Text className="w-8 text-center text-lg font-medium text-black dark:text-white">{quantity}</Text>
                    <Pressable
                      onPress={() => setQuantity(Math.min(total, quantity + 1))}
                      hitSlop={6}
                      accessibilityLabel={t('stock.more')}
                      className="h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
                      <Plus size={16} color={icons.strong} />
                    </Pressable>
                  </View>
                </View>
              ) : null}

              <View className="flex-row gap-3">
                <Pressable
                  onPress={() => setStep('menu')}
                  disabled={actions.busy}
                  className="flex-1 items-center justify-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
                  <Text className="text-base font-semibold text-black dark:text-white">{t('actions.cancel')}</Text>
                </Pressable>
                <View className="flex-1">
                  <ActionButton label={t('actions.confirm')} onPress={confirm} loading={actions.busy} />
                </View>
              </View>
            </View>
          )}

          {actions.failed ? <Text className="text-sm text-red-600">{t('actions.error')}</Text> : null}
        </View>
      ) : null}
    </Sheet>
  );
}
