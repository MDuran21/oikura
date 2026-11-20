import { useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-error';

export default function SignIn() {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError(t('fieldsRequired'));
      return;
    }

    setError(null);
    setLoading(true);
    const { error: authError } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (authError) setError(authErrorMessage(authError, t));
  };

  return (
    <Screen>
      <View className="flex-1 justify-center gap-4 p-6">
        <View className="gap-1">
          <Text className="text-3xl font-bold text-black dark:text-white">{t('signInTitle')}</Text>
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('signInSubtitle')}</Text>
        </View>
        <TextField
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label={t('passwordLabel')}
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          secureTextEntry
        />
        {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
        <Button label={t('signIn')} onPress={submit} loading={loading} />
        <View className="flex-row justify-center gap-1">
          <Text className="text-neutral-500 dark:text-neutral-400">{t('noAccount')}</Text>
          <Link href="/sign-up" replace asChild>
            <Text className="font-semibold text-blue-600">{t('createAccount')}</Text>
          </Link>
        </View>
      </View>
    </Screen>
  );
}
