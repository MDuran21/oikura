import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { authClient } from '@/lib/auth-client';

export default function Account() {
  const { t } = useTranslation('auth');
  const { data: session } = authClient.useSession();

  return (
    <Screen>
      <View className="flex-1 justify-center gap-4 p-6">
        <Text className="text-base text-black dark:text-white">
          {t('signedInAs', { email: session?.user.email })}
        </Text>
        <Button label={t('signOut')} onPress={() => authClient.signOut()} />
      </View>
    </Screen>
  );
}
