import { useColorScheme } from 'react-native';

// Colores de icono según el tema. strong: sobre fondo claro/oscuro normal.
// onDark: sobre un botón oscuro en tema claro (blanco) y claro en tema oscuro (casi negro).
export function useIconColors() {
  const dark = useColorScheme() === 'dark';

  return {
    strong: dark ? '#ffffff' : '#000000',
    muted: dark ? '#a3a3a3' : '#737373',
    onButton: dark ? '#171717' : '#ffffff',
  };
}
