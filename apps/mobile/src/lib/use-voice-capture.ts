import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';

export type VoicePhase = 'idle' | 'listening' | 'processing';
export type VoiceError = 'denied' | 'no-speech' | 'failed';

type Options = {
  // Idioma del reconocimiento, p. ej. 'es-ES'.
  lang: string;
  // Qué hacer con lo dictado. Si lanza, se marca el error 'failed'.
  onText: (text: string) => Promise<void>;
};

// Dictado por voz con reconocimiento en el propio móvil.
// Fases: idle → listening (se muestra el texto en vivo) → processing (se ejecuta onText) → idle.
export function useVoiceCapture({ lang, onText }: Options) {
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<VoiceError | null>(null);

  // Los eventos del reconocimiento llegan fuera del ciclo de render: leen estos refs, no el estado.
  const phaseRef = useRef<VoicePhase>('idle');
  const transcriptRef = useRef('');
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  function changePhase(next: VoicePhase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function fail(reason: VoiceError) {
    setError(reason);
    setTranscript('');
    changePhase('idle');
  }

  async function finish(text: string) {
    if (text.trim().length === 0) {
      fail('no-speech');
      return;
    }
    changePhase('processing');
    try {
      await onTextRef.current(text);
      setTranscript('');
      changePhase('idle');
    } catch {
      fail('failed');
    }
  }

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript ?? '';
    transcriptRef.current = text;
    setTranscript(text);
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (phaseRef.current !== 'listening') return;
    fail(event.error === 'not-allowed' ? 'denied' : event.error === 'no-speech' ? 'no-speech' : 'failed');
  });

  // Termina al parar a mano o por silencio: entonces se procesa lo dictado.
  useSpeechRecognitionEvent('end', () => {
    if (phaseRef.current === 'listening') void finish(transcriptRef.current);
  });

  // Si se sale de la pantalla escuchando, se corta el reconocimiento.
  useEffect(
    () => () => {
      if (phaseRef.current === 'listening') ExpoSpeechRecognitionModule.abort();
    },
    [],
  );

  // Un toque empieza a escuchar; otro toque mientras escucha, para. Procesando, no hace nada.
  async function toggle() {
    if (phaseRef.current === 'processing') return;
    if (phaseRef.current === 'listening') {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    setError(null);
    transcriptRef.current = '';
    setTranscript('');
    const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!granted) {
      setError('denied');
      return;
    }
    Keyboard.dismiss();
    changePhase('listening');
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true });
  }

  return { phase, transcript, error, toggle };
}
