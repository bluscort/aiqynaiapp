import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { themed, useColors } from '@/theme';

function Tab({
  index,
  progress,
  label,
  onPress,
}: {
  index: number;
  progress: SharedValue<number>;
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  const styles = useStyles();
  const bgStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(progress.value - index));
    return { opacity: interpolate(d, [0, 1], [1, 0]) };
  });
  const textStyle = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(progress.value - index));
    return { color: interpolateColor(d, [0, 1], [c.text, c.muted]) };
  });
  return (
    <Pressable onPress={onPress} style={styles.tab} accessibilityRole="tab" accessibilityLabel={label}>
      <Animated.View style={[styles.tabActiveBg, bgStyle]} />
      <Ionicons name={(['chatbubbles', 'school', 'trophy'] as const)[index]} size={17} color={c.borderStrong} />
      <Animated.Text numberOfLines={1} style={[styles.tabText, textStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

export function PagerIndicator({
  ground,
  progress,
  labels,
  onSelect,
}: {
  ground?: string;
  progress: SharedValue<number>;
  labels: string[];
  onSelect: (index: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const c = useColors();
  const styles = useStyles();
  return (
    <View style={[styles.wrap, { backgroundColor: ground ?? c.bg, paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.bar}>
        {labels.map((label, i) => (
          <Tab key={label} index={i} progress={progress} label={label} onPress={() => onSelect(i)} />
        ))}
      </View>
    </View>
  );
}

const useStyles = themed((c) => StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 6, paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    padding: 4,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: c.borderStrong,
    gap: 4,
    borderRadius: 999,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tabActiveBg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
    backgroundColor: c.tint,
  },
  tabText: { flexShrink: 1, fontSize: 13, fontWeight: '800' },
}));
