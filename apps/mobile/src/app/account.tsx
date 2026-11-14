import { useState } from 'react';
import { Button, TextInput } from 'react-native';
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
  const { data: session } = authClient.useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  const registrar = async () => {
    const { error } = await authClient.signUp.email({ email, password, name: email.split('@')[0] });
    setMsg(error ? `Error: ${JSON.stringify(error)}` : 'Registrado');
  };

  const entrar = async () => {
    const { error } = await authClient.signIn.email({ email, password });
    setMsg(error ? `Error: ${error.message}` : 'Sesión iniciada');
  };

  const salir = async () => {
    await authClient.signOut();
    setMsg('Sesión cerrada');
  };

  return (
    <ThemedView style={{ flex: 1, padding: 24, gap: 12, justifyContent: 'center' }}>
      <ThemedText>{process.env.EXPO_PUBLIC_API_URL ?? 'SIN URL'}</ThemedText>
      <ThemedText>Sesión: {session ? session.user.email : 'ninguna'}</ThemedText>
      <TextInput style={input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={input} placeholder="Contraseña (mín. 8)" secureTextEntry value={password} onChangeText={setPassword} />
      <Button title="Registrar" onPress={registrar} />
      <Button title="Entrar" onPress={entrar} />
      <Button title="Salir" onPress={salir} />
      <ThemedText>{msg}</ThemedText>
    </ThemedView>
  );
}