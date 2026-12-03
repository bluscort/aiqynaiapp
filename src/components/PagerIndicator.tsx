import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, LIQUID_GLASS } from '@/components/Glass';
import { colors } from '@/theme';

function Tab({ index, progress, label, onPress }: { index: number; progress: SharedValue<number>; label: string; onPress: () => void }) {
  const bgStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(progress.value - index));
    return { opacity: interpolate(d, [0, 1], [1, 0]) };
  });
  const textStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(progress.value - index));
    return { color: interpolateColor(d, [0, 1], [colors.text, colors.muted]) };
  });
  return (
    <Pressable onPress={onPress} style={styles.tab} accessibilityRole="tab" accessibilityLabel={label}>
      <Animated.View style={[styles.tabActiveBg, bgStyle]} />
      <Animated.Text numberOfLines={1} style={[styles.tabText, textStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

/** Flat bottom tab bar: white pill, light borders, charcoal active label; follows the finger while swiping. */
export function PagerIndicator({
  progress,
  labels,
  onSelect,
}: {
  progress: SharedValue<number>;
  labels: string[];
  onSelect: (index: number) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <Glass style={styles.bar} fallbackStyle={styles.barFallback}>
        {labels.map((label, i) => (
          <Tab key={label} index={i} progress={progress} label={label} onPress={() => onSelect(i)} />
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 6, paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    padding: 4,
    gap: 4,
    borderRadius: 999,
  },
  barFallback: { borderBottomWidth: 4, borderBottomColor: colors.borderStrong },
  tab: { flex: 1, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // On glass the selected tab is a soft milky lens; on the solid bar it is the old light-grey pill.
  tabActiveBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
    backgroundColor: LIQUID_GLASS ? 'rgba(255,255,255,0.55)' : colors.surface2,
  },
  tabText: { fontSize: 13, fontWeight: '800' },
});
