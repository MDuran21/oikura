import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput, View } from 'react-native';

import { HelpBox } from '@/components/help-box';
import { InfoDialog } from '@/components/info-dialog';
import { HelpButton } from '@/components/help-button';
import { useShowHelp } from '@/lib/help-preference';

import type { ProductCategory } from './use-product-form';

function DaysInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9]/g, '').slice(0, 4))}
      keyboardType="number-pad"
      maxLength={4}
      className="w-16 rounded-lg border border-neutral-300 bg-white px-2 py-2 text-center text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
    />
  );
}

function DaysRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation('shopping');

  return (
    <View className="flex-row items-center justify-between">
      <Text className="flex-1 text-base text-neutral-700 dark:text-neutral-300">{label}</Text>
      <View className="flex-row items-center gap-2">
        <DaysInput value={value} onChange={onChange} />
        <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('days')}</Text>
      </View>
    </View>
  );
}

type Props = {
  category: ProductCategory | null;
  shelfLife: string;
  onShelfLifeChange: (v: string) => void;
  openedLife: string;
  onOpenedLifeChange: (v: string) => void;
  // La ayuda sale como aviso con un solo botón, en vez de desplegarse dentro (para sitios con poco espacio, como un sheet).
  helpAsAlert?: boolean;
};

// Duración estimada sin fecha y tras abrir. Opcional; solo se activa si el producto es comestible.
export function DurationFields({
  category,
  shelfLife,
  onShelfLifeChange,
  openedLife,
  onOpenedLifeChange,
  helpAsAlert,
}: Props) {
  const { t } = useTranslation('shopping');
  const showHelp = useShowHelp();
  const [helpOpen, setHelpOpen] = useState(false);
  const enabled = category === 'food';

  return (
    <View pointerEvents={enabled ? 'auto' : 'none'} className={`gap-3 ${enabled ? '' : 'opacity-40'}`}>
      <View className="flex-row items-center gap-2">
        <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('durationLabel')}</Text>
        <Text className="text-xs text-neutral-400 dark:text-neutral-500">{t('optional')}</Text>
        <HelpButton
          label={t('durationHelpTitle')}
          onPress={() => setHelpOpen((o) => !o)}
        />
      </View>

      {!enabled ? (
        <Text className="text-sm text-neutral-500 dark:text-neutral-400">
          {category === 'non_food' ? t('durationNotFood') : t('durationChooseFirst')}
        </Text>
      ) : null}

      <InfoDialog
        visible={helpAsAlert === true && helpOpen}
        title={t('durationHelpTitle')}
        paragraphs={[t('durationHelpNoDate'), t('durationHelpOpened')]}
        closeLabel={t('durationHelpClose')}
        onClose={() => setHelpOpen(false)}
      />

      {!helpAsAlert && showHelp && helpOpen ? (
        <HelpBox>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('durationHelpNoDate')}</Text>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('durationHelpOpened')}</Text>
        </HelpBox>
      ) : null}

      <DaysRow label={t('durationNoDate')} value={shelfLife} onChange={onShelfLifeChange} />
      <DaysRow label={t('durationOpened')} value={openedLife} onChange={onOpenedLifeChange} />
    </View>
  );
}
