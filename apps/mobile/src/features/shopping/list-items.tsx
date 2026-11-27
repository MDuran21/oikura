import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Skeleton } from '@/components/skeleton';

import { ListRow } from './list-row';
import { SectionTitle } from './section-title';
import { ShopRow } from './shop-row';
import type { useShoppingList } from './use-shopping-list';

type List = ReturnType<typeof useShoppingList>;
type Item = NonNullable<List['items']>[number];
type Target = { id: string; name: string };

type Props = {
  list: List;
  shopping: boolean;
  onRemove: (line: Target) => void;
  onMenu: (line: Target) => void;
  onBadDate: (id: string, bad: boolean) => void;
};

// Lo apuntado en la lista. Preparando: tus productos y "otros" (texto suelto). Comprando: lo que falta
// por coger y lo que ya va en el carro. Lo que se está apuntando sale como esqueleto en su sitio.
export function ListItems({ list, shopping, onRemove, onMenu, onBadDate }: Props) {
  const { t } = useTranslation('shopping');
  const total = list.items?.length ?? 0;
  const lineSkeletons = Array.from({ length: list.addingText }, (_, i) => (
    <Skeleton key={`adding-${i}`} className="h-14 rounded-xl" />
  ));
  const productSkeletons = Array.from({ length: list.addingProduct }, (_, i) => (
    <Skeleton key={`adding-product-${i}`} className="h-14 rounded-xl" />
  ));

  const prepare = (lines: Item[]) =>
    lines.map((item) => (
      <ListRow
        key={item.id}
        item={item}
        onQuantityChange={(quantity) => list.setQuantity(item.id, quantity)}
        onRemove={() => onRemove({ id: item.id, name: item.name })}
        removing={list.removing.includes(item.id)}
      />
    ));

  const shop = (lines: Item[]) =>
    lines.map((item) => (
      <ShopRow
        key={item.id}
        item={item}
        onToggle={() => list.toggleInCart(item.id, !item.inCart)}
        onMenu={() => onMenu({ id: item.id, name: item.name })}
        onExpiry={(expiresOn) => list.setExpiry(item.id, expiresOn)}
        removing={list.removing.includes(item.id)}
        onInvalidChange={(bad) => onBadDate(item.id, bad)}
      />
    ));

  if (total === 0 && list.addingText === 0 && list.addingProduct === 0) {
    return (
      <View className="gap-1 py-2">
        <Text className="text-base font-medium text-black dark:text-white">{t('listEmptyTitle')}</Text>
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('listEmptyText')}</Text>
      </View>
    );
  }

  if (shopping) {
    return (
      <>
        {list.pending.length > 0 || list.addingText > 0 || list.addingProduct > 0 ? (
          <View className="gap-3">
            <SectionTitle label={t('toGrab')} count={list.pending.length} />
            <View className="gap-2">
              {shop(list.pending)}
              {productSkeletons}
              {lineSkeletons}
            </View>
          </View>
        ) : null}

        {list.inCart.length > 0 ? (
          <View className="gap-3">
            <SectionTitle label={t('inCartTitle')} count={list.inCart.length} />
            <View className="gap-2">{shop(list.inCart)}</View>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <>
      {list.associated.length > 0 || list.addingProduct > 0 ? (
        <View className="gap-3">
          <SectionTitle label={t('yourProducts')} count={list.associated.length} />
          <View className="gap-2">
            {prepare(list.associated)}
            {productSkeletons}
          </View>
        </View>
      ) : null}

      {list.loose.length > 0 || list.addingText > 0 ? (
        <View className="gap-3">
          <SectionTitle label={t('others')} count={list.loose.length} hint={t('othersHint')} />
          <View className="gap-2">
            {prepare(list.loose)}
            {lineSkeletons}
          </View>
        </View>
      ) : null}
    </>
  );
}
