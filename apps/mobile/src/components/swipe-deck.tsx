import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export const CARD_HEIGHT = 112;

// Cuánto hay que arrastrar para que cuente, y hasta dónde sale volando al soltar.
const THRESHOLD = 110;
const FLY_OUT = 520;
const SPRING = { damping: 18, stiffness: 180 } as const;

export type SwipeDirection = 'left' | 'right';

type Props = {
  children: ReactNode;
  // La carta de debajo, para que se vea que hay más. No se puede arrastrar.
  behind?: ReactNode;
  // Con false la carta se arrastra igual pero siempre vuelve al centro (p. ej. sin nada que decidir).
  enabled: boolean;
  onDecide: (direction: SwipeDirection) => void;
  leftHint: string;
  rightHint: string;
};

function CardFrame({ children }: { children: ReactNode }) {
  return (
    <View
      style={{ height: CARD_HEIGHT }}
      className="justify-center rounded-2xl border border-neutral-200 bg-white px-4 dark:border-neutral-700 dark:bg-neutral-800">
      {children}
    </View>
  );
}

function Hint({ label, side }: { label: string; side: 'left' | 'right' }) {
  return (
    <View
      className={`rounded-full px-3 py-1 ${side === 'left' ? 'bg-neutral-900 dark:bg-white' : 'bg-neutral-200 dark:bg-neutral-600'}`}>
      <Text
        className={`text-xs font-semibold ${side === 'left' ? 'text-white dark:text-neutral-900' : 'text-neutral-700 dark:text-white'}`}>
        {label}
      </Text>
    </View>
  );
}

// Baraja de cartas estilo Tinder: la de arriba se arrastra y, al pasar de cierta distancia,
// sale volando hacia ese lado y se decide. Si no llega, vuelve al centro.
export function SwipeDeck({ children, behind, enabled, onDecide, leftHint, rightHint }: Props) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const active = useSharedValue(enabled);

  useEffect(() => {
    active.value = enabled;
  }, [enabled, active]);

  // El gesto se crea una vez, así que lee la última versión del callback por referencia.
  const latest = useRef(onDecide);
  latest.current = onDecide;

  const commit = (direction: SwipeDirection) => {
    latest.current(direction);
    x.value = 0;
    y.value = 0;
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onBegin(() => {
      startX.value = x.value;
      startY.value = y.value;
    })
    .onUpdate((event) => {
      x.value = startX.value + event.translationX;
      // El movimiento vertical acompaña, pero amortiguado: el gesto es de lado.
      y.value = startY.value + event.translationY * 0.35;
    })
    .onEnd(() => {
      if (!active.value || Math.abs(x.value) < THRESHOLD) {
        x.value = withSpring(0, SPRING);
        y.value = withSpring(0, SPRING);
        return;
      }
      const direction: SwipeDirection = x.value < 0 ? 'left' : 'right';
      x.value = withTiming(direction === 'left' ? -FLY_OUT : FLY_OUT, { duration: 220 }, (finished) => {
        if (finished) runOnJS(commit)(direction);
      });
    });

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${interpolate(x.value, [-240, 0, 240], [-9, 0, 9], Extrapolation.CLAMP)}deg` },
    ],
  }));

  const leftStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-THRESHOLD, -20], [1, 0], Extrapolation.CLAMP),
  }));

  const rightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [20, THRESHOLD], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <View className="mx-6" style={{ height: CARD_HEIGHT }}>
      {behind ? (
        <View
          style={{ position: 'absolute', left: 0, right: 0, top: 8, transform: [{ scale: 0.95 }], opacity: 0.5 }}>
          <CardFrame>{behind}</CardFrame>
        </View>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={frontStyle}>
          <CardFrame>{children}</CardFrame>

          <Animated.View style={[{ position: 'absolute', top: 10, left: 12 }, leftStyle]} pointerEvents="none">
            <Hint label={leftHint} side="left" />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', top: 10, right: 12 }, rightStyle]} pointerEvents="none">
            <Hint label={rightHint} side="right" />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
