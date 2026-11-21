import { Minus, Plus, Trash2, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { LocationPicker } from '@/features/products/location-picker';
import { formatDateInput, isDateInputInvalid, parseDateInput } from '@/lib/date-input';
import { daysUntil } from '@/lib/expiry';
import { useIconColors } from '@/lib/use-icon-colors';

import type { DraftCard, Lot, StockDraft } from './use-stock-draft';

type Props = {
  card: DraftCard;
  locations: { id: string; name: string }[] | undefined;
  draft: StockDraft;
};

function Stepper({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-9 w-9 items-center justify-center rounded-lg bg-white dark:bg-neutral-700">
      {children}
    </Pressable>
  );
}

// Una tanda de unidades: cuántas son y cuándo caducan.
function LotRow({
  lot,
  food,
  removable,
  onQuantity,
  onDate,
  onRemove,
}: {
  lot: Lot;
  food: boolean;
  removable: boolean;
  onQuantity: (quantity: number) => void;
  onDate: (date: string) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();

  const parsed = parseDateInput(lot.date);
  const invalid = isDateInputInvalid(lot.date) && lot.date.length === 8;
  const days = parsed ? daysUntil(parsed.date) : null;

  // Texto de ayuda bajo la fecha, con las mismas frases que usa el inventario.
  const hint =
    days === null
      ? null
      : days < -1
        ? t('expiry.expiredAgo', { days: -days })
        : days === -1
          ? t('expiry.expiredYesterday')
          : days === 0
            ? t('expiry.today')
            : days === 1
              ? t('expiry.tomorrow')
              : t('expiry.inDays', { days });

  return (
    <View className="gap-1">
      <View className="flex-row items-center gap-3">
        <View className="flex-row items-center gap-2">
          <Stepper onPress={() => onQuantity(lot.quantity - 1)} label={t('stock.less')}>
            <Minus size={16} color={icons.strong} />
          </Stepper>
          <Text className="w-7 text-center text-base font-medium text-black dark:text-white">{lot.quantity}</Text>
          <Stepper onPress={() => onQuantity(lot.quantity + 1)} label={t('stock.more')}>
            <Plus size={16} color={icons.strong} />
          </Stepper>
        </View>

        {food ? (
          <>
            <TextInput
              value={lot.date}
              onChangeText={(v) => onDate(formatDateInput(v))}
              placeholder={t('stock.datePlaceholder')}
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              maxLength={8}
              className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-center text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
            {removable ? (
              <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={t('stock.removeDate')}>
                <Trash2 size={18} color={icons.muted} />
              </Pressable>
            ) : null}
          </>
        ) : null}
      </View>

      {food && (hint || invalid) ? (
        <Text className={`text-xs ${invalid ? 'text-red-600' : 'text-neutral-500 dark:text-neutral-400'} text-right`}>
          {invalid ? t('stock.invalidDate') : hint}
        </Text>
      ) : null}
    </View>
  );
}

// Una card por producto elegido: se retoca antes de guardarlo como stock de verdad.
export function PendingStockCard({ card, locations, draft }: Props) {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();
  const { product, lots } = card;
  const food = product.category === 'food';
  const total = lots.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <View className="gap-4 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <View className="flex-row items-center gap-3">
        <Text className="text-2xl">{product.emoji ?? '•'}</Text>
        <View className="flex-1">
          <Text numberOfLines={1} className="text-base font-semibold text-black dark:text-white">
            {product.name}
          </Text>
          <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
            {product.storeName}
          </Text>
        </View>
        <Pressable onPress={() => draft.remove(product.id)} hitSlop={8} accessibilityLabel={t('stock.remove')}>
          <X size={20} color={icons.muted} />
        </Pressable>
      </View>

      <View className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            {food ? t('stock.quantityAndExpiry') : t('stock.quantity')}
          </Text>
          {lots.length > 1 ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('stock.total', { n: total })}</Text>
          ) : null}
        </View>

        {lots.map((lot) => (
          <LotRow
            key={lot.key}
            lot={lot}
            food={food}
            removable={lots.length > 1}
            onQuantity={(q) => draft.setQuantity(product.id, lot.key, q)}
            onDate={(d) => draft.setDate(product.id, lot.key, d)}
            onRemove={() => draft.removeLot(product.id, lot.key)}
          />
        ))}

        {food ? (
          <Pressable onPress={() => draft.addLot(product.id)} hitSlop={6} className="flex-row items-center gap-1 self-start">
            <Plus size={14} color={icons.strong} />
            <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{t('stock.addDate')}</Text>
          </Pressable>
        ) : null}
      </View>

      <LocationPicker
        locations={locations}
        value={card.locationId}
        onChange={(id) => draft.setLocation(product.id, id)}
      />

      {food && product.openedShelfLifeDays ? (
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          {t('stock.openedInfo', { n: product.openedShelfLifeDays })}
        </Text>
      ) : null}
    </View>
  );
}
