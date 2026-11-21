import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { Mic, Smile, Square } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Easing, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmojiPicker } from '@/components/emoji-picker';
import { HelpButton } from '@/components/help-button';
import { Screen } from '@/components/screen';
import { Toast } from '@/components/toast';
import { TextField } from '@/components/text-field';
import { useShowHelp } from '@/lib/help-preference';
import { useIconColors } from '@/lib/use-icon-colors';
import { queryClient as sharedClient } from '@/lib/query-client';
import { trpc, trpcClient } from '@/lib/trpc';

// Texto de un campo numérico → días válidos, o undefined si está vacío.
function toDays(value: string): number | undefined {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function DaysInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^0-9]/g, '').slice(0, 4))}
      keyboardType="number-pad"
      maxLength={4}
      className="w-16 rounded-lg border border-neutral-300 bg-white px-2 py-2 text-center text-base text-black dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
    />
  );
}

type Phase = 'idle' | 'listening' | 'processing';

export default function CreateProduct() {
  const { t, i18n } = useTranslation('shopping');
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const [name, setName] = useState('');
  const [pickedLocationId, setPickedLocationId] = useState<string | null>(null);
  const [category, setCategory] = useState<'food' | 'non_food' | null>(null);
  const [categoryHelpOpen, setCategoryHelpOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const icons = useIconColors();
  const [phase, setPhase] = useState<Phase>('idle');
  const [transcript, setTranscript] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const transcriptRef = useRef('');
  const phaseRef = useRef<Phase>('idle');
  const repeatRef = useRef<(() => void) | null>(null);
  const savingRef = useRef(false);
  const listening = phase === 'listening';
  // Mientras se dicta o se procesa, el formulario y el botón de volver quedan bloqueados.
  const locked = phase !== 'idle';

  function changePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }
  const [shelfLife, setShelfLife] = useState('');
  const [openedLife, setOpenedLife] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [emoji, setEmoji] = useState<string | null>(null);
  const [pickingEmoji, setPickingEmoji] = useState(false);
  const showHelp = useShowHelp();
  const pulse = useRef(new Animated.Value(0)).current;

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

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript ?? '';
    transcriptRef.current = text;
    setTranscript(text);
  });
  useSpeechRecognitionEvent('error', (event) => {
    if (phaseRef.current !== 'listening') return;
    setVoiceError(
      event.error === 'not-allowed'
        ? t('voiceDenied')
        : event.error === 'no-speech'
          ? t('voiceNoSpeech')
          : t('voiceError'),
    );
    setTranscript('');
    changePhase('idle');
  });
  // Al terminar de escuchar (por parar o por silencio) se procesa lo dictado.
  useSpeechRecognitionEvent('end', () => {
    if (phaseRef.current === 'listening') void processVoice(transcriptRef.current);
  });

  // Si se sale de la pantalla escuchando, se corta el reconocimiento.
  useEffect(
    () => () => {
      if (phaseRef.current === 'listening') ExpoSpeechRecognitionModule.abort();
    },
    [],
  );

  async function processVoice(text: string) {
    if (text.trim().length === 0) {
      setVoiceError(t('voiceNoSpeech'));
      setTranscript('');
      changePhase('idle');
      return;
    }
    changePhase('processing');
    try {
      const result = await trpcClient.product.parseVoice.mutate({ text });
      setName(result.name);
      if (result.locationId) setPickedLocationId(result.locationId);
      if (result.category) setCategory(result.category);
      setEmoji(result.emoji);
      setShelfLife(result.shelfLifeDays ? String(result.shelfLifeDays) : '');
      setOpenedLife(result.openedShelfLifeDays ? String(result.openedShelfLifeDays) : '');
    } catch {
      setVoiceError(t('voiceError'));
    } finally {
      setTranscript('');
      changePhase('idle');
    }
  }

  async function toggleVoice() {
    if (phase === 'processing') return;
    if (phase === 'listening') {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    setVoiceError(null);
    transcriptRef.current = '';
    setTranscript('');
    const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!granted) {
      setVoiceError(t('voiceDenied'));
      return;
    }
    Keyboard.dismiss();
    changePhase('listening');
    ExpoSpeechRecognitionModule.start({ lang: i18n.language === 'en' ? 'en-US' : 'es-ES', interimResults: true });
  }

  const { data: locations } = useQuery(trpc.location.list.queryOptions());
  const { data: store } = useQuery(trpc.store.get.queryOptions({ id: storeId }));
  // Sin ubicación preseleccionada: hay que elegirla.
  const locationId = pickedLocationId;

  const dirty =
    name.trim().length > 0 ||
    emoji !== null ||
    shelfLife !== '' ||
    openedLife !== '' ||
    category !== null ||
    pickedLocationId !== null;


  const create = useMutation(
    trpc.product.create.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.get.queryKey() }),
          queryClient.invalidateQueries({ queryKey: trpc.store.list.queryKey() }),
        ]);
      },
    }),
  );

  // Ocupado: dictando, procesando o guardando. Todo el formulario queda bloqueado.
  const busy = locked || create.isPending;

  // Salir (botón volver, atrás del móvil o gesto): bloqueado mientras se dicta,
  // y con aviso si hay cambios sin guardar.
  const disablePrevention = usePreventRemove(dirty || busy, ({ repeat }) => {
    if (phaseRef.current !== 'idle' || savingRef.current) return;
    repeatRef.current = repeat;
    setConfirmLeave(true);
  });

  const [closing, setClosing] = useState(true);
  const canSave = name.trim().length > 0 && !!locationId && category !== null && !create.isPending;

  function save(close: boolean) {
    if (!locationId || !category) return;
    const saved = name.trim();
    Keyboard.dismiss();
    savingRef.current = true;
    setClosing(close);
    create.mutate(
      {
        name: saved,
        storeId,
        defaultLocationId: locationId,
        category,
        emoji: emoji ?? undefined,
        shelfLifeDays: category === 'food' ? toDays(shelfLife) : undefined,
        openedShelfLifeDays: category === 'food' ? toDays(openedLife) : undefined,
      },
      {
        onSettled: () => {
          savingRef.current = false;
        },
        onSuccess: (created) => {
          // Sin emoji elegido, se pide a la IA en segundo plano; la lista se refresca cuando llega.
          if (!emoji) {
            trpcClient.product.fillEmoji
              .mutate({ id: created.id })
              .then(() => sharedClient.invalidateQueries({ queryKey: trpc.product.list.queryKey() }))
              .catch(() => {});
          }
          if (close) {
            disablePrevention();
            router.back();
          } else {
            setName('');
            setEmoji(null);
            setCategory(null);
            setPickedLocationId(null);
            setShelfLife('');
            setOpenedLife('');
            setToast({ id: Date.now(), text: t('productCreatedIn', { name: saved, store: store?.name ?? '' }) });
          }
        },
      },
    );
  }

  const errorText = create.error
    ? create.error.message === 'PRODUCT_ALREADY_EXISTS'
      ? t('productExists')
      : t('createProductError')
    : null;

  return (
    <Screen>
      <KeyboardAvoidingView className="flex-1" behavior="padding" keyboardVerticalOffset={0}>
      <ScrollView contentContainerStyle={{ gap: 24, padding: 24, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <View className="flex-row items-center justify-between">
          <Text className="text-2xl font-bold text-black dark:text-white">{t('createProductTitle')}</Text>
          <Pressable onPress={() => router.back()} hitSlop={8} disabled={busy} className={busy ? 'opacity-40' : ''}>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">{tc('back')}</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={toggleVoice}
          accessibilityRole="button"
          disabled={phase === 'processing' || create.isPending}
          accessibilityLabel={listening ? t('listening') : t('tapToSpeak')}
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
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">
            {phase === 'processing' ? t('processing') : listening ? t('listening') : t('tapToSpeak')}
          </Text>
        </Pressable>

        {transcript ? (
          <Text className="text-base italic text-neutral-500 dark:text-neutral-400">«{transcript}»</Text>
        ) : null}
        {voiceError ? <Text className="text-sm text-red-600">{voiceError}</Text> : null}

        <View pointerEvents={busy ? 'none' : 'auto'} className={`gap-6 ${busy ? 'opacity-40' : ''}`}>
        <View className="flex-row items-end gap-3">
          <Pressable
            onPress={() => setPickingEmoji(true)}
            accessibilityRole="button"
            accessibilityLabel={t('emojiPickerTitle')}
            className="h-12 w-12 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-800">
            {emoji ? (
              <Text className="text-2xl">{emoji}</Text>
            ) : (
              <Smile size={24} color={icons.muted} />
            )}
          </Pressable>
          <View className="flex-1">
            <TextField
              label={t('productNameLabel')}
              placeholder={t('productNamePlaceholder')}
              value={name}
              onChangeText={(v) => {
                setName(v);
              }}
              autoCapitalize="sentences"
              maxLength={80}
            />
          </View>
        </View>

        <EmojiPicker
          visible={pickingEmoji}
          selected={emoji}
          onSelect={setEmoji}
          onClose={() => setPickingEmoji(false)}
        />

        <View className="gap-2">
          <View className="flex-row items-center gap-2">
            <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('edibleLabel')}</Text>
            <HelpButton label={t('edibleHelpTitle')} onPress={() => setCategoryHelpOpen((o) => !o)} />
          </View>
          {showHelp && categoryHelpOpen ? (
            <View className="rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
              <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('edibleHelpText')}</Text>
            </View>
          ) : null}
          <View className="flex-row gap-2">
            {(['food', 'non_food'] as const).map((value) => {
              const selected = category === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => {
                    setCategory(value);
                    if (value === 'non_food') {
                      setShelfLife('');
                      setOpenedLife('');
                    }
                  }}
                  className={`rounded-full px-4 py-2 ${selected ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                  <Text
                    className={`text-sm ${selected ? 'font-semibold text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'}`}>
                    {value === 'food' ? t('edibleYes') : t('edibleNo')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-2">
          <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('locationLabel')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {(locations ?? []).map((l) => {
              const selected = l.id === locationId;
              return (
                <Pressable
                  key={l.id}
                  onPress={() => setPickedLocationId(l.id)}
                  className={`rounded-full px-4 py-2 ${selected ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-100 dark:bg-neutral-800'}`}>
                  <Text
                    className={`text-sm ${selected ? 'font-semibold text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-neutral-300'}`}>
                    {l.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          pointerEvents={category === 'food' ? 'auto' : 'none'}
          className={`gap-3 ${category === 'food' ? '' : 'opacity-40'}`}>
          <View className="flex-row items-center gap-2">
            <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">{t('durationLabel')}</Text>
            <Text className="text-xs text-neutral-400 dark:text-neutral-500">{t('optional')}</Text>
            <HelpButton label={t('durationHelpTitle')} onPress={() => setHelpOpen((o) => !o)} />
          </View>

          {category !== 'food' ? (
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {category === 'non_food' ? t('durationNotFood') : t('durationChooseFirst')}
            </Text>
          ) : null}

          {showHelp && helpOpen ? (
            <View className="gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-800">
              <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('durationHelpNoDate')}</Text>
              <Text className="text-sm text-neutral-700 dark:text-neutral-300">{t('durationHelpOpened')}</Text>
            </View>
          ) : null}

          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-base text-neutral-700 dark:text-neutral-300">{t('durationNoDate')}</Text>
            <View className="flex-row items-center gap-2">
              <DaysInput value={shelfLife} onChange={setShelfLife} />
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('days')}</Text>
            </View>
          </View>
          <View className="flex-row items-center justify-between">
            <Text className="flex-1 text-base text-neutral-700 dark:text-neutral-300">{t('durationOpened')}</Text>
            <View className="flex-row items-center gap-2">
              <DaysInput value={openedLife} onChange={setOpenedLife} />
              <Text className="text-base text-neutral-500 dark:text-neutral-400">{t('days')}</Text>
            </View>
          </View>
        </View>

        {errorText ? <Text className="text-sm text-red-600">{errorText}</Text> : null}

        <View className="gap-3">
          <ActionButton
            label={t('save')}
            onPress={() => save(true)}
            disabled={!canSave}
            loading={create.isPending && closing}
          />
          <Pressable
            onPress={() => save(false)}
            disabled={!canSave || create.isPending}
            className={`items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800 ${!canSave ? 'opacity-50' : ''}`}>
            {create.isPending && !closing ? (
              <ActivityIndicator color={icons.strong} />
            ) : (
              <Text className="text-base font-medium text-black dark:text-white">{t('saveAndAnother')}</Text>
            )}
          </Pressable>
        </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
      <Toast key={toast?.id} message={toast?.text ?? null} onHide={() => setToast(null)} />
      <ConfirmDialog
        visible={confirmLeave}
        tone="default"
        title={t('discardTitle')}
        message={t('discardMessage')}
        confirmLabel={t('discardConfirm')}
        cancelLabel={t('discardCancel')}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => {
          disablePrevention();
          setConfirmLeave(false);
          repeatRef.current?.();
        }}
      />
    </Screen>
  );
}
