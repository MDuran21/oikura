import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, Text, View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { PromptDialog } from '@/components/prompt-dialog';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { TabContentPadding } from '@/constants/theme';
import { useShowHelp } from '@/lib/help-preference';
import { trpc } from '@/lib/trpc';

export default function Stores() {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: stores } = useQuery(trpc.store.list.queryOptions());
  // Cesta sobre la que se pulsó de forma prolongada, y qué se está haciendo con ella.
  const [selected, setSelected] = useState<{ id: string; name: string; products: number } | null>(null);
  const [mode, setMode] = useState<'menu' | 'rename' | 'delete' | null>(null);

  const close = () => setMode(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() });

  const rename = useMutation(
    trpc.store.rename.mutationOptions({
      onSuccess: async () => {
        await refresh();
        close();
      },
    }),
  );
  const remove = useMutation(
    trpc.store.delete.mutationOptions({
      onSuccess: async () => {
        await refresh();
        close();
      },
      onError: close,
    }),
  );

  const renameError = rename.error
    ? rename.error.message === 'STORE_ALREADY_EXISTS'
      ? t('storeExists')
      : t('renameError')
    : null;
  const [helpOpen, setHelpOpen] = useState(false);
  const showHelp = useShowHelp();

  return (
    <Screen withBottomInset={false}>
      <FlatList
        data={stores ?? []}
        keyExtractor={(store) => store.id}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 24, paddingBottom: TabContentPadding }}
        ListHeaderComponent={
          <View className="gap-3 pb-4 pt-4">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center gap-3">
                <Text className="text-2xl font-bold text-black dark:text-white">{t('storesTitle')}</Text>
                <HelpButton label={t('howItWorks')} onPress={() => setHelpOpen((o) => !o)} />
              </View>
              {stores ? (
                <Pressable
                  onPress={() => router.push('/create-store')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('newStore')}
                  className="h-9 w-9 items-center justify-center rounded-full bg-neutral-900 dark:bg-white">
                  <Text className="text-xl leading-6 text-white dark:text-neutral-900">+</Text>
                </Pressable>
              ) : null}
            </View>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('storesSubtitle')}</Text>
            {showHelp && helpOpen ? (
              <View className="gap-1 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
                <Text className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">{t('howItWorks')}</Text>
                <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('howItWorksText')}</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          stores ? (
            <View className="gap-1 py-6">
              <Text className="text-base font-medium text-black dark:text-white">{t('emptyTitle')}</Text>
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('emptyText')}</Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/store/[id]', params: { id: item.id } })}
            onLongPress={() => {
              setSelected(item);
              setMode('menu');
            }}
            className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
            <Text className="text-base font-medium text-black dark:text-white">{item.name}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('productCount', { n: item.products })}</Text>
          </Pressable>
        )}
      />

      <Sheet visible={mode === 'menu'} title={selected?.name ?? ''} onClose={close}>
        <View className="gap-3">
          <Pressable
            onPress={() => {
              rename.reset();
              setMode('rename');
            }}
            className="rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Text className="text-base font-semibold text-black dark:text-white">{t('renameStore')}</Text>
          </Pressable>
          <Pressable onPress={() => setMode('delete')} className="rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Text className="text-base font-semibold text-red-600">{t('deleteStore')}</Text>
          </Pressable>
        </View>
      </Sheet>

      <PromptDialog
        visible={mode === 'rename'}
        title={t('renameTitle')}
        label={t('renameLabel')}
        initialValue={selected?.name ?? ''}
        confirmLabel={t('save')}
        cancelLabel={t('cancel')}
        maxLength={40}
        loading={rename.isPending}
        errorText={renameError}
        onConfirm={(name) => selected && rename.mutate({ id: selected.id, name })}
        onCancel={close}
      />

      <ConfirmDialog
        visible={mode === 'delete'}
        title={t('deleteTitle')}
        message={
          selected && selected.products > 0
            ? t('deleteMessageFull', { name: selected.name, n: selected.products })
            : t('deleteMessageEmpty', { name: selected?.name ?? '' })
        }
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        loading={remove.isPending}
        onConfirm={() => selected && remove.mutate({ id: selected.id })}
        onCancel={close}
      />
    </Screen>
  );
}
