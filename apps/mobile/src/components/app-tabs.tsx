import { Tabs } from 'expo-router';
import { House, ListChecks, Package, Settings, Store, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { useShoppingStatus } from '@/features/shopping/use-shopping-status';

const ICON_SIZE = 24;
const BAR_HEIGHT = 52;

// La pestaña activa se distingue por el color: se pinta más fuerte (blanco en oscuro, negro en claro)
// y las demás, en un gris más apagado.
const INACTIVE_COLOR = { light: '#9ca3af', dark: '#6b7280' } as const;

type Dot = 'green' | 'blue' | null;

// Un puntito en la esquina del icono avisa de algo pendiente sin ocupar sitio.
function TabIcon({ Icon, focused, dot = null }: { Icon: LucideIcon; focused: boolean; dot?: Dot }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const color = focused ? Colors[scheme].text : INACTIVE_COLOR[scheme];

  return (
    <View>
      <Icon size={ICON_SIZE} color={color} strokeWidth={2} />
      {dot ? (
        <View
          className={`absolute -right-1 -top-0.5 h-2 w-2 rounded-full ${
            dot === 'green' ? 'bg-green-500' : 'bg-blue-500'
          }`}
        />
      ) : null}
    </View>
  );
}

export default function AppTabs() {
  const { t } = useTranslation();
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  // Verde si hay alguna compra en marcha; si no, azul si queda alguna por ordenar.
  const { shopping, toSort } = useShoppingStatus();
  const shoppingDot: Dot = shopping.length > 0 ? 'green' : toSort.length > 0 ? 'blue' : null;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        // Botón de pestaña sin el resplandor de pulsación del sistema.
        tabBarButton: (props) => (
          <Pressable
            onPress={props.onPress}
            onLongPress={props.onLongPress}
            accessibilityRole="button"
            accessibilityState={props.accessibilityState}
            accessibilityLabel={props.accessibilityLabel}
            testID={props.testID}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {props.children}
          </Pressable>
        ),
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopWidth: 0,
          elevation: 0,
          height: BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          tabBarAccessibilityLabel: t('nav.tabs.home'),
          tabBarIcon: ({ focused }) => <TabIcon Icon={House} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          tabBarAccessibilityLabel: t('nav.tabs.inventory'),
          tabBarIcon: ({ focused }) => <TabIcon Icon={Package} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="stores"
        options={{
          tabBarAccessibilityLabel: t('nav.tabs.stores'),
          tabBarIcon: ({ focused }) => <TabIcon Icon={Store} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="shopping"
        options={{
          tabBarAccessibilityLabel: t('nav.tabs.shopping'),
          tabBarIcon: ({ focused }) => <TabIcon Icon={ListChecks} focused={focused} dot={shoppingDot} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          tabBarAccessibilityLabel: t('nav.tabs.settings'),
          tabBarIcon: ({ focused }) => <TabIcon Icon={Settings} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
