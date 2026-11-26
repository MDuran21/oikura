import { BellRing, ListChecks, PackageCheck } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { Sheet } from '@/components/sheet';
import { notifyNow } from '@/lib/notifications';
import { useIconColors } from '@/lib/use-icon-colors';
import { useRouter } from '@/lib/router';

type ListStatus = 'writing' | 'shopping' | 'review';

type StoreList = { id: string; name: string; shopping: boolean; pending: number; inCart: number; drafts: number };

const STATUS_STYLES: Record<ListStatus, { box: string; text: string }> = {
  writing: { box: 'bg-neutral-200 dark:bg-neutral-700', text: 'text-neutral-700 dark:text-neutral-200' },
  shopping: { box: 'bg-green-100 dark:bg-green-950', text: 'text-green-700 dark:text-green-300' },
  review: { box: 'bg-blue-100 dark:bg-blue-950', text: 'text-blue-700 dark:text-blue-300' },
};

const STATUS_LABELS = {
  writing: 'statusWriting',
  shopping: 'statusShopping',
  review: 'statusReview',
} as const satisfies Record<ListStatus, string>;

// La lista puede estar comprando (si se pulsó "Empezar compra") o apuntándose, y a la vez tener una compra
// por ordenar: los dos estados se enseñan juntos. Sin lista apuntada y con compra por ordenar, solo el segundo.
function statusesOf(list: StoreList): ListStatus[] {
  const listStatus: ListStatus | null = list.shopping ? 'shopping' : list.pending > 0 || list.drafts === 0 ? 'writing' : null;
  return [...(listStatus ? [listStatus] : []), ...(list.drafts > 0 ? ['review' as const] : [])];
}

function StatusPill({ status }: { status: ListStatus }) {
  const { t } = useTranslation('shopping');
  const styles = STATUS_STYLES[status];

  return (
    <View className={`rounded-full px-2.5 py-1 ${styles.box}`}>
      <Text className={`text-xs font-medium ${styles.text}`}>{t(STATUS_LABELS[status])}</Text>
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text className="text-base text-neutral-600 dark:text-neutral-300">{label}</Text>
      {children}
    </View>
  );
}

function Count({ value }: { value: number }) {
  return <Text className="text-base font-medium text-black dark:text-white">{value}</Text>;
}

// Sección de una cesta en "Listas de la compra": su nombre y la tarjeta con el estado de su lista.
export function StoreListCard({ list }: { list: StoreList }) {
  const { t } = useTranslation('shopping');
  const router = useRouter();
  const icons = useIconColors();
  const statuses = statusesOf(list);

  // "Avisar al hogar": solo mientras se prepara la lista y ya hay algo apuntado.
  const [confirming, setConfirming] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [denied, setDenied] = useState(false);
  const canNotify = !list.shopping && list.pending > 0;

  const notify = async () => {
    setConfirming(false);
    const result = await notifyNow(
      t('notifyContentTitle', { store: list.name }),
      t('notifyContentBody'),
    );
    setDenied(result === 'denied');
  };

  return (
    <View className="gap-3">
      <Text className="text-xl font-semibold text-black dark:text-white" numberOfLines={1}>
        {list.name}
      </Text>
      <Pressable
        // La lista siempre se puede abrir. Si además hay compra sin ordenar, se pregunta a cuál ir.
        onPress={() =>
          list.drafts > 0
            ? setChoosing(true)
            : router.push({ pathname: '/list/[storeId]', params: { storeId: list.id } })
        }
        className="gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
          {t('listCardTitle')}
        </Text>
        <Row label={statuses.length > 1 ? t('listStatuses') : t('listStatus')}>
          <View className="flex-row items-center gap-2">
            {statuses.map((s) => (
              <StatusPill key={s} status={s} />
            ))}
          </View>
        </Row>
        <Row label={t('listProducts')}>
          <Count value={list.pending} />
        </Row>
        {list.shopping ? (
          <Row label={t('listInCart')}>
            <Count value={list.inCart} />
          </Row>
        ) : null}
        {list.drafts > 0 ? (
          <Row label={t('listToConfirm')}>
            <Count value={list.drafts} />
          </Row>
        ) : null}
      </Pressable>

      {canNotify ? (
        <Pressable
          onPress={() => setConfirming(true)}
          accessibilityRole="button"
          className="flex-row items-center justify-center gap-2 rounded-xl border border-neutral-200 py-2.5 dark:border-neutral-700">
          <BellRing size={16} color={icons.muted} />
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{t('notifyHousehold')}</Text>
        </Pressable>
      ) : null}
      {denied ? <Text className="text-sm text-red-600">{t('notifyDenied')}</Text> : null}

      <Sheet visible={choosing} title={list.name} onClose={() => setChoosing(false)}>
        <View className="gap-2">
          <Pressable
            onPress={() => {
              setChoosing(false);
              router.push({ pathname: '/list/[storeId]', params: { storeId: list.id } });
            }}
            accessibilityRole="button"
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
            <ListChecks size={20} color={icons.strong} />
            <Text className="text-base text-black dark:text-white">{t('goToList')}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setChoosing(false);
              router.push({ pathname: '/sort/[storeId]', params: { storeId: list.id } });
            }}
            accessibilityRole="button"
            className="flex-row items-center gap-3 rounded-xl bg-neutral-100 px-4 py-3.5 dark:bg-neutral-800">
            <PackageCheck size={20} color="#2563eb" />
            <Text className="flex-1 text-base text-black dark:text-white">{t('goToSort')}</Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('sortPending', { count: list.drafts })}</Text>
          </Pressable>
        </View>
      </Sheet>

      <ConfirmDialog
        visible={confirming}
        tone="default"
        title={t('notifyTitle')}
        message={t('notifyMessage', { store: list.name })}
        confirmLabel={t('notifyConfirm')}
        cancelLabel={t('cancel')}
        onCancel={() => setConfirming(false)}
        onConfirm={notify}
      />
    </View>
  );
}
