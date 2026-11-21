import { useState } from 'react';

export type ProductCategory = 'food' | 'non_food';

// Lo que devuelve el servidor al interpretar un dictado.
export type VoiceProduct = {
  name: string;
  locationId: string | null;
  category: ProductCategory | null;
  emoji: string | null;
  shelfLifeDays: number | null;
  openedShelfLifeDays: number | null;
};

// Texto de un campo numérico → días válidos, o undefined si está vacío.
function toDays(value: string): number | undefined {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

// Estado del formulario de nuevo producto. Los campos obligatorios empiezan sin elegir.
export function useProductForm() {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState<string | null>(null);
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [shelfLife, setShelfLife] = useState('');
  const [openedLife, setOpenedLife] = useState('');

  // Lo no comestible no tiene duración: al elegirlo se vacían los días.
  function chooseCategory(value: ProductCategory) {
    setCategory(value);
    if (value === 'non_food') {
      setShelfLife('');
      setOpenedLife('');
    }
  }

  // Sustituye los campos por lo dictado. La ubicación y la categoría solo cambian si se dijeron.
  function applyVoice(result: VoiceProduct) {
    setName(result.name);
    if (result.locationId) setLocationId(result.locationId);
    if (result.category) setCategory(result.category);
    setEmoji(result.emoji);
    setShelfLife(result.shelfLifeDays ? String(result.shelfLifeDays) : '');
    setOpenedLife(result.openedShelfLifeDays ? String(result.openedShelfLifeDays) : '');
  }

  function reset() {
    setName('');
    setEmoji(null);
    setCategory(null);
    setLocationId(null);
    setShelfLife('');
    setOpenedLife('');
  }

  const trimmedName = name.trim();
  const dirty =
    trimmedName.length > 0 ||
    emoji !== null ||
    category !== null ||
    locationId !== null ||
    shelfLife !== '' ||
    openedLife !== '';

  // Datos listos para enviar, o null si falta algún campo obligatorio.
  function toPayload() {
    if (trimmedName.length === 0 || !category || !locationId) return null;
    const food = category === 'food';
    return {
      name: trimmedName,
      defaultLocationId: locationId,
      category,
      emoji: emoji ?? undefined,
      shelfLifeDays: food ? toDays(shelfLife) : undefined,
      openedShelfLifeDays: food ? toDays(openedLife) : undefined,
    };
  }

  return {
    name,
    setName,
    emoji,
    setEmoji,
    category,
    chooseCategory,
    locationId,
    setLocationId,
    shelfLife,
    setShelfLife,
    openedLife,
    setOpenedLife,
    applyVoice,
    reset,
    dirty,
    isComplete: toPayload() !== null,
    toPayload,
  };
}
