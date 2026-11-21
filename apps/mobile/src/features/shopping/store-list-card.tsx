import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

type ListStatus = 'writing' | 'shopping' | 'review';

type StoreList = { id: string; name: string; pending: number; inCart: number; drafts: number };

const STATUS_STYLES: Record<ListStatus, { box: string; text: string }> = {
  writing: { box: 'bg-neutral-200 dark:bg-neutral-700', text: 'text-neutral-700 dark:text-neutral-200' },
  shopping: { box: 'bg-green-100 dark:bg-green-950', text: 'text-green-700 dark:text-green-300' },
  review: { box: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
};

const STATUS_LABELS = {
  writing: 'statusWriting',
  shopping: 'statusShopping',
  review: 'statusReview',
} as const satisfies Record<ListStatus, string>;

// El estado se deduce de los datos: con productos en el carro se está comprando; con stock
// recién comprado sin confirmar toca ordenar; si no, solo se va apuntando.
function statusOf(list: StoreList): ListStatus {
  return list.inCart > 0 ? 'shopping' : list.drafts > 0 ? 'review' : 'writing';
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
  const status = statusOf(list);

  return (
    <View className="gap-3">
      <Text className="text-xl font-semibold text-black dark:text-white" numberOfLines={1}>
        {list.name}
      </Text>
      <Pressable
        onPress={() => router.push({ pathname: '/list/[storeId]', params: { storeId: list.id } })}
        className="gap-3 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
        <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
          {t('listCardTitle')}
        </Text>
        <Row label={t('listStatus')}>
          <StatusPill status={status} />
        </Row>
        <Row label={t('listProducts')}>
          <Count value={list.pending} />
        </Row>
        {status === 'shopping' ? (
          <Row label={t('listInCart')}>
            <Count value={list.inCart} />
          </Row>
        ) : null}
        {status === 'review' ? (
          <Row label={t('listToConfirm')}>
            <Count value={list.drafts} />
          </Row>
        ) : null}
      </Pressable>
    </View>
  );
}
