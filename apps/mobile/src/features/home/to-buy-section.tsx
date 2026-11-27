import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { StoreRowsSkeleton } from '@/features/stores/store-row-skeleton';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

type Store = { id: string; name: string; pending: number; shopping: boolean };

// "Para comprar": las listas con algo apuntado. Las que ya se están comprando salen arriba, en
// "Comprando ahora". `stores` undefined: aún cargando.
export function ToBuySection({ stores }: { stores: Store[] | undefined }) {
  const { t } = useTranslation('home');
  const router = useRouter();
  const icons = useIconColors();

  if (stores === undefined) {
    return (
      <Section title={t('shopping')}>
        <View className="px-6">
          <StoreRowsSkeleton rows={2} />
        </View>
      </Section>
    );
  }
  if (stores.length === 0) return null;

  const toBuy = stores.filter((s) => s.pending > 0 && !s.shopping);
  return (
    <Section title={t('shopping')} actionLabel={t('seeAll')} onAction={() => router.push('/shopping')}>
      {toBuy.length > 0 ? (
        <View className="gap-2 px-6">
          {toBuy.map((store) => (
            <Pressable
              key={store.id}
              onPress={() => router.push({ pathname: '/list/[storeId]', params: { storeId: store.id } })}
              className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
              <Text numberOfLines={1} className="flex-1 text-base font-medium text-black dark:text-white">
                {store.name}
              </Text>
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                {t('toBuyCount', { count: store.pending })}
              </Text>
              <ChevronRight size={18} color={icons.muted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text className="px-6 text-base text-neutral-500 dark:text-neutral-400">{t('nothingToBuy')}</Text>
      )}
    </Section>
  );
}
