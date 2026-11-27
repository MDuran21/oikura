import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

import { purchaseDate } from './purchase-label';

type Props = {
  title: string;
  // La compra (tienda y fecha). Sin ella, mientras carga, un skeleton.
  info: { storeName: string; finishedAt: Date | string } | undefined;
  // La compra ya no existe: ni skeleton ni subtítulo.
  gone?: boolean;
  // Una línea más debajo (p. ej. cuántas quedan por ordenar).
  extra?: ReactNode;
  onBack: () => void;
  backDisabled?: boolean;
};

// Cabecera de las pantallas de una compra: título, "tienda · fecha" y "Volver".
export function PurchaseHeader({ title, info, gone = false, extra, onBack, backDisabled = false }: Props) {
  const { i18n } = useTranslation();
  const { t: tc } = useTranslation('common');

  return (
    <View className="gap-1 px-6 pb-3 pt-6">
      <View className="flex-row items-center justify-between gap-4">
        <View className="flex-1 gap-0.5">
          <Text className="text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
            {title}
          </Text>
          {info ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
              {info.storeName} · {purchaseDate(info.finishedAt, i18n.language)}
            </Text>
          ) : gone ? null : (
            <Skeleton className="h-4 w-40 rounded-md" />
          )}
          {extra}
        </View>
        <Pressable onPress={onBack} hitSlop={8} disabled={backDisabled}>
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
