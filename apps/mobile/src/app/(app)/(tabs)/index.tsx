import { useQuery } from '@tanstack/react-query';
import { ChevronRight, PackageCheck, ShoppingCart } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ExpiryHints } from '@/components/expiry-hints';
import { Screen } from '@/components/screen';
import { Skeleton } from '@/components/skeleton';
import { TabContentPadding } from '@/constants/theme';
import { Section } from '@/components/section';
import { StockCard } from '@/components/stock-card';
import { groupByExpiry } from '@/lib/expiry';
import { useIconColors } from '@/lib/use-icon-colors';
import { trpc } from '@/lib/trpc';
import { purchaseDate, purchaseState } from '@/features/shopping/purchase-label';
import { useShoppingStatus } from '@/features/shopping/use-shopping-status';
import { StoreRowsSkeleton } from '@/features/stores/store-row-skeleton';
import { StockActionsSheet } from '@/features/stock/stock-actions-sheet';
import { SuggestionDeck } from '@/features/suggestions/suggestion-deck';
import { useStockEntries, type StockEntry } from '@/features/inventory/use-stock-entries';
import { useCreateProductEntry } from '@/features/products/use-create-product-entry';
import { useRouter } from '@/lib/router';

const CAROUSEL_STYLE = { gap: 12, paddingHorizontal: 24 } as const;

function Carousel({ entries, onSelect }: { entries: { item: StockEntry }[]; onSelect: (item: StockEntry) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={CAROUSEL_STYLE}>
      {entries.map(({ item }) => (
        <StockCard
          key={item.id}
          name={item.name}
          emoji={item.emoji}
          quantity={item.quantity}
          onPress={() => onSelect(item)}
          locationName={item.locationName}
          opened={item.status === 'opened'}
          expiresAt={item.expiresAt}
          frozenAt={item.frozenAt}
        />
      ))}
    </ScrollView>
  );
}

function GuideCard({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <View className="mx-6 gap-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-700">
      <View className="gap-1">
        <Text className="text-lg font-semibold text-black dark:text-white">{title}</Text>
        <Text className="text-base text-neutral-600 dark:text-neutral-300">{text}</Text>
      </View>
      {children}
    </View>
  );
}

export default function Home() {
  const { t, i18n } = useTranslation('home');
  const { t: ts } = useTranslation('shopping');
  const router = useRouter();
  const icons = useIconColors();
  const { data: household } = useQuery(trpc.household.getCurrent.queryOptions());
  const { data: stores } = useQuery(trpc.store.list.queryOptions());

  const entries = useStockEntries();
  // También se recarga (esqueleto) cuando el inventario cambia por algo hecho fuera de esta pantalla.
  const { isFetching: refreshingStock } = useQuery(trpc.stock.list.queryOptions());
  const [selected, setSelected] = useState<StockEntry | null>(null);
  const { expired, upcoming } = useMemo(() => groupByExpiry(entries ?? []), [entries]);

  const hasStores = (stores?.length ?? 0) > 0;
  const loadingInventory = entries === undefined || refreshingStock;
  const hasInventory = (entries?.length ?? 0) > 0;
  const noStores = stores?.length === 0;
  // Ya hay cestas pero ningún producto: se invita a crear el primero.
  const noProducts = hasStores && (stores ?? []).every((s) => s.products === 0);
  const creator = useCreateProductEntry();
  const { shopping: shoppingNow } = useShoppingStatus();
  // Listas con algo apuntado por comprar. Las que ya se están comprando salen arriba, en "Comprando ahora".
  const toBuy = (stores ?? []).filter((s) => s.pending > 0 && !s.shopping);
  // Compras terminadas que siguen abiertas, cada una con lo que le falta.
  const { data: openPurchases = [] } = useQuery(trpc.purchase.list.queryOptions());

  return (
    <Screen withBottomInset={false}>
      <ScrollView contentContainerStyle={{ gap: 28, paddingBottom: TabContentPadding }}>
        <View className="flex-row items-center justify-between px-6 pt-4">
          {household === undefined ? (
            <Skeleton className="h-8 w-44 rounded-lg" />
          ) : (
            <Text className="flex-1 text-2xl font-bold text-black dark:text-white" numberOfLines={1}>
              {household?.name ?? t('title')}
            </Text>
          )}
        </View>

        {shoppingNow.length > 0 ? (
          <Section title={t('shoppingNow')}>
            <View className="gap-2 px-6">
              {shoppingNow.map((store) => (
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
        ) : null}

        {openPurchases.length > 0 ? (
          <Section title={t('toManage')}>
            <View className="gap-2 px-6">
              {openPurchases.map((p) => (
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
                      {purchaseDate(p.finishedAt, i18n.language)} · {ts(purchaseState(p).key, { count: purchaseState(p).count })}
                    </Text>
                  </View>
                  <ChevronRight size={18} color="#2563eb" />
                </Pressable>
              ))}
            </View>
          </Section>
        ) : null}

        {noStores ? (
          <GuideCard title={t('firstStoreTitle')} text={t('firstStoreText')}>
            <ActionButton label={t('firstStoreButton')} onPress={() => router.push('/create-store')} />
          </GuideCard>
        ) : null}

        {noProducts ? (
          <GuideCard title={t('firstProductTitle')} text={t('firstProductText')}>
            <ActionButton label={t('firstProductButton')} onPress={() => creator.start()} />
          </GuideCard>
        ) : null}

        {loadingInventory ? (
          <Section title={t('soon')}>
            <View className="gap-2 px-6">
              <Skeleton className="h-24 rounded-xl" />
            </View>
          </Section>
        ) : null}

        {!loadingInventory && !hasInventory ? (
          <Section title={t('soon')}>
            <ExpiryHints />
          </Section>
        ) : null}

        {!loadingInventory && hasInventory && expired.length > 0 ? (
          <Section title={t('expired')}>
            <Carousel entries={expired} onSelect={setSelected} />
          </Section>
        ) : null}

        {!loadingInventory && hasInventory ? (
          <Section
            title={t('soon')}
            actionLabel={t('seeAll')}
            onAction={() => router.push({ pathname: '/inventory', params: { expiry: 'soon' } })}>
            {upcoming.length > 0 ? (
              <Carousel entries={upcoming} onSelect={setSelected} />
            ) : (
              <Text className="px-6 text-base text-neutral-500 dark:text-neutral-400">{t('nothingSoon')}</Text>
            )}
          </Section>
        ) : null}

        <Section title={t('suggestions.title')}>
          <SuggestionDeck />
        </Section>

        {stores === undefined ? (
          <Section title={t('shopping')}>
            <View className="px-6">
              <StoreRowsSkeleton rows={2} />
            </View>
          </Section>
        ) : null}

        {hasStores ? (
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
        ) : null}
      </ScrollView>

      {creator.sheet}

      <StockActionsSheet
        entry={selected}
        onClose={() => setSelected(null)}
        onView={() => {
          const id = selected?.id;
          setSelected(null);
          if (id) router.push({ pathname: '/stock/[id]', params: { id } });
        }}
      />
    </Screen>
  );
}
