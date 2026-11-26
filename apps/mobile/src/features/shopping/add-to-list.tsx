import { ListChecks, Package } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { HelpButton } from '@/components/help-button';
import { Skeleton } from '@/components/skeleton';
import { useProductSearch } from '@/features/products/use-product-search';
import { useIconColors } from '@/lib/use-icon-colors';

const MAX_SUGGESTIONS = 4;
const MIN_SEARCH = 2;

type Props = {
  storeId: string;
  onAddNames: (names: string[]) => void;
  onAddExisting: (productId: string) => void;
  adding: boolean;
  // Mientras la lista cambia de estado (empezar, terminar o cancelar la compra) no se puede tocar.
  disabled?: boolean;
};

// Campo para apuntar algo en la lista. Mientras escribes busca entre los productos de la cesta:
// si encaja alguno lo eliges; si no hay ninguno (o ninguno es el tuyo) lo apuntas tal cual, sin asociar.
export function AddToList({ storeId, onAddNames, onAddExisting, adding, disabled = false }: Props) {
  const { t } = useTranslation('shopping');
  const [text, setText] = useState('');
  const icons = useIconColors();
  const typed = text.trim();

  const search = useProductSearch(text, {
    storeId,
    onListLast: true,
    suggestedFirst: true,
    pageSize: MAX_SUGGESTIONS,
    minLength: MIN_SEARCH,
  });
  const suggestions = search.items;
  // Esperando la respuesta (o a que dejes de escribir): una card de esqueleto en lugar de las propuestas.
  const searching = search.loading || search.refreshing;
  const searchable = typed.length >= MIN_SEARCH;
  const noMatch = searchable && !searching && suggestions.length === 0;
  // Si todo lo que encaja ya está apuntado, no hay nada que elegir: se ofrece apuntar lo escrito como siempre.
  const pickable = suggestions.some((p) => !p.onList);

  const addAsText = () => {
    if (typed.length === 0 || adding) return;
    onAddNames([typed]);
    setText('');
  };

  // Intro: con propuestas (o buscando) hay que elegir; sin ninguna, se apunta lo escrito.
  const submit = () => {
    if (searchable && (searching || pickable)) return;
    addAsText();
  };

  return (
    <View collapsable={false} pointerEvents={disabled ? 'none' : 'auto'} className={`gap-2 ${disabled ? 'opacity-50' : ''}`}>
      <View className="flex-row items-center gap-2">
        <Text className="text-base font-semibold text-black dark:text-white">{t('addTitle')}</Text>
        <HelpButton label={t('addHelpTitle')} paragraphs={[t('addHelpSearch'), t('addHelpNone')]} />
      </View>

      <TextInput
        value={text}
        editable={!disabled}
        onChangeText={setText}
        onSubmitEditing={submit}
        placeholder={t('addPlaceholder')}
        placeholderTextColor="#9ca3af"
        returnKeyType="done"
        autoCapitalize="sentences"
        autoCorrect={false}
        className="rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
      />

      {searchable && searching ? <Skeleton className="h-10 rounded-lg" /> : null}

      {searchable && !searching
        ? suggestions.map((p) =>
            p.onList ? (
              // Ya está en la lista: se ve, pero atenuado y sin acción.
              <View
                key={p.id}
                accessibilityState={{ disabled: true }}
                className="flex-row items-center gap-3 rounded-lg bg-neutral-100 px-3 py-2 opacity-50 dark:bg-neutral-800">
                {p.emoji ? <Text className="text-base">{p.emoji}</Text> : null}
                <Text numberOfLines={1} className="flex-1 text-sm text-neutral-700 dark:text-neutral-200">
                  {p.name}
                </Text>
                <ListChecks size={16} color={icons.muted} />
                <Text className="text-xs text-neutral-500 dark:text-neutral-400">{t('alreadyOnList')}</Text>
              </View>
            ) : (
            <Pressable
              key={p.id}
              disabled={adding}
              onPress={() => {
                onAddExisting(p.id);
                setText('');
              }}
              className={`flex-row items-center gap-3 rounded-lg bg-neutral-100 px-3 py-2 dark:bg-neutral-800 ${adding ? 'opacity-50' : ''}`}>
              {p.emoji ? <Text className="text-base">{p.emoji}</Text> : null}
              <Text numberOfLines={1} className="flex-1 text-sm text-neutral-700 dark:text-neutral-200">
                {p.name}
              </Text>
              {p.suggested ? (
                <Text className="text-xs text-neutral-400 dark:text-neutral-500">{t('suggestedTag')}</Text>
              ) : p.stockQuantity > 0 ? (
                // Tiene stock: se dice cuánto y con el icono del inventario. Sin stock, sin etiqueta.
                <View className="flex-row items-center gap-1">
                  <Package size={14} color={icons.muted} />
                  <Text className="text-xs text-neutral-400 dark:text-neutral-500">
                    {t('inInventory', { count: p.stockQuantity })}
                  </Text>
                </View>
              ) : null}
            </Pressable>
            ),
          )
        : null}

      {noMatch ? (
        <View className="gap-1 rounded-lg bg-neutral-100 px-3 py-3 dark:bg-neutral-800">
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">{t('addNoProduct')}</Text>
          <Pressable onPress={addAsText} disabled={adding} hitSlop={8} className={adding ? 'opacity-40' : ''}>
            <Text numberOfLines={1} className="text-sm font-semibold text-black underline dark:text-white">
              {t('addAsText', { name: typed })}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {searchable && !searching && suggestions.length > 0 ? (
        <Pressable onPress={addAsText} disabled={adding} hitSlop={8} className={adding ? 'opacity-40' : ''}>
          <Text numberOfLines={1} className="text-sm text-neutral-500 underline dark:text-neutral-400">
            {t('addNoneOfThese', { name: typed })}
          </Text>
        </Pressable>
      ) : null}

      {!searchable && typed.length > 0 ? (
        <Pressable onPress={addAsText} disabled={adding} hitSlop={8} className={adding ? 'opacity-40' : ''}>
          <Text numberOfLines={1} className="text-sm font-semibold text-black underline dark:text-white">
            {t('addAsText', { name: typed })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
