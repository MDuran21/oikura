import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AuthForm } from '@/components/auth-form';
import { Button } from '@/components/button';
import { TextField, type TextFieldHandle } from '@/components/text-field';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-error';

export default function SignIn() {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextFieldHandle>(null);

  const submit = async () => {
    if (loading) return;
    if (!email.trim() || !password) {
      setError(t('fieldsRequired'));
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { error: authError } = await authClient.signIn.email({ email: email.trim(), password });
      if (authError) setError(authErrorMessage(authError, t));
    } catch {
      // Sin conexión u otro fallo inesperado: el botón no se queda girando.
      setError(t('genericError'));
    } finally {
      setLoading(false);
    }
  };

  // Al escribir otra vez, el error de antes ya no aplica.
  const typing = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (error) setError(null);
  };

  return (
    <AuthForm title={t('signInTitle')} subtitle={t('signInSubtitle')}>
      <TextField
        label={t('email')}
        value={email}
        onChangeText={typing(setEmail)}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
        editable={!loading}
      />
      <TextField
        ref={passwordRef}
        label={t('passwordLabel')}
        value={password}
        onChangeText={typing(setPassword)}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        secureTextEntry
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!loading}
      />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <Button label={t('signIn')} onPress={() => void submit()} loading={loading} />
      <View className="flex-row justify-center gap-1">
        <Text className="text-neutral-500 dark:text-neutral-400">{t('noAccount')}</Text>
        <Link href="/sign-up" replace asChild>
          <Text className="font-semibold text-black underline dark:text-white">{t('createAccount')}</Text>
        </Link>
      </View>
    </AuthForm>
  );
}
