import { useState } from 'react';
import { Button, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

export default function VoiceTest() {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    setTranscript(event.results[0]?.transcript ?? '');
  });
  useSpeechRecognitionEvent('error', (event) => {
    setError(`${event.error}: ${event.message}`);
  });

  const start = async () => {
    setError('');
    setTranscript('');
    const { granted } =
      await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!granted) {
      setError('Permiso de micrófono denegado');
      return;
    }
    ExpoSpeechRecognitionModule.start({ lang: 'es-ES', interimResults: true });
  };

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, padding: 24, gap: 16 }}>
        <ThemedText type="subtitle">Prueba de voz</ThemedText>
        <Button
          title={listening ? 'Parar' : 'Hablar'}
          onPress={listening ? () => ExpoSpeechRecognitionModule.stop() : start}
        />
        <ScrollView>
          <ThemedText>{transcript || '...'}</ThemedText>
          {error ? (
            <View style={{ marginTop: 16 }}>
              <Text style={{ color: 'red' }}>{error}</Text>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}