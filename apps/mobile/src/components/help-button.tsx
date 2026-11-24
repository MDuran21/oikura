import { CircleQuestionMark } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { InfoDialog } from '@/components/info-dialog';
import { useShowHelp } from '@/lib/help-preference';
import { useIconColors } from '@/lib/use-icon-colors';

type Props = {
  // Título de la ayuda (también su etiqueta de accesibilidad).
  label: string;
  // Texto de la ayuda, un párrafo por elemento.
  paragraphs: string[];
};

// El "?" de ayuda junto a un título: al tocarlo abre un diálogo con la explicación y un botón de cerrar.
// No se pinta si el usuario desactivó las ayudas.
export function HelpButton({ label, paragraphs }: Props) {
  const { t } = useTranslation('common');
  const showHelp = useShowHelp();
  const colors = useIconColors();
  const [open, setOpen] = useState(false);

  if (!showHelp) return null;

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
        <CircleQuestionMark size={22} color={colors.muted} />
      </Pressable>
      <InfoDialog
        visible={open}
        title={label}
        paragraphs={paragraphs}
        closeLabel={t('close')}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
