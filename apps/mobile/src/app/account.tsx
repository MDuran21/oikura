import { useState } from 'react';
import { Button, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { authClient } from '@/lib/auth-client';

const input = {
  backgroundColor: '#fff',
  color: '#000',
  borderRadius: 8,
  padding: 12,
} as const;

export default function Account() {
  const { t } = useTranslation('auth');
  const { t: tCommon } = useTranslation('common');
  const { data: session } = authClient.useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  const register = async () => {
    const { error } = await authClient.signUp.email({ email, password, name: email.split('@')[0] });
    setMsg(error ? `${tCommon('error', { error: JSON.stringify(error) })}` : t('signedUp'));
  };

  const signIn = async () => {
    const { error } = await authClient.signIn.email({ email, password });
    setMsg(error ? `${tCommon('error', { error: JSON.stringify(error) })}` : t('signedIn'));
  };

  const signOut = async () => {
    await authClient.signOut();
    setMsg(t('signedOut'));
  };

  return (
    <ThemedView style={{ flex: 1, padding: 24, gap: 12, justifyContent: 'center' }}>
      <ThemedText>{process.env.EXPO_PUBLIC_API_URL ?? 'SIN URL'}</ThemedText>
      <ThemedText>{t('session', { email: session ? session.user.email : t('noSession') })}</ThemedText>
      <TextInput style={input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={input} placeholder={t('password')} secureTextEntry value={password} onChangeText={setPassword} />
      <Button title={t('signUp')} onPress={register} />
      <Button title={t('signIn')} onPress={signIn} />
      <Button title={t('signOut')} onPress={signOut} />
      <ThemedText>{msg}</ThemedText>
    </ThemedView>
  );
}