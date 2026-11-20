import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function AppTabs() {
  const { t } = useTranslation();
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      labelVisibilityMode="unlabeled"
      backgroundColor={colors.background}
      disableIndicator>
      <NativeTabs.Trigger name="index" accessibilityLabel={t('nav.tabs.home')}>
        <NativeTabs.Trigger.Label hidden>{t('nav.tabs.home')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md={{ default: 'home', selected: 'home_filled' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inventory" accessibilityLabel={t('nav.tabs.inventory')}>
        <NativeTabs.Trigger.Label hidden>{t('nav.tabs.inventory')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'shippingbox', selected: 'shippingbox.fill' }} md={{ default: 'inventory_2', selected: 'inventory_2' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="stores" accessibilityLabel={t('nav.tabs.stores')}>
        <NativeTabs.Trigger.Label hidden>{t('nav.tabs.stores')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'storefront', selected: 'storefront.fill' }} md={{ default: 'storefront', selected: 'storefront' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="shopping" accessibilityLabel={t('nav.tabs.shopping')}>
        <NativeTabs.Trigger.Label hidden>{t('nav.tabs.shopping')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'checklist', selected: 'checklist.checked' }} md={{ default: 'checklist', selected: 'checklist' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account" accessibilityLabel={t('nav.tabs.settings')}>
        <NativeTabs.Trigger.Label hidden>{t('nav.tabs.settings')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md={{ default: 'settings', selected: 'settings' }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
