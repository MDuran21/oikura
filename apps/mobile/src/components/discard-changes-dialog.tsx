import { useTranslation } from 'react-i18next';

import { ConfirmDialog } from '@/components/confirm-dialog';

type Props = { visible: boolean; onStay: () => void; onLeave: () => void };

// Aviso al salir de un formulario con cambios sin guardar.
export function DiscardChangesDialog({ visible, onStay, onLeave }: Props) {
  const { t } = useTranslation('common');

  return (
    <ConfirmDialog
      visible={visible}
      tone="default"
      title={t('discardTitle')}
      message={t('discardMessage')}
      confirmLabel={t('discardConfirm')}
      cancelLabel={t('discardCancel')}
      onCancel={onStay}
      onConfirm={onLeave}
    />
  );
}
