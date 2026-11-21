import { Mic, Square } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, Pressable, Text, View } from 'react-native';

import { useIconColors } from '@/lib/use-icon-colors';
import type { VoiceError, VoicePhase } from '@/lib/use-voice-capture';

const ERROR_KEYS = {
  denied: 'voice.error.denied',
  'no-speech': 'voice.error.noSpeech',
  failed: 'voice.error.failed',
} as const satisfies Record<VoiceError, string>;

type Props = {
  phase: VoicePhase;
  transcript: string;
  error: VoiceError | null;
  onToggle: () => void;
  disabled?: boolean;
};

// Botón de hablar con su estado: en reposo, escuchando (anillo que late y texto en vivo) o procesando.
export function VoiceCapture({ phase, transcript, error, onToggle, disabled = false }: Props) {
  const { t } = useTranslation('common');
  const icons = useIconColors();
  const pulse = useRef(new Animated.Value(0)).current;
  const listening = phase === 'listening';

  useEffect(() => {
    if (!listening) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [listening, pulse]);

  const label = phase === 'processing' ? t('voice.processing') : listening ? t('voice.listening') : t('voice.tapToSpeak');

  return (
    <View className="gap-3">
      <Pressable
        onPress={onToggle}
        disabled={disabled || phase === 'processing'}
        accessibilityRole="button"
        accessibilityLabel={label}
        className="flex-row items-center gap-3 self-start">
        <View className="h-10 w-10 items-center justify-center">
          {listening ? (
            <Animated.View
              className="absolute h-10 w-10 rounded-full bg-neutral-900 dark:bg-white"
              style={{
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }],
              }}
            />
          ) : null}
          <View className="h-10 w-10 items-center justify-center rounded-full bg-neutral-900 dark:bg-white">
            {listening ? (
              <Square size={14} color={icons.onButton} fill={icons.onButton} />
            ) : (
              <Mic size={20} color={icons.onButton} />
            )}
          </View>
        </View>
        <Text className="text-sm text-neutral-600 dark:text-neutral-300">{label}</Text>
      </Pressable>

      {transcript ? <Text className="text-base italic text-neutral-500 dark:text-neutral-400">«{transcript}»</Text> : null}
      {error ? <Text className="text-sm text-red-600">{t(ERROR_KEYS[error])}</Text> : null}
    </View>
  );
}
