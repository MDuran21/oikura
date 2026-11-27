import { ChevronRight, ShoppingCart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { useShoppingStatus } from '@/features/shopping/use-shopping-status';
import { useRouter } from '@/lib/router';

// "Comprando ahora": las cestas con la compra empezada, con cuánto va ya en el carro.
export function ShoppingNowSection() {
  const { t } = useTranslation('home');
  const router = useRouter();
  const { shopping } = useShoppingStatus();
  if (shopping.length === 0) return null;

  return (
    <Section title={t('shoppingNow')}>
      <View className="gap-2 px-6">
        {shopping.map((store) => (
          <Pressable
            key={store.id}
            onPress={() => router.push({ pathname: '/list/[storeId]', params: { storeId: store.id } })}
            className="flex-row items-center gap-3 rounded-xl bg-green-100 px-4 py-3.5 dark:bg-green-950">
            <ShoppingCart size={20} color="#16a34a" />
            <View className="flex-1 gap-0.5">
              <Text className="text-base font-semibold text-green-800 dark:text-green-200" numberOfLines={1}>
                {t('shoppingAt', { name: store.name })}
              </Text>
              <Text className="text-sm text-green-700 dark:text-green-300">
                {t('shoppingProgress', { done: store.inCart, total: store.pending })}
              </Text>
            </View>
            <ChevronRight size={18} color="#16a34a" />
          </Pressable>
        ))}
      </View>
    </Section>
  );
}
