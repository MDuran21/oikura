import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
};

// Cantidad con − y +, y el número también se puede escribir. Cada cambio válido se
// notifica al momento (sin esperar a perder el foco), para que pulsar un botón de al lado
// nunca se quede con un valor viejo.
export function QuantityStepper({ value, onChange, min = 1, max = 100 }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    setText(String(clamped));
    if (clamped !== value) onChange(clamped);
  };

  const onType = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 3);
    if (digits === '') {
      setText('');
      return;
    }
    const n = parseInt(digits, 10);
    if (n < min) {
      setText(digits);
      return;
    }
    set(n);
  };

  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <View className="flex-row items-center gap-1.5">
      <Pressable
        onPress={() => set(value - 1)}
        disabled={atMin}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('decrease')}
        className={`h-8 w-8 items-center justify-center rounded-lg bg-white dark:bg-neutral-700 ${
          atMin ? 'opacity-40' : ''
        }`}>
        <Minus size={16} color={icons.strong} />
      </Pressable>

      <TextInput
        value={text}
        onChangeText={onType}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setText(String(value));
        }}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={3}
        accessibilityLabel={t('quantity')}
        className="h-8 w-11 rounded-lg bg-white p-0 text-center text-base font-semibold text-black dark:bg-neutral-700 dark:text-white"
      />

      <Pressable
        onPress={() => set(value + 1)}
        disabled={atMax}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('increase')}
        className={`h-8 w-8 items-center justify-center rounded-lg bg-white dark:bg-neutral-700 ${
          atMax ? 'opacity-40' : ''
        }`}>
        <Plus size={16} color={icons.strong} />
      </Pressable>
    </View>
  );
}
