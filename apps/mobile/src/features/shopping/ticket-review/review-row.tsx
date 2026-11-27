import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { QuantityStepper } from '@/components/quantity-stepper';

import { OUTCOME, OutcomeIcon, type OutcomeKind } from './outcome';

type RowProps = {
  index: number;
  rawName: string;
  kind: OutcomeKind;
  name: string;
  staleHint: boolean;
  showQuantity: boolean;
  quantity: number;
  fromList: number | null;
  needsConfirm: boolean;
  onConfirm: (index: number) => void;
  onChange: (index: number) => void;
  onQuantity: (index: number, quantity: number) => void;
};

// Una línea por revisar. Solo con valores sueltos para que no se vuelva a pintar si no cambia lo suyo.
export function ReviewRow({
  index,
  rawName,
  kind,
  name,
  staleHint,
  showQuantity,
  quantity,
  fromList,
  needsConfirm,
  onConfirm,
  onChange,
  onQuantity,
}: RowProps) {
  const { t } = useTranslation('shopping');
  return (
    <View className="gap-2 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <Text numberOfLines={2} className="text-base font-medium text-black dark:text-white">
        {rawName}
      </Text>
      <View className="flex-row items-center gap-2">
        <OutcomeIcon kind={kind} />
        <Text numberOfLines={1} className={`flex-1 text-sm font-medium ${OUTCOME[kind].text}`}>
          {kind === 'new'
            ? t('ticketOutNew')
            : kind === 'ignore'
              ? t('ticketOutIgnore')
              : kind === 'maybe'
                ? t('ticketOutMaybe', { name })
                : t('ticketOutLinked', { name })}
        </Text>
      </View>
      {staleHint ? <Text className="text-sm text-amber-600 dark:text-amber-400">{t('ticketStaleHint')}</Text> : null}
      {showQuantity ? (
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            {fromList !== null ? t('ticketListQty', { count: fromList }) : t('ticketQuantity')}
          </Text>
          <QuantityStepper value={quantity} onChange={(q) => onQuantity(index, q)} />
        </View>
      ) : null}
      <View className="flex-row gap-3 pt-1">
        {needsConfirm ? (
          <Pressable
            onPress={() => onConfirm(index)}
            accessibilityRole="button"
            className="flex-1 items-center rounded-xl border border-green-600 py-2.5 dark:border-green-500">
            <Text className="text-base font-semibold text-green-700 dark:text-green-400">{t('ticketConfirm')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => onChange(index)}
          accessibilityRole="button"
          className="flex-1 items-center rounded-xl border border-neutral-400 py-2.5 dark:border-neutral-500">
          <Text className="text-base font-semibold text-black dark:text-white">{t('ticketChange')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
