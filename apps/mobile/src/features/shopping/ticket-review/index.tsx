import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';

import { ChangeSheet } from './change-sheet';
import type { OutcomeKind } from './outcome';
import { ReviewRow } from './review-row';
import { SureGroup } from './sure-group';
import type { Choice, Line, ReviewState, Resolution, TicketItem } from './types';

export type { Choice, ReviewState, Resolution, TicketItem, TicketTarget } from './types';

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

      <ChangeSheet
        item={changing}
        ignored={changing ? choiceOf(changing).kind === 'ignore' : false}
        quantity={changing ? quantityOf(changing) : 1}
        onQuantity={(q) => changing && setQuantity(changing, q)}
        storeId={storeId}
        lines={lines}
        onPick={pick}
        onClose={() => setChanging(null)}
      />
    </View>
  );
}
