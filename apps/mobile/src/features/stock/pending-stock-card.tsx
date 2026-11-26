import { ChevronDown, ChevronUp, Circle, CircleCheck, Minus, Plus, Trash2, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { LocationPicker } from '@/features/products/location-picker';
import { dateInputProblem, formatDateInput, isDateInputInvalid, parseDateInput } from '@/lib/date-input';
import { daysUntil } from '@/lib/expiry';
import { useIconColors } from '@/lib/use-icon-colors';

import type { DraftCard, Lot, StockDraft } from './use-stock-draft';

type Props = {
  card: DraftCard;
  locations: { id: string; name: string }[] | undefined;
  draft: StockDraft;
  // Qué hace la X al confirmar. Por defecto, quitar la card del borrador.
  onRemove?: () => void;
  removing?: boolean;
  // Emoji más reciente, por si llega después de crear la card (la IA lo propone tras crear el producto).
  emoji?: string | null;
  // Luz verde para guardar. Si no se pasa onToggleAccepted, no se muestra el círculo.
  accepted?: boolean;
  onToggleAccepted?: () => void;
  // Plegada o no, llevado desde fuera (para recordarlo al salir y volver). Sin esto, lo lleva la card.
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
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
  const problem = dateInputProblem(lot.date);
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
          {invalid ? t(problem === 'past' ? 'stock.datePast' : problem === 'far' ? 'stock.dateFar' : 'stock.invalidDate') : hint}
        </Text>
      ) : null}
    </View>
  );
}

// Una card por producto elegido: se retoca antes de guardarlo como stock de verdad.
export function PendingStockCard({
  card,
  locations,
  draft,
  onRemove,
  removing,
  emoji,
  accepted,
  onToggleAccepted,
  collapsed: collapsedProp,
  onToggleCollapsed,
}: Props) {
  const { t } = useTranslation('inventory');
  const icons = useIconColors();
  const { product, lots } = card;
  const food = product.category === 'food';
  const total = lots.reduce((sum, l) => sum + l.quantity, 0);
  const [collapsedHere, setCollapsedHere] = useState(false);
  const collapsed = collapsedProp ?? collapsedHere;
  const toggleCollapsed = onToggleCollapsed ?? (() => setCollapsedHere((c) => !c));
  const [confirming, setConfirming] = useState(false);

  return (
    <View className="gap-4 rounded-2xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <View className="flex-row items-center gap-3">
        {onToggleAccepted ? (
          <Pressable
            onPress={onToggleAccepted}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
            accessibilityLabel={accepted ? t('stock.acceptedLabel') : t('stock.acceptLabel')}>
            {accepted ? <CircleCheck size={26} color="#16a34a" /> : <Circle size={26} color={icons.muted} />}
          </Pressable>
        ) : null}
        <Pressable
          onPress={toggleCollapsed}
          accessibilityRole="button"
          accessibilityLabel={collapsed ? t('stock.expand') : t('stock.collapse')}
          className="flex-1 flex-row items-center gap-3">
        {(emoji ?? product.emoji) ? <Text className="text-2xl">{emoji ?? product.emoji}</Text> : null}
        <View className="flex-1">
          <Text numberOfLines={1} className="text-base font-semibold text-black dark:text-white">
            {product.name}
          </Text>
          <Text numberOfLines={1} className="text-xs text-neutral-500 dark:text-neutral-400">
            {product.storeName}
          </Text>
        </View>
        {collapsed ? (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">×{total}</Text>
        ) : null}
        {collapsed ? <ChevronDown size={20} color={icons.muted} /> : <ChevronUp size={20} color={icons.muted} />}
        </Pressable>
        <Pressable onPress={() => setConfirming(true)} hitSlop={8} accessibilityLabel={t('stock.remove')}>
          <X size={20} color={icons.muted} />
        </Pressable>
      </View>

      <ConfirmDialog
        visible={confirming}
        tone="danger"
        title={t('stock.removeTitle', { name: product.name })}
        message={t('stock.removeMessage')}
        confirmLabel={t('stock.removeConfirm')}
        cancelLabel={t('stock.removeCancel')}
        loading={removing}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          (onRemove ?? (() => draft.remove(product.id)))();
        }}
      />

      {collapsed ? null : (
        <>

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
        </>
      )}
    </View>
  );
}
