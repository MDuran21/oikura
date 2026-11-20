import { useState } from 'react';
import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-error';

const MIN_PASSWORD_LENGTH = 8;

export default function SignUp() {
  const { t } = useTranslation('auth');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name.trim() || !email.trim() || !password) {
      setError(t('fieldsRequired'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t('passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    setError(null);
    setLoading(true);
    const { error: authError } = await authClient.signUp.email({
      name: name.trim(),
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
          <Text className="text-3xl font-bold text-black dark:text-white">{t('signUpTitle')}</Text>
          <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('signUpSubtitle')}</Text>
        </View>
        <TextField
          label={t('name')}
          value={name}
          onChangeText={setName}
          autoComplete="name"
          autoCapitalize="words"
        />
        <TextField
          label={t('email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label={t('password')}
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="new-password"
          secureTextEntry
        />
        {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
        <Button label={t('createAccount')} onPress={submit} loading={loading} />
        <View className="flex-row justify-center gap-1">
          <Text className="text-neutral-500 dark:text-neutral-400">{t('hasAccount')}</Text>
          <Link href="/sign-in" replace asChild>
            <Text className="font-semibold text-blue-600">{t('signIn')}</Text>
          </Link>
        </View>
      </View>
    </Screen>
  );
}
