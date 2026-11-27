import { Eye, EyeOff } from 'lucide-react-native';
import { useState, type ComponentRef, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View, useColorScheme, type TextInputProps } from 'react-native';

// Lo que da la ref del campo (p. ej. para hacer `focus()` y pasar al siguiente).
export type TextFieldHandle = ComponentRef<typeof TextInput>;

type Props = TextInputProps & { label: string; ref?: Ref<TextFieldHandle> };

export function TextField({ label, secureTextEntry, ...props }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme();
  const [hidden, setHidden] = useState(true);

  // Los campos de contraseña llevan el ojo para mostrar u ocultar lo escrito.
  const isPassword = secureTextEntry === true;
  const Icon = hidden ? Eye : EyeOff;

  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{label}</Text>
      <View className="justify-center">
        <TextInput
          placeholderTextColor="#9ca3af"
          className={`rounded-lg border border-neutral-300 bg-white py-3 pl-3 text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white ${isPassword ? 'pr-12' : 'pr-3'}`}
          secureTextEntry={isPassword && hidden}
          {...props}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('showPassword') : t('hidePassword')}
            className="absolute bottom-0 right-3 top-0 justify-center">
            <Icon size={20} color={scheme === 'dark' ? '#a3a3a3' : '#737373'} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
