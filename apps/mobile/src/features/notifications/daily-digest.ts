import * as Notifications from 'expo-notifications';

import { toStockEntry } from '@/features/inventory/use-stock-entries';
import i18n from '@/i18n';
import { getDailyDigest } from '@/lib/digest-preference';
import { daysUntil } from '@/lib/expiry';
import { configureNotifications } from '@/lib/notifications';
import { queryClient } from '@/lib/query-client';
import { trpc } from '@/lib/trpc';

// Aviso diario de caducidades. No hay servidor que lo mande: como las fechas se saben de antemano, se
// programan en el móvil los avisos de los próximos días, cada uno con su texto ya calculado. Se
// rehacen al abrir la app y al dejarla (así recogen lo que hayas cambiado). Después del MVP: push
// desde el servidor, para que lo que cambie otra persona del hogar también se tenga en cuenta.

const DAYS_AHEAD = 7;
const HOUR = 9;
// SOLO PARA PROBAR: con una hora 'HH:MM', el aviso de hoy sale a esa hora en vez de a las 9:00.
// Déjalo en null antes de hacer commit (y en producción no se usa nunca).
const TEST_AT: string | null = null;
// Lo que caduca en estos días (sin contar hoy y mañana) se avisa como "en los próximos días".
const SOON_DAYS = 5;
const MAX_NAMES = 3;
const PLAYFUL_MESSAGES = 5;
const CHANNEL = 'daily';
const ID_PREFIX = 'daily-digest-';
export const DIGEST_KIND = 'daily-digest';

type Item = { name: string; emoji: string | null; expiresAt: Date };
type Message = { title: string; body: string };

const t = (key: string, options: Record<string, unknown> = {}) => i18n.t(key, { ns: 'home', ...options });

const namesOf = (items: Item[]) => {
  const shown = items
    .slice(0, MAX_NAMES)
    .map((i) => i.name)
    .join(', ');
  return items.length > MAX_NAMES ? `${shown}…` : shown;
};

// Días desde una fecha fija: sirve para alternar y rotar los mensajes de un día a otro.
const dayNumber = (day: Date) => Math.floor(new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() / 86_400_000);

// Lo que dice el aviso de un día. null: ese día no se avisa.
function messageFor(day: Date, items: Item[], force = false): Message | null {
  const dated = items.map((i) => ({ ...i, days: daysUntil(i.expiresAt, day) }));
  const expired = dated.filter((i) => i.days < 0).length;
  const alsoExpired = expired > 0 ? ` ${t('digest.alsoExpired', { count: expired })}` : '';

  const today = dated.filter((i) => i.days === 0);
  const [firstToday] = today;
  if (firstToday) {
    return today.length === 1
      ? { title: t('digest.todayOne', { name: firstToday.name, emoji: firstToday.emoji ?? '⏰' }), body: t('digest.todayOneBody') + alsoExpired }
      : { title: t('digest.todayMany', { count: today.length }), body: t('digest.todayManyBody', { names: namesOf(today) }) + alsoExpired };
  }

  const tomorrow = dated.filter((i) => i.days === 1);
  const [firstTomorrow] = tomorrow;
  if (firstTomorrow) {
    return tomorrow.length === 1
      ? { title: t('digest.tomorrowOne', { name: firstTomorrow.name, emoji: firstTomorrow.emoji ?? '⏳' }), body: t('digest.tomorrowOneBody') + alsoExpired }
      : { title: t('digest.tomorrowMany', { count: tomorrow.length }), body: t('digest.tomorrowManyBody', { names: namesOf(tomorrow) }) + alsoExpired };
  }

  const soon = dated.filter((i) => i.days >= 2 && i.days <= SOON_DAYS).sort((a, b) => a.days - b.days);
  const [firstSoon] = soon;
  if (firstSoon) {
    return {
      title: t('digest.soon', { count: soon.length }),
      body: t('digest.soonBody', { name: firstSoon.name, count: firstSoon.days }) + alsoExpired,
    };
  }

  // Nada a la vista: solo un día de cada dos, para no cansar.
  const n = dayNumber(day);
  if (n % 2 !== 0 && !force) return null;
  if (expired > 0) return { title: t('digest.expiredOnly', { count: expired }), body: t('digest.expiredOnlyBody') };
  const pick = n % PLAYFUL_MESSAGES;
  return { title: t(`digest.playful${pick}Title`), body: t(`digest.playful${pick}Body`) };
}

async function cancelScheduled() {
  await Promise.all(
    Array.from({ length: DAYS_AHEAD }, (_, i) =>
      Notifications.cancelScheduledNotificationAsync(`${ID_PREFIX}${i}`).catch(() => undefined),
    ),
  );
}

// Pide permiso para mandar avisos. 'blocked': el usuario lo denegó y el sistema ya no deja volver a
// preguntar (solo se puede dar desde los ajustes del móvil).
export async function askNotificationPermission(): Promise<'granted' | 'denied' | 'blocked'> {
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (permission.granted) return 'granted';
  return permission.canAskAgain ? 'denied' : 'blocked';
}

async function run() {
  if (!getDailyDigest()) {
    await cancelScheduled();
    return;
  }

  // El permiso se pide al activarlo en Ajustes; aquí solo se comprueba (pudo quitarse desde el móvil).
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;

  // Lo que hay en casa (de la caché si es reciente). Si no se puede saber, se dejan los avisos que había.
  let rows;
  try {
    rows = await queryClient.fetchQuery({ ...trpc.stock.list.queryOptions(), staleTime: 60_000 });
  } catch {
    return;
  }
  const items: Item[] = rows.map(toStockEntry).flatMap((e) =>
    e.frozenAt === null && e.expiresAt !== null ? [{ name: e.name, emoji: e.emoji ?? null, expiresAt: e.expiresAt }] : [],
  );

  configureNotifications();
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('digest.channel'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await cancelScheduled();

  const now = new Date();
  const planned: string[] = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const [testHour, testMinute] = (TEST_AT ?? '').split(':').map(Number);
    const testing = __DEV__ && TEST_AT !== null && i === 0;
    const day = testing
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), testHour, testMinute, 0)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, HOUR, 0, 0);
    if (day <= now) continue;
    const message = messageFor(day, items, testing);
    if (!message) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${ID_PREFIX}${i}`,
      content: { title: message.title, body: message.body, data: { kind: DIGEST_KIND } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: day, channelId: CHANNEL },
    });
    planned.push(`${day.toLocaleString()} → ${message.title}`);
  }
  // Para comprobarlo en desarrollo sin esperar a las 9:00: qué ha quedado programado.
  if (__DEV__) console.log('[digest]', planned.length > 0 ? planned.join(' | ') : 'nada programado');
}

// Sin sesión no deben quedar avisos con el inventario de nadie.
export function cancelDailyDigest() {
  return cancelScheduled();
}

// Rehace los avisos de los próximos días. Si ya se están rehaciendo, se repite al terminar (por si algo
// cambió entretanto, p. ej. se acaba de activar en Ajustes), sin lanzar dos a la vez.
let running: Promise<void> | null = null;
let again = false;
export function refreshDailyDigest(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = run()
    .catch(() => undefined)
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        void refreshDailyDigest();
      }
    });
  return running;
}
