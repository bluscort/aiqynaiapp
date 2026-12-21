import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from './Glass';
import { useColors } from '@/theme';

const icons = ['chatbubble-ellipses-outline', 'school-outline', 'trophy-outline'] as const;
const selected = ['chatbubble-ellipses', 'school', 'trophy'] as const;
const tabWidth = 74;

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
  const insets = useSafeAreaInsets();
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: progress.value * tabWidth }] }));
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Glass style={styles.bar} accessibilityRole="tablist">
        <Animated.View style={[styles.indicator, { backgroundColor: c.tint }, indicator]} />
        {icons.map((icon, i) => (
          <Pressable
            key={icon}
            accessibilityLabel={labels[i]}
            accessibilityRole="tab"
            accessibilityState={{ selected: page === i }}
            onPress={() => onSelect(i)}
            style={({ pressed }) => [styles.tab, pressed && { opacity: 0.55 }]}
          >
            <Ionicons name={page === i ? selected[i] : icon} size={23} color={page === i ? c.text : c.muted} />
          </Pressable>
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingTop: 6 },
  bar: { flexDirection: 'row', padding: 5, borderRadius: 30 },
  tab: { alignItems: 'center', justifyContent: 'center', width: tabWidth, height: 44 },
  indicator: { position: 'absolute', top: 5, left: 5, height: 44, width: tabWidth, borderRadius: 22 },
});
