import { useQuery } from '@tanstack/react-query';
import { ChevronRight, PackageCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Section } from '@/components/section';
import { purchaseDate, purchaseState } from '@/features/shopping/purchase-label';
import { trpc } from '@/lib/trpc';
import { useRouter } from '@/lib/router';

// "Productos por gestionar": compras terminadas que siguen abiertas, cada una con lo que le falta.
export function ToManageSection() {
  const { t, i18n } = useTranslation('home');
  const { t: ts } = useTranslation('shopping');
  const router = useRouter();
  const { data: open = [] } = useQuery(trpc.purchase.list.queryOptions());
  if (open.length === 0) return null;

  return (
    <Section title={t('toManage')}>
      <View className="gap-2 px-6">
        {open.map((p) => {
          const state = purchaseState(p);
          return (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/sort/[purchaseId]', params: { purchaseId: p.id } })}
              className="flex-row items-center gap-3 rounded-xl bg-blue-100 px-4 py-3.5 dark:bg-blue-950">
              <PackageCheck size={20} color="#2563eb" />
              <View className="flex-1 gap-0.5">
                <Text className="text-base font-semibold text-blue-800 dark:text-blue-200" numberOfLines={1}>
                  {p.storeName}
                </Text>
                <Text className="text-sm text-blue-700 dark:text-blue-300" numberOfLines={1}>
                  {purchaseDate(p.finishedAt, i18n.language)} · {ts(state.key, { count: state.count })}
                </Text>
              </View>
              <ChevronRight size={18} color="#2563eb" />
            </Pressable>
          );
        })}
      </View>
    </Section>
  );
}
