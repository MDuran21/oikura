import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { daysUntil, expiryTone, type ExpiryTone } from '@/lib/expiry';

const TONE_STYLES: Record<ExpiryTone, { box: string; text: string }> = {
  expired: { box: 'bg-red-200 dark:bg-red-900', text: 'text-red-800 dark:text-red-100' },
  urgent: { box: 'bg-red-100 dark:bg-red-950', text: 'text-red-700 dark:text-red-300' },
  soon: { box: 'bg-amber-100 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300' },
  ok: { box: 'bg-green-100 dark:bg-green-950', text: 'text-green-700 dark:text-green-300' },
  frozen: { box: 'bg-sky-100 dark:bg-sky-950', text: 'text-sky-700 dark:text-sky-300' },
};

function labelFor(days: number, t: TFunction): string {
  if (days < -1) return t('expiry.expiredAgo', { days: -days });
  if (days === -1) return t('expiry.expiredYesterday');
  if (days === 0) return t('expiry.today');
  if (days === 1) return t('expiry.tomorrow');
  return t('expiry.inDays', { days });
}

type Props = { expiresAt: Date | null; frozenAt: Date | null };

export function ExpiryPill({ expiresAt, frozenAt }: Props) {
  const { t } = useTranslation('inventory');

  let tone: ExpiryTone;
  let label: string;

  if (frozenAt) {
    tone = 'frozen';
    label = t('expiry.frozen');
  } else if (expiresAt) {
    const days = daysUntil(expiresAt);
    tone = expiryTone(days);
    label = labelFor(days, t);
  } else {
    return null;
  }

  const styles = TONE_STYLES[tone];

  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${styles.box}`}>
      <Text numberOfLines={1} className={`text-xs font-medium ${styles.text}`}>
        {label}
      </Text>
    </View>
  );
}
