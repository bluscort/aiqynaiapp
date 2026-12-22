import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';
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

/** Feather the content behind the controls, leaving the top of the glass transparent. */
export const BottomShade = memo(function BottomShade({ depth, composer = false }: { depth: number; composer?: boolean }) {
  const { bg } = useColors();
  const height = depth + (composer ? 34 : 21);
  return (
    <View pointerEvents="none" style={[styles.shade, { height }]}>
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id="fade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={bg} stopOpacity={0} />
            <Stop offset="16%" stopColor={bg} stopOpacity={0.34} />
            <Stop offset={composer ? '42%' : '34%'} stopColor={bg} stopOpacity={0.86} />
            <Stop offset={composer ? '71%' : '52%'} stopColor={bg} />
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
  const indicator = useAnimatedStyle(() => {
    const x = reduceMotion ? page : Math.max(0, Math.min(2, progress.value));
    const stretch = Math.abs(Math.sin(Math.PI * x));
    return { transform: [{ translateX: x * tabWidth }, { scaleX: 1 + 0.24 * stretch }, { scaleY: 1 - 0.08 * stretch }] };
  });
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: inset - tabHeight - gap }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        <Animated.View pointerEvents="none" style={[styles.indicator, indicator]}>
          <Glass tone="highlight" style={styles.lens} />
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
            <Ionicons name={page === i ? selected[i] : icon} size={24} color={page === i ? c.tabActive : c.tabIcon} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row' },
  tab: { alignItems: 'center', justifyContent: 'center', width: tabWidth, height: tabHeight },
  pressed: { opacity: 0.6, transform: [{ scale: 0.92 }] },
  indicator: { position: 'absolute', left: 10, top: 1, height: tabHeight - 2, width: tabWidth - 20 },
  lens: { flex: 1, borderRadius: 22 },
});
