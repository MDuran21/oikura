import { useState } from 'react';
import { Button, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

type Picked = { uri: string; name?: string | null; mimeType?: string; size?: number; width?: number; height?: number };

export default function TicketTest() {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [error, setError] = useState('');

  const fromCamera = async () => {
    setError('');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError('Permiso de cámara denegado');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: true });
    if (!res.canceled) {
      const a = res.assets[0];
      setPicked({ uri: a.uri, name: a.fileName, mimeType: a.mimeType, size: a.fileSize, width: a.width, height: a.height });
    }
  };

  const fromGallery = async () => {
    setError('');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: true });
    if (!res.canceled) {
      const a = res.assets[0];
      setPicked({ uri: a.uri, name: a.fileName, mimeType: a.mimeType, size: a.fileSize, width: a.width, height: a.height });
    }
  };

  const fromPdf = async () => {
    setError('');
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf'],
      copyToCacheDirectory: true,
    });
    if (!res.canceled) {
      const a = res.assets[0];
      setPicked({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size });
    }
  };

  const isImage = picked?.mimeType?.startsWith('image/');

  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, padding: 24, gap: 12 }}>
        <ThemedText type="subtitle">Prueba de ticket</ThemedText>
        <Button title="Hacer foto" onPress={fromCamera} />
        <Button title="Elegir de la galería" onPress={fromGallery} />
        <Button title="Elegir un PDF" onPress={fromPdf} />
        <ScrollView>
          {picked ? (
            <View style={{ gap: 8, marginTop: 8 }}>
              <ThemedText>Nombre: {picked.name ?? '(sin nombre)'}</ThemedText>
              <ThemedText>Tipo: {picked.mimeType ?? '(desconocido)'}</ThemedText>
              <ThemedText>
                Tamaño: {picked.size ? Math.round(picked.size / 1024) + ' KB' : '(desconocido)'}
                {picked.width ? <ThemedText>Píxeles: {picked.width} × {picked.height}</ThemedText> : null}
              </ThemedText>
              {isImage ? (
                <Image
                  source={{ uri: picked.uri }}
                  style={{ width: '100%', height: 400 }}
                  contentFit="contain"
                />
              ) : null}
            </View>
          ) : null}
          {error ? <Text style={{ color: 'red', marginTop: 16 }}>{error}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}