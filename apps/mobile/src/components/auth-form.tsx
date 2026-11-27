import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Screen } from '@/components/screen';

type Props = { title: string; subtitle: string; children: ReactNode };

// Marco de las pantallas de entrar y crear cuenta: centrado, y con el teclado abierto se puede
// desplazar para que nunca tape el campo que estás escribiendo ni el botón.
export function AuthForm({ title, subtitle, children }: Props) {
  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, gap: 16 }}
          keyboardShouldPersistTaps="handled">
          <View className="gap-1">
            <Text className="text-3xl font-bold text-black dark:text-white">{title}</Text>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{subtitle}</Text>
          </View>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
