import { CircleHelp, CircleX, Link, PackagePlus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View, useColorScheme } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { QuantityStepper } from '@/components/quantity-stepper';
import { Sheet } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { useProductSearch } from '@/features/products/use-product-search';
import { normalizeText } from '@/lib/text';

export type TicketTarget = { kind: 'line' | 'product'; id: string; name: string } | null;
export type TicketItem = {
  index: number;
  rawName: string;
  quantity: number;
  confidence: 'certain' | 'high' | 'low' | 'none';
  target: TicketTarget;
  // Su propuesta ya no vale (lo que señalaba se ordenó o se borró mientras tanto).
  stale: boolean;
};
export type Choice = { kind: 'line' | 'product'; id: string; name: string } | { kind: 'new' } | { kind: 'ignore' };
export type ReviewState = {
  choices: Record<string, Choice>;
  confirmed: number[];
  quantities: Record<string, number>;
};
export type Resolution = { rawName: string; quantity: number; choice: Choice };

type Option = { kind: 'line' | 'product'; id: string; name: string };

// Cómo va a acabar cada línea del ticket: con su icono y su color.
// linked: asociada a algo · maybe: propuesta dudosa sin confirmar · new: producto nuevo · ignore: se descarta.
const OUTCOME = {
  linked: { Icon: Link, light: '#16a34a', dark: '#4ade80', text: 'text-green-700 dark:text-green-400' },
  maybe: { Icon: CircleHelp, light: '#d97706', dark: '#fbbf24', text: 'text-amber-600 dark:text-amber-400' },
  new: { Icon: PackagePlus, light: '#0284c7', dark: '#38bdf8', text: 'text-sky-700 dark:text-sky-400' },
  ignore: { Icon: CircleX, light: '#dc2626', dark: '#f87171', text: 'text-red-600 dark:text-red-400' },
} as const;
type OutcomeKind = keyof typeof OUTCOME;

function OutcomeIcon({ kind, size = 16 }: { kind: OutcomeKind; size?: number }) {
  const dark = useColorScheme() === 'dark';
  const { Icon, light, dark: darkColor } = OUTCOME[kind];
  return <Icon size={size} color={dark ? darkColor : light} />;
}
type Line = { id: string; productId: string | null; name: string; quantity: number };

const labelOf = (choice: Choice, t: (k: string) => string) =>
  choice.kind === 'new' ? t('ticketNew') : choice.kind === 'ignore' ? t('ticketIgnore') : choice.name;

type Props = {
  items: TicketItem[];
  review: ReviewState;
  onReviewChange: (review: ReviewState) => void;
  storeId: string;
  // Lo de la compra que sigue por ordenar: son pocas líneas y se filtran aquí mismo.
  lines: Line[];
  applying: boolean;
  errorText: string | null;
  onApply: (resolutions: Resolution[]) => void;
  onDiscard: () => void;
};

// Revisión del ticket: lo seguro va plegado y solo hay que mirar lo dudoso. Todo lo que decides
// (asociaciones, confirmaciones y cantidades) lo guarda la pantalla sobre la marcha.
export function TicketReview({
  items,
  review,
  onReviewChange,
  storeId,
  lines,
  applying,
  errorText,
  onApply,
  onDiscard,
}: Props) {
  const { t } = useTranslation('shopping');
  const [changing, setChanging] = useState<TicketItem | null>(null);
  const [text, setText] = useState('');

  useEffect(() => setText(''), [changing?.index]);

  const lineById = new Map(lines.map((l) => [l.id, l]));
  // Una elección hecha sobre una línea que ya no está por ordenar deja de valer.
  const chosen = (item: TicketItem): Choice | undefined => {
    const choice = review.choices[item.index];
    if (choice?.kind === 'line' && !lineById.has(choice.id)) return undefined;
    return choice;
  };
  const choiceOf = (item: TicketItem): Choice => chosen(item) ?? item.target ?? { kind: 'new' as const };
  const quantityOf = (item: TicketItem) => review.quantities[item.index] ?? item.quantity;
  // Lo que tenías apuntado de esa línea, si es distinto de lo que dice el ticket.
  const listQuantity = (item: TicketItem) => {
    const choice = choiceOf(item);
    const line = choice.kind === 'line' ? lineById.get(choice.id) : undefined;
    return line && line.quantity !== quantityOf(item) ? line.quantity : null;
  };

  const touched = (item: TicketItem) => chosen(item) !== undefined || review.confirmed.includes(item.index);
  const kindOf = (item: TicketItem): OutcomeKind => {
    const choice = choiceOf(item);
    if (choice.kind === 'new') return 'new';
    if (choice.kind === 'ignore') return 'ignore';
    return item.confidence === 'low' && !touched(item) ? 'maybe' : 'linked';
  };
  // Lo que va a cada grupo se decide con lo que propuso el ticket, no con lo que vas tocando: así una
  // línea no salta de sitio mientras la ajustas. Lo seguro con una cantidad distinta a la apuntada
  // también se enseña, para que lo veas.
  const isSure = (item: TicketItem) => {
    if (item.confidence !== 'certain' && item.confidence !== 'high') return false;
    const line = item.target?.kind === 'line' ? lineById.get(item.target.id) : undefined;
    return !line || line.quantity === item.quantity;
  };

  const sure = items.filter(isSure);
  const attention = items.filter((i) => !isSure(i));
  // Hasta que no se confirma (o se cambia) una propuesta dudosa, no se puede aplicar.
  const pending = items.some((i) => i.confidence === 'low' && !touched(i));

  // Lo comprado que ninguna línea del ticket señala: se avisa, pero no se toca.
  const targeted = new Set(items.flatMap((i) => {
    const choice = choiceOf(i);
    return choice.kind === 'line' ? [choice.id] : [];
  }));
  const notOnTicket = lines.filter((l) => !targeted.has(l.id));

  const setChoice = (item: TicketItem, choice: Choice) =>
    onReviewChange({ ...review, choices: { ...review.choices, [item.index]: choice } });
  const setQuantity = (item: TicketItem, quantity: number) =>
    onReviewChange({ ...review, quantities: { ...review.quantities, [item.index]: quantity } });

  const apply = () =>
    onApply(items.map((i) => ({ rawName: i.rawName, quantity: quantityOf(i), choice: choiceOf(i) })));

  const query = normalizeText(text);
  // Lo que ya está en la compra con producto sale solo como línea: si saliera también como producto
  // del catálogo aparecería dos veces.
  const onPurchase = lines.flatMap((l) => (l.productId ? [l.productId] : []));
  const products = useProductSearch(text, { storeId, enabled: changing !== null, excludeIds: onPurchase });
  const shown: Option[] = [
    ...lines
      .filter((l) => query.length === 0 || normalizeText(l.name).includes(query))
      .map((l) => ({ kind: 'line' as const, id: l.id, name: l.name })),
    ...products.items.map((p) => ({ kind: 'product' as const, id: p.id, name: p.name })),
  ];

  const pick = (choice: Choice) => {
    if (changing) setChoice(changing, choice);
    setChanging(null);
  };

  const openChange = (index: number) => setChanging(items.find((i) => i.index === index) ?? null);
  const confirmIndex = (index: number) =>
    onReviewChange({ ...review, confirmed: [...new Set([...review.confirmed, index])] });
  const quantityAt = (index: number, quantity: number) =>
    onReviewChange({ ...review, quantities: { ...review.quantities, [index]: quantity } });

  return (
    <View className="gap-5">
      {sure.length > 0 ? (
        <SureGroup
          rows={sure.map((i) => ({
            index: i.index,
            kind: kindOf(i),
            text: `${quantityOf(i) > 1 ? `${quantityOf(i)} × ` : ''}${i.rawName} → ${labelOf(choiceOf(i), t)}`,
          }))}
          onPress={openChange}
        />
      ) : null}

      {attention.length > 0 ? (
        <View className="gap-3">
          <Text className="text-sm font-semibold uppercase text-neutral-500 dark:text-neutral-400">
            {t('ticketNeedsReview', { count: attention.length })}
          </Text>
          {attention.map((item) => {
            const choice = choiceOf(item);
            return (
              <ReviewRow
                key={item.index}
                index={item.index}
                rawName={item.rawName}
                kind={kindOf(item)}
                name={choice.kind === 'line' || choice.kind === 'product' ? choice.name : ''}
                staleHint={item.stale && chosen(item) === undefined}
                showQuantity={choice.kind !== 'ignore'}
                quantity={quantityOf(item)}
                fromList={listQuantity(item)}
                needsConfirm={item.confidence === 'low' && !touched(item)}
                onConfirm={confirmIndex}
                onChange={openChange}
                onQuantity={quantityAt}
              />
            );
          })}
        </View>
      ) : null}

      {notOnTicket.length > 0 ? (
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {t('ticketNotOnTicket', { names: notOnTicket.map((l) => l.name).join(', ') })}
        </Text>
      ) : null}

      {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}
      <ActionButton label={t('ticketApply')} onPress={apply} disabled={pending} loading={applying} />
      <Pressable onPress={onDiscard} disabled={applying} hitSlop={8} className="items-center">
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('ticketDiscard')}</Text>
      </Pressable>

      <Sheet visible={changing !== null} title={changing?.rawName ?? ''} onClose={() => setChanging(null)}>
        <View className="gap-3">
          {changing && choiceOf(changing).kind !== 'ignore' ? (
            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('ticketQuantity')}</Text>
              <QuantityStepper value={quantityOf(changing)} onChange={(q) => setQuantity(changing, q)} />
            </View>
          ) : null}
          <View className="justify-center">
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t('associateSearch')}
              placeholderTextColor="#9ca3af"
              autoCorrect={false}
              className="rounded-lg border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
            {products.refreshing && !products.loading ? (
              <ActivityIndicator size="small" style={{ position: 'absolute', right: 12 }} />
            ) : null}
          </View>
          <FlatList
            data={shown}
            keyExtractor={(o) => `${o.kind}-${o.id}`}
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 280 }}
            contentContainerStyle={{ gap: 8 }}
            onEndReached={products.loadMore}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
              products.empty && shown.length === 0 ? (
                <Text className="py-2 text-base text-neutral-500 dark:text-neutral-400">{t('associateNone')}</Text>
              ) : undefined
            }
            ListFooterComponent={
              products.loading ? (
                <View className="gap-2">
                  <Skeleton className="h-12 rounded-xl" />
                  <Skeleton className="h-12 rounded-xl" />
                  <Skeleton className="h-12 rounded-xl" />
                </View>
              ) : products.loadingMore ? (
                <ActivityIndicator className="py-2" />
              ) : products.failed ? (
                <Pressable onPress={products.retry} className="py-2">
                  <Text className="text-sm text-red-600">{t('searchError')}</Text>
                </Pressable>
              ) : undefined
            }
            renderItem={({ item: o }) => (
              <Pressable
                onPress={() => pick(o)}
                className="flex-row items-center gap-2 rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                <Text numberOfLines={1} className="flex-1 text-base text-black dark:text-white">
                  {o.name}
                </Text>
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                  {o.kind === 'line' ? t('ticketLineTag') : t('ticketProductTag')}
                </Text>
              </Pressable>
            )}
          />
          <View className="flex-row gap-3">
            <Pressable
              onPress={() => pick({ kind: 'new' })}
              className="flex-1 items-center rounded-xl bg-sky-100 py-3 dark:bg-sky-950">
              <Text className="text-base font-medium text-sky-700 dark:text-sky-300">{t('ticketNew')}</Text>
            </Pressable>
            <Pressable
              onPress={() => pick({ kind: 'ignore' })}
              accessibilityRole="button"
              className="flex-1 items-center rounded-xl border border-red-500 py-3 dark:border-red-400">
              <Text className="text-base font-medium text-red-600 dark:text-red-400">{t('ticketIgnore')}</Text>
            </Pressable>
          </View>
        </View>
      </Sheet>
    </View>
  );
}

// Lo reconocido, plegado. Desplegarlo solo vuelve a pintar este bloque, no toda la revisión.
function SureGroup({
  rows,
  onPress,
}: {
  rows: { index: number; text: string; kind: OutcomeKind }[];
  onPress: (index: number) => void;
}) {
  const { t } = useTranslation('shopping');
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-2">
      <Pressable onPress={() => setOpen((v) => !v)} className="rounded-xl bg-green-100 px-4 py-3 dark:bg-green-950">
        <Text className="text-base font-medium text-green-700 dark:text-green-300">
          {t('ticketRecognized', { count: rows.length })}
        </Text>
      </Pressable>
      {open
        ? rows.map((r) => (
            <Pressable
              key={r.index}
              onPress={() => onPress(r.index)}
              className="flex-row items-center gap-2 rounded-lg px-2 py-1.5">
              <OutcomeIcon kind={r.kind} size={14} />
              <Text numberOfLines={1} className="flex-1 text-sm text-neutral-600 dark:text-neutral-300">
                {r.text}
              </Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}

type RowProps = {
  index: number;
  rawName: string;
  kind: OutcomeKind;
  name: string;
  staleHint: boolean;
  showQuantity: boolean;
  quantity: number;
  fromList: number | null;
  needsConfirm: boolean;
  onConfirm: (index: number) => void;
  onChange: (index: number) => void;
  onQuantity: (index: number, quantity: number) => void;
};

// Una línea por revisar. Solo con valores sueltos para que no se vuelva a pintar si no cambia lo suyo.
function ReviewRow({
  index,
  rawName,
  kind,
  name,
  staleHint,
  showQuantity,
  quantity,
  fromList,
  needsConfirm,
  onConfirm,
  onChange,
  onQuantity,
}: RowProps) {
  const { t } = useTranslation('shopping');
  return (
    <View className="gap-2 rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
      <Text numberOfLines={2} className="text-base font-medium text-black dark:text-white">
        {rawName}
      </Text>
      <View className="flex-row items-center gap-2">
        <OutcomeIcon kind={kind} />
        <Text numberOfLines={1} className={`flex-1 text-sm font-medium ${OUTCOME[kind].text}`}>
          {kind === 'new'
            ? t('ticketOutNew')
            : kind === 'ignore'
              ? t('ticketOutIgnore')
              : kind === 'maybe'
                ? t('ticketOutMaybe', { name })
                : t('ticketOutLinked', { name })}
        </Text>
      </View>
      {staleHint ? <Text className="text-sm text-amber-600 dark:text-amber-400">{t('ticketStaleHint')}</Text> : null}
      {showQuantity ? (
        <View className="flex-row items-center justify-between gap-3">
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            {fromList !== null ? t('ticketListQty', { count: fromList }) : t('ticketQuantity')}
          </Text>
          <QuantityStepper value={quantity} onChange={(q) => onQuantity(index, q)} />
        </View>
      ) : null}
      <View className="flex-row gap-3 pt-1">
        {needsConfirm ? (
          <Pressable
            onPress={() => onConfirm(index)}
            accessibilityRole="button"
            className="flex-1 items-center rounded-xl border border-green-600 py-2.5 dark:border-green-500">
            <Text className="text-base font-semibold text-green-700 dark:text-green-400">{t('ticketConfirm')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => onChange(index)}
          accessibilityRole="button"
          className="flex-1 items-center rounded-xl border border-neutral-400 py-2.5 dark:border-neutral-500">
          <Text className="text-base font-semibold text-black dark:text-white">{t('ticketChange')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
