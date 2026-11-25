import { EllipsisVertical, Search } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { PlusButton } from '@/components/plus-button';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { TabContentPadding } from '@/constants/theme';
import { StoreActions } from '@/features/stores/store-actions';
import { StoreRowsSkeleton } from '@/features/stores/store-row-skeleton';
import { useStoreActions } from '@/features/stores/use-store-actions';
import { useStoreSearch } from '@/features/stores/use-store-search';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

export default function Stores() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const [text, setText] = useState('');
  const search = useStoreSearch(text);
  const actions = useStoreActions();
  const icons = useIconColors();

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={search.loading ? [] : search.items}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        keyboardShouldPersistTaps="handled"
        onEndReached={search.loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={search.loadingMore ? <ActivityIndicator className="py-3" /> : undefined}
        ListHeaderComponent={
          <View className="gap-2 pb-4">
          <TabHeader
            title={t('storesTitle')}
            subtitle={t('storesSubtitle')}
            helpTitle={t('howItWorks')}
            helpText={t('howItWorksText')}
            action={<PlusButton label={t('newStore')} onPress={() => router.push('/create-store')} />}
          />
          <View className="justify-center">
            <View className="absolute left-3 z-10">
              <Search size={18} color={icons.muted} />
            </View>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('storesSearch')}
              placeholderTextColor="#9ca3af"
              autoCorrect={false}
              className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-10 pr-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </View>
          </View>
        }
        ListEmptyComponent={
          search.loading ? (
            <StoreRowsSkeleton rows={6} />
          ) : search.failed ? (
            <Pressable onPress={search.retry} className="py-6">
              <Text className="text-base text-red-600">{t('searchError')}</Text>
            </Pressable>
          ) : search.noStores ? (
            <View className="gap-1 py-6">
              <Text className="text-base font-medium text-black dark:text-white">{t('emptyTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('emptyText')}</Text>
            </View>
          ) : (
            <Text className="py-6 text-base text-neutral-500 dark:text-neutral-400">{t('noStoreMatches')}</Text>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/store/[id]', params: { id: item.id } })}
            className="flex-row items-center gap-2 rounded-xl bg-neutral-100 py-3 pl-4 pr-2 dark:bg-neutral-800">
            <View className="flex-1 gap-0.5">
              <Text numberOfLines={1} className="text-base font-medium text-black dark:text-white">
                {item.name}
              </Text>
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">
                {t('productCount', { count: item.products })}
              </Text>
            </View>
            <Pressable
              onPress={() => actions.openMenu(item)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('storeOptions')}
              className="h-10 w-10 items-center justify-center rounded-full">
              <EllipsisVertical size={20} color={icons.muted} />
            </Pressable>
          </Pressable>
        )}
      />

      <StoreActions actions={actions} />
    </Screen>
  );
}
