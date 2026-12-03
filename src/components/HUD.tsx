import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMascot } from '@/hooks/useMascot';
import { Avatar } from '@/components/Avatar';
import { Glass } from '@/components/Glass';
import { levelFromXp } from '@/lib/format';
import { useUserStore } from '@/store/userStore';
import { colors, radius } from '@/theme';

/** Pops when the value changes, so rewards from the Arena or quizzes are visible in the HUD. */
function Stat({ value, children }: { value: number; children: ReactNode }) {
  const scale = useSharedValue(1);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      scale.value = withSequence(withTiming(1.2, { duration: 140 }), withSpring(1, { damping: 7 }));
      prev.current = value;
    }
  }, [value, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Glass style={styles.statPill}>{children}</Glass>
    </Animated.View>
  );
}

/** Top bar: who you are and your level on the left (opens Profile), the daily streak on the right. */
export function HUD() {
  const insets = useSafeAreaInsets();
  const name = useUserStore((s) => s.name);
  const xp = useUserStore((s) => s.xp);
  const { streak } = useMascot();
  const openProfile = () => router.push('/profile');

  return (
    <View style={[styles.row, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={openProfile} style={styles.profileTap} accessibilityRole="button" accessibilityLabel="Profile">
        <Glass style={styles.profile} interactive>
        <Avatar size={30} />
        <View style={styles.who}>
          <Text numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          <Text numberOfLines={1} style={styles.level}>
            Lvl {levelFromXp(xp)}
          </Text>
        </View>
        </Glass>
      </Pressable>

      <View style={styles.stats}>
        <Stat value={streak}>
          <Text style={styles.statText}>🔥 {streak}</Text>
        </Stat>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 8,
    gap: 8,
    backgroundColor: colors.bg,
  },
  profileTap: { flexShrink: 1 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 3,
    paddingRight: 12,
    height: 40,
    borderRadius: radius.pill,
  },
  who: { flexShrink: 1 },
  name: { color: colors.text, fontWeight: '800', fontSize: 13 },
  level: { color: colors.muted, fontWeight: '600', fontSize: 11, marginTop: -1 },
  stats: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  statPill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statText: { color: '#141413', fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
