import { CircleHelp, CircleX, Link, PackagePlus } from 'lucide-react-native';
import { useColorScheme } from 'react-native';

// Cómo va a acabar cada línea del ticket: con su icono y su color.
// linked: asociada a algo · maybe: propuesta dudosa sin confirmar · new: producto nuevo · ignore: se descarta.
export const OUTCOME = {
  linked: { Icon: Link, light: '#16a34a', dark: '#4ade80', text: 'text-green-700 dark:text-green-400' },
  maybe: { Icon: CircleHelp, light: '#d97706', dark: '#fbbf24', text: 'text-amber-600 dark:text-amber-400' },
  new: { Icon: PackagePlus, light: '#0284c7', dark: '#38bdf8', text: 'text-sky-700 dark:text-sky-400' },
  ignore: { Icon: CircleX, light: '#dc2626', dark: '#f87171', text: 'text-red-600 dark:text-red-400' },
} as const;
export type OutcomeKind = keyof typeof OUTCOME;

export function OutcomeIcon({ kind, size = 16 }: { kind: OutcomeKind; size?: number }) {
  const dark = useColorScheme() === 'dark';
  const { Icon, light, dark: darkColor } = OUTCOME[kind];
  return <Icon size={size} color={dark ? darkColor : light} />;
}
