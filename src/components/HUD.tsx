import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMascot } from '@/hooks/useMascot';
import { Avatar } from '@/components/Avatar';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '@/i18n';
import { levelFromXp, XP_PER_LEVEL } from '@/lib/progression';
import { useUserStore } from '@/store/userStore';
import { radius, themed, useColors } from '@/theme';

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
  const styles = useStyles();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <View style={styles.statPill}>{children}</View>
    </Animated.View>
  );
}

/** Top bar: who you are and your level on the left (opens Profile), the daily streak on the right. */
export function HUD({ sky }: { sky?: string }) {
  const c = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const name = useUserStore((s) => s.name);
  const t = useT();
  const coins = useUserStore((s) => s.coins);
  const xp = useUserStore((s) => s.xp);
  const { streak } = useMascot();
  const openProfile = () => router.push('/profile');

  return (
    <View style={[styles.row, { paddingTop: insets.top + 8, backgroundColor: sky ?? c.bg }]}>
      <Pressable
        onPress={openProfile}
        style={styles.profileTap}
        accessibilityRole="button"
        accessibilityLabel={t('profileTitle')}
      >
        <View style={styles.profile}>
          <Avatar size={30} />
          <View style={styles.who}>
            <Text numberOfLines={1} style={styles.name}>
              {name}
            </Text>
            <View style={styles.levelRow}>
              <Text style={styles.level}>Lv. {levelFromXp(xp)}</Text>
              <View style={styles.xp}>
                <View
                  style={{ backgroundColor: c.accent, width: `${((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100}%`, height: '100%' }}
                />
              </View>
            </View>
          </View>
        </View>
      </Pressable>

      <View style={styles.stats}>
        <Stat value={coins}>
          <View style={styles.coin}>
            <Ionicons name="star" size={11} color="#AC641F" />
          </View>
          <Text style={styles.statText}>{coins}</Text>
        </Stat>
        <Stat value={streak}>
          <Ionicons name="flame" size={19} color="#EB6741" />
          <Text style={styles.statText}>{streak}</Text>
        </Stat>
      </View>
    </View>
  );
}

const useStyles = themed((c) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 8,
    gap: 8,
  },
  profileTap: { flexShrink: 1 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.borderStrong,
    borderBottomWidth: 3,
    paddingLeft: 4,
    paddingRight: 12,
    height: 44,
    borderRadius: radius.pill,
  },
  levelRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  xp: { width: 42, height: 6, borderRadius: 4, overflow: 'hidden', backgroundColor: c.surface2 },
  coin: {
    height: 18,
    width: 18,
    borderRadius: 10,
    backgroundColor: c.tint,
    borderWidth: 1.7,
    borderColor: '#CA7F26',
    alignItems: 'center',
    justifyContent: 'center',
  },
  who: { flexShrink: 1 },
  name: { color: c.text, fontWeight: '800', fontSize: 13 },
  level: { color: c.muted, fontWeight: '600', fontSize: 11, marginTop: -1 },
  stats: { marginLeft: 'auto', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  statPill: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.borderStrong,
    borderBottomWidth: 3,
    height: 36,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statText: { color: c.text, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
}));
