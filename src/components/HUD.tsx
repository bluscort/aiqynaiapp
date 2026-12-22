import { Glass, GlassPressable } from '@/components/Glass';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMascot } from '@/hooks/useMascot';
import { Avatar } from '@/components/Avatar';
import { RewardCount } from '@/components/RewardCount';
import { useT } from '@/i18n';
import { levelFromXp, XP_PER_LEVEL } from '@/lib/progression';
import { useUserStore } from '@/store/userStore';
import { radius, themed, useColors } from '@/theme';

/** Pops when the value changes, so rewards from the Arena or quizzes are visible in the HUD. */
function Stat({ value, kind, onPress }: { value: number; onPress?: () => void; kind: 'streak' | 'stars' }) {
  const scale = useSharedValue(1);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      scale.value = withSequence(withTiming(1.2, { duration: 140 }), withSpring(1, { damping: 7 }));
      prev.current = value;
    }
  }, [value, scale]);
  const styles = useStyles();
  const t = useT();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      {onPress ? (
        <GlassPressable onPress={onPress} style={styles.statPill} accessibilityLabel={t('shopPacks') + ' · ' + value}>
          <RewardCount kind={kind} value={value} />
        </GlassPressable>
      ) : (
        <Glass style={styles.statPill}>
          <RewardCount kind={kind} value={value} />
        </Glass>
      )}
    </Animated.View>
  );
}

/** Top bar: who you are and your level on the left (opens Profile), the daily streak on the right. */
export function HUD() {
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
    <View style={[styles.row, { paddingTop: insets.top + 8 }]}>
      <GlassPressable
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
      </GlassPressable>

      <View style={styles.stats}>
        <Stat kind="stars" value={coins} onPress={() => router.push('/shop?tab=stars')} />
        <Stat kind="streak" value={streak} />
      </View>
    </View>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingBottom: 8,
      gap: 8,
    },
    profileTap: { flexShrink: 1, borderRadius: 23 },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 7,
      paddingRight: 12,
      height: 44,
      borderRadius: radius.pill,
    },
    levelRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
    xp: { width: 42, height: 6, borderRadius: 4, overflow: 'hidden', backgroundColor: c.surface2 },
    who: { flexShrink: 1 },
    name: { color: c.text, fontWeight: '600', fontSize: 13 },
    level: { color: c.muted, fontWeight: '600', fontSize: 11, marginTop: -1 },
    stats: { marginLeft: 'auto', flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
    statPill: {
      height: 40,
      paddingHorizontal: 12,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }),
);
