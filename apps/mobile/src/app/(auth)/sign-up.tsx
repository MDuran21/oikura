import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AuthForm } from '@/components/auth-form';
import { Button } from '@/components/button';
import { TextField, type TextFieldHandle } from '@/components/text-field';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '@/lib/auth-error';

// Los mismos límites que Better Auth en el servidor, para avisar antes de enviar.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 50;
// Comprobación básica (algo@algo.algo); la de verdad la hace el servidor.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignUp() {
  const { t } = useTranslation('auth');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const emailRef = useRef<TextFieldHandle>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const submit = async () => {
    if (loading) return;
    if (!name.trim() || !email.trim() || !password) {
      setError(t('fieldsRequired'));
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError(t('errors.INVALID_EMAIL'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t('passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    setError(null);
    setLoading(true);
    try {
      // Al crearla, Better Auth ya deja la sesión iniciada: se pasa directo a crear el hogar.
      const { error: authError } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (authError) setError(authErrorMessage(authError, t));
    } catch {
      setError(t('genericError'));
    } finally {
      setLoading(false);
    }
  };

  const typing = (set: (value: string) => void) => (value: string) => {
    set(value);
    if (error) setError(null);
  };

  return (
    <AuthForm title={t('signUpTitle')} subtitle={t('signUpSubtitle')}>
      <TextField
        label={t('name')}
        value={name}
        onChangeText={typing(setName)}
        autoComplete="name"
        autoCapitalize="words"
        textContentType="name"
        maxLength={MAX_NAME_LENGTH}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailRef.current?.focus()}
        editable={!loading}
      />
      <TextField
        ref={emailRef}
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
        label={t('password')}
        value={password}
        onChangeText={typing(setPassword)}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        secureTextEntry
        maxLength={MAX_PASSWORD_LENGTH}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        editable={!loading}
      />
      {error ? <Text className="text-sm text-red-600">{error}</Text> : null}
      <Button label={t('createAccount')} onPress={() => void submit()} loading={loading} />
      <View className="flex-row justify-center gap-1">
        <Text className="text-neutral-500 dark:text-neutral-400">{t('hasAccount')}</Text>
        <Link href="/sign-in" replace asChild>
          <Text className="font-semibold text-black underline dark:text-white">{t('signIn')}</Text>
        </Link>
      </View>
    </AuthForm>
  );
}
