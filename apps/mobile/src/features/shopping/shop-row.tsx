import { CalendarDays, Circle, CircleCheck, EllipsisVertical } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { dateInputProblem, dateToInput, formatDateInput, isDateInputInvalid, parseDateInput } from '@/lib/date-input';
import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  item: {
    id: string;
    name: string;
    emoji: string | null;
    quantity: number;
    inCart: boolean;
    productId: string | null;
    category: 'food' | 'non_food' | null;
    expiresOn: string | null;
  };
  onToggle: () => void;
  onMenu: () => void;
  onExpiry: (expiresOn: string | null) => void;
  // Se está quitando de la lista ahora mismo.
  removing?: boolean;
  // Avisa a la pantalla de si la fecha de esta línea está mal (para no dejar terminar la compra).
  onInvalidChange?: (invalid: boolean) => void;
};

// 'AAAA-MM-DD' a texto dd/mm/aa.
const isoToInput = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return dateToInput(new Date(y, m - 1, d));
};

// Una línea de la lista mientras compras. Tocarla la mete en el carro (o la saca). Ya en el
// carro, la comida y lo que aún no tiene producto dejan apuntar su caducidad si quieres.
export function ShopRow({ item, onToggle, onMenu, onExpiry, removing = false, onInvalidChange }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [text, setText] = useState(item.expiresOn ? isoToInput(item.expiresOn) : '');

  const takesDate = item.category === 'food' || item.productId === null;
  const wrong = text.length === 8 && isDateInputInvalid(text);

  // Al sacarla del carro el servidor borra su caducidad: el campo se vacía también aquí.
  useEffect(() => {
    if (!item.inCart) setText('');
  }, [item.inCart]);

  // Mala = escrita pero incompleta, que no existe, anterior a hoy o a más de 10 años (solo si se está pidiendo).
  const invalid = item.inCart && takesDate && isDateInputInvalid(text);
  const report = useRef(onInvalidChange);
  report.current = onInvalidChange;
  useEffect(() => {
    report.current?.(invalid);
    return () => report.current?.(false);
  }, [invalid]);

  const onType = (raw: string) => {
    const next = formatDateInput(raw);
    const had = text !== '';
    setText(next);
    if (next === '') {
      if (had) onExpiry(null);
      return;
    }
    const parsed = parseDateInput(next);
    if (parsed) onExpiry(parsed.iso);
  };

  return (
    <View
      pointerEvents={removing ? 'none' : 'auto'}
      className={`rounded-xl bg-neutral-100 dark:bg-neutral-800 ${removing ? 'opacity-50' : ''}`}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.inCart }}
        className="flex-row items-center gap-3 py-3 pl-4 pr-2">
        {item.inCart ? (
          <CircleCheck size={22} color="#16a34a" />
        ) : (
          <Circle size={22} color={icons.muted} />
        )}
        {item.emoji ? <Text className="text-xl">{item.emoji}</Text> : null}
        <Text
          numberOfLines={2}
          className={`flex-1 text-base ${
            item.inCart ? 'text-neutral-500 dark:text-neutral-400' : 'text-black dark:text-white'
          }`}>
          {item.name}
        </Text>
        {item.quantity > 1 ? (
          <Text className="text-base font-semibold text-neutral-600 dark:text-neutral-300">×{item.quantity}</Text>
        ) : null}
        <Pressable
          onPress={onMenu}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('lineOptions')}
          className="h-9 w-9 items-center justify-center">
          {removing ? <ActivityIndicator size="small" /> : <EllipsisVertical size={20} color={icons.muted} />}
        </Pressable>
      </Pressable>

      {item.inCart && takesDate ? (
        <View className="flex-row items-center gap-2 px-4 pb-3">
          <CalendarDays size={16} color={icons.muted} />
          <TextInput
            value={text}
            onChangeText={onType}
            keyboardType="number-pad"
            maxLength={8}
            placeholder={t('expiryPlaceholder')}
            placeholderTextColor="#9ca3af"
            className={`flex-1 rounded-lg border bg-white px-3 py-2 text-sm text-black dark:bg-neutral-700 dark:text-white ${
              wrong ? 'border-red-500' : 'border-transparent'
            }`}
          />
        </View>
      ) : null}
      {item.inCart && takesDate && wrong ? (
        <Text className="px-4 pb-3 text-xs text-red-600">
          {dateInputProblem(text) === 'past'
            ? t('datePast')
            : dateInputProblem(text) === 'far'
              ? t('dateFar')
              : t('dateInvalid')}
        </Text>
      ) : null}
    </View>
  );
}
