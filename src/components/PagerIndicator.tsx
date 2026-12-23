import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Glass } from './Glass';
import { useColors } from '@/theme';

const icons = ['chatbubble-ellipses-outline', 'school-outline', 'trophy-outline'] as const;
const selected = ['chatbubble-ellipses', 'school', 'trophy'] as const;
const tabWidth = 86;
const tabHeight = 44;
const gap = 14;

export function useTabInset() {
  return Math.max(10, useSafeAreaInsets().bottom - 5) + tabHeight + gap;
}

/** Feather scrollable content behind the chat header, composer and tabs. */
export const EdgeShade = memo(function EdgeShade({ depth, edge = 'tabs' }: {
  depth: number; edge?: 'tabs' | 'composer' | 'header';
}) {
  const { bg } = useColors();
  const top = edge === 'header';
  const chat = edge !== 'tabs';
  const height = depth + (chat ? 34 : 21);
  return (
    <View pointerEvents="none" style={[styles.shade, { height }, top ? { top: 0 } : { bottom: 0 }]}>
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id="fade" x1="0%" y1={top ? '100%' : '0%'} x2="0%" y2={top ? '0%' : '100%'}>
            <Stop offset="0" stopColor={bg} stopOpacity={0} />
            <Stop offset="16%" stopColor={bg} stopOpacity={0.34} />
            <Stop offset={chat ? '42%' : '34%'} stopColor={bg} stopOpacity={0.86} />
            <Stop offset={chat ? '71%' : '52%'} stopColor={bg} />
            <Stop offset="100%" stopColor={bg} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
});

export function PagerIndicator({
  progress,
  labels,
  onSelect,
  page,
}: {
  progress: SharedValue<number>;
  labels: string[];
  onSelect: (index: number) => void;
  page: number;
}) {
  const c = useColors();
  const inset = useTabInset();
  const reduceMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const [preview, setPreview] = useState(page);
  const [raised, setRaised] = useState(false);
  const position = useSharedValue(0);
  const offset = useSharedValue(0);
  const lift = useSharedValue(0);
  const tracking = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const gesture = useRef({ x: 0, y: 0, active: false, target: page });
  const pan = useMemo(() => {
    const drag = gesture.current;
    const spring = { damping: 22, stiffness: 340 };
    const index = (x: number) => Math.max(-0.18, Math.min(2.18, 1 + (x - width / 2) / tabWidth));
    const choose = (i: number) => {
      tracking.value = 0;
      if (i !== page) void Haptics.selectionAsync();
      onSelect(i);
    };
    const follow = (x: number, y: number) => {
      const pos = index(x);
      const next = Math.round(pos);
      if (!drag.active) {
        drag.active = true;
        setRaised(true);
        tracking.value = 1;
        lift.value = withSpring(1, spring);
        void Haptics.selectionAsync();
      } else if (next !== drag.target) void Haptics.selectionAsync();
      position.value = pos;
      offset.value = Math.min(12, Math.max(-28, y - drag.y));
      drag.target = next;
      setPreview(next);
    };
    const finish = (cancel: boolean) => {
      clearTimeout(timer.current);
      if (!drag.active) {
        if (!cancel) choose(Math.round(index(drag.x)));
        return;
      }
      drag.active = false;
      const destination = cancel ? page : drag.target;
      position.value = withSpring(destination, spring);
      lift.value = withSpring(0, spring);
      offset.value = withSpring(0, spring);
      // Hand control back to the native pager once its transition has caught up.
      tracking.value = withDelay(250, withTiming(0, { duration: 110 }));
      setRaised(false);
      if (!cancel) onSelect(destination);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: ({ nativeEvent }) => {
        drag.x = nativeEvent.pageX;
        drag.y = nativeEvent.pageY;
        timer.current = setTimeout(() => follow(drag.x, drag.y), 145);
      },
      onPanResponderMove: ({ nativeEvent }) => {
        const { pageX, pageY } = nativeEvent;
        if (!drag.active && Math.hypot(pageX - drag.x, pageY - drag.y) < 4) return;
        clearTimeout(timer.current);
        follow(pageX, pageY);
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: () => finish(false),
      onPanResponderTerminate: () => finish(true),
    });
  }, [page, onSelect, width, position, offset, lift, tracking]);

  const indicator = useAnimatedStyle(() => {
    const progressX = reduceMotion ? page : Math.max(0, Math.min(2, progress.value));
    const x = progressX + (position.value - progressX) * tracking.value;
    const amount = reduceMotion ? 0 : lift.value;
    const stretch = Math.abs(Math.sin(Math.PI * x));
    return { transform: [
      { translateX: x * tabWidth },
      { translateY: amount * (offset.value - 42) },
      { scaleX: 1 + 0.11 * amount + (0.2 - 0.14 * amount) * stretch },
      { scaleY: 1 + 0.3 * amount - 0.08 * stretch },
    ] };
  });
  const bubbleIcon = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : lift.value,
    transform: [{ scaleY: 1 - 0.12 * lift.value }],
  }));
  const current = raised ? (reduceMotion ? preview : -1) : page;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: inset - tabHeight - gap }]}>
      <View style={styles.bar} accessibilityRole="tablist" {...pan.panHandlers}>
        <Animated.View pointerEvents="none" style={[styles.indicator, indicator]}>
          <Glass tone="highlight" style={styles.lens}>
            <Animated.View style={bubbleIcon}>
              <Ionicons name={selected[preview]} size={24} color={c.tabActive} />
            </Animated.View>
          </Glass>
        </Animated.View>
        {icons.map((icon, i) => (
          <Pressable
            key={icon}
            accessibilityLabel={labels[i]}
            accessibilityRole="tab"
            accessibilityState={{ selected: page === i }}
            onPress={() => {
              if (page !== i) void Haptics.selectionAsync();
              onSelect(i);
            }}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            <Ionicons name={current === i ? selected[i] : icon} size={24} color={current === i ? c.tabActive : c.tabIcon} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row' },
  tab: { alignItems: 'center', justifyContent: 'center', width: tabWidth, height: tabHeight },
  pressed: { opacity: 0.6, transform: [{ scale: 0.92 }] },
  indicator: { position: 'absolute', left: 10, top: 1, height: tabHeight - 2, width: tabWidth - 20 },
  lens: { flex: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
