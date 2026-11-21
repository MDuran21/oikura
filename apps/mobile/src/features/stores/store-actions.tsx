import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { PromptDialog } from '@/components/prompt-dialog';
import { Sheet } from '@/components/sheet';

import type { useStoreActions } from './use-store-actions';

type Props = { actions: ReturnType<typeof useStoreActions> };

// Menú (renombrar / eliminar) y diálogos de una cesta. El estado vive en useStoreActions.
export function StoreActions({ actions }: Props) {
  const { t } = useTranslation('shopping');
  const { selected, mode } = actions;

  return (
    <>
      <Sheet visible={mode === 'menu'} title={selected?.name ?? ''} onClose={actions.close}>
        <View className="gap-3">
          <Pressable onPress={actions.startRename} className="rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
            <Text className="text-base font-semibold text-black dark:text-white">{t('renameStore')}</Text>
          </Pressable>
          <Pressable onPress={actions.startDelete} className="rounded-xl bg-neutral-100 p-4 dark:bg-neutral-800">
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
        loading={actions.renaming}
        errorText={actions.renameErrorKey ? t(actions.renameErrorKey) : null}
        onConfirm={actions.submitRename}
        onCancel={actions.close}
      />

      <ConfirmDialog
        visible={mode === 'delete'}
        title={t('deleteTitle')}
        message={
          selected && selected.products > 0
            ? t('deleteMessageFull', { name: selected.name, n: selected.products })
            : t('deleteMessageEmpty', { name: selected?.name ?? '' })
        }
        errorText={actions.deleteErrorKey ? t(actions.deleteErrorKey) : null}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        loading={actions.deleting}
        onConfirm={actions.submitDelete}
        onCancel={actions.close}
      />
    </>
  );
}
