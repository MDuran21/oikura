import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

type Props = {
  // Nombre de la cesta (sin él, mientras carga, un skeleton).
  name: string | undefined;
  shopping: boolean;
  // Cuántas lleva o cuántas hay apuntadas (null mientras carga).
  count: string | null;
  onBack: () => void;
  // El campo para apuntar, fijo arriba con la cabecera.
  children: ReactNode;
};

// Cabecera fija de la lista de una cesta: nombre, si se está comprando, el recuento y el campo de apuntar.
export function ListHeader({ name, shopping, count, onBack, children }: Props) {
  const { t } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');

  return (
    <View className="gap-4 px-6 pb-3 pt-6" style={{ zIndex: 20 }}>
      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            {name !== undefined ? (
              <Text className="shrink text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
                {name}
              </Text>
            ) : (
              <Skeleton className="h-8 w-44 rounded-lg" />
            )}
            {shopping ? (
              <View className="rounded-full bg-green-100 px-2.5 py-1 dark:bg-green-950">
                <Text className="text-xs font-medium text-green-700 dark:text-green-300">{t('statusPill')}</Text>
              </View>
            ) : null}
          </View>
          {count !== null ? <Text className="text-sm text-neutral-500 dark:text-neutral-400">{count}</Text> : null}
        </View>
        <Pressable onPress={onBack} hitSlop={8}>
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}
