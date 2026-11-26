import * as ImagePicker from 'expo-image-picker';
import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { Sheet } from '@/components/sheet';
import { useIconColors } from '@/lib/use-icon-colors';

import type { TicketPhoto } from './ticket-runner';

// La foto se manda directa a la API: no se guarda en ningún sitio. Se puede recortar (tanto la de la cámara
// como la de la galería) para quedarse solo con el ticket, que además se lee mejor. La calidad es alta para
// que se distingan las letras; la API admite hasta ~6 MB, así que se comprueba el tamaño al final.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  quality: 0.7,
  base64: true,
};
const MAX_BASE64_LENGTH = 5_500_000;

async function pickPhoto(from: 'camera' | 'gallery'): Promise<Omit<TicketPhoto, 'key'> | 'denied' | 'big' | null> {
  if (from === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
  }
  const result =
    from === 'camera'
      ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset?.base64) return null;
  if (asset.base64.length > MAX_BASE64_LENGTH) return 'big';
  const mimeType = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
  return { imageBase64: asset.base64, mimeType };
}

type Props = {
  visible: boolean;
  onClose: () => void;
  // Cuántas fotos se pueden añadir como mucho.
  maxPhotos: number;
  // Texto de arriba: cómo hacer las fotos (al empezar) o qué fotos faltan (al continuar).
  intro: string;
  submitting?: boolean;
  error?: string | null;
  onSubmit: (photos: TicketPhoto[]) => void;
};

// Hoja para hacer o elegir las fotos del ticket, de arriba abajo, antes de mandarlas a leer.
export function TicketPhotosSheet({ visible, onClose, maxPhotos, intro, submitting = false, error, onSubmit }: Props) {
  const { t } = useTranslation('shopping');
  const icons = useIconColors();
  const [photos, setPhotos] = useState<TicketPhoto[]>([]);
  // Mientras está abierta la cámara o la galería, la hoja se esconde.
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);

  // Cada vez que se abre empieza vacía.
  useEffect(() => {
    if (visible) {
      setPhotos([]);
      setPickError(null);
    }
  }, [visible]);

  const add = async (from: 'camera' | 'gallery') => {
    setPickError(null);
    setPicking(true);
    try {
      const picked = await pickPhoto(from);
      if (picked === 'denied') setPickError(t('ticketDenied'));
      else if (picked === 'big') setPickError(t('ticketTooBig'));
      else if (picked) setPhotos((all) => [...all, { key: `${Date.now()}-${all.length}`, ...picked }]);
    } finally {
      setPicking(false);
    }
  };

  const shownError = pickError ?? error ?? null;

  return (
    <Sheet visible={visible && !picking} title={t('ticketUpload')} onClose={submitting ? () => undefined : onClose}>
      <View className="gap-4">
        <View className="gap-2">
          <Text className="text-sm text-neutral-600 dark:text-neutral-300">{intro}</Text>
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{t('ticketPhotosTip')}</Text>
        </View>

        {photos.length > 0 ? (
          <View className="gap-2">
            {photos.map((photo, index) => (
              <View
                key={photo.key}
                className="flex-row items-center justify-between rounded-xl bg-neutral-100 px-4 py-3 dark:bg-neutral-800">
                <Text className="text-base text-black dark:text-white">{t('ticketPhoto', { n: index + 1 })}</Text>
                <Pressable
                  onPress={() => setPhotos((all) => all.filter((p) => p.key !== photo.key))}
                  disabled={submitting}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('ticketPhotoRemove')}>
                  <X size={20} color={icons.muted} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {photos.length < maxPhotos ? (
          <View className="gap-2">
            <Pressable
              onPress={() => add('camera')}
              disabled={submitting}
              className="items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
              <Text className="text-base font-medium text-black dark:text-white">{t('ticketCamera')}</Text>
            </Pressable>
            <Pressable
              onPress={() => add('gallery')}
              disabled={submitting}
              className="items-center rounded-xl bg-neutral-100 py-3 dark:bg-neutral-800">
              <Text className="text-base font-medium text-black dark:text-white">{t('ticketGallery')}</Text>
            </Pressable>
          </View>
        ) : (
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">
            {t('ticketMaxPhotos', { count: maxPhotos })}
          </Text>
        )}

        {shownError ? <Text className="text-sm text-red-600">{shownError}</Text> : null}

        {photos.length > 0 ? (
          <ActionButton
            label={t('ticketReadPhotos', { count: photos.length })}
            onPress={() => onSubmit(photos)}
            loading={submitting}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
