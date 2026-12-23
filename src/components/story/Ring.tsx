import { memo, useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import type { Fighter } from '@/lib/duel';
import type { WeaponId } from '@/lib/wardrobe';
import { Izyumchik } from '../izyumchik';
import { journeyFromXp } from '@/lib/progression';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';
import { Landscape } from './Landscape';

function Corner({
  side,
  opponentWeapon,
  winner,
  time,
  size,
  gap,
}: {
  side: Fighter;
  opponentWeapon?: WeaponId;
  winner: Fighter | null;
  time: SharedValue<number>;
  size: number;
  gap: number;
}) {
  const direction = side === 'user' ? 1 : -1;
  const attack = side === winner;
  const strike = useDerivedValue(() => {
    if (!winner) return 0;
    return attack
      ? interpolate(time.value, [0, 0.13, 0.25, 0.33, 0.61, 1], [0, -0.16, 1, 0.96, 0, 0])
      : interpolate(time.value, [0, 0.25, 0.34, 0.56, 0.66, 0.83, 1], [0, 0, -1, -0.26, -0.41, 0.08, 0]);
  });
  const move = useAnimatedStyle(() => {
    const hit = strike.value;
    const distance = attack ? gap - size * 0.82 : size * 0.21;
    return {
      zIndex: attack ? 2 : 1,
      transform: [
        { translateX: direction * (hit * distance - gap / 2) },
        { translateY: -Math.abs(hit) * size * (attack ? 0.07 : 0.17) },
        { rotate: `${direction * hit * (attack ? 9 : 32)}deg` },
        { scaleX: direction },
      ],
    };
  });
  const styles = useStyles();
  return (
    <Animated.View style={[styles.corner, move]}>
      <Izyumchik mood="happy" fighter={opponentWeapon ? 'user' : side}
        outfit={opponentWeapon ? { weapons: opponentWeapon } : undefined} size={size} strike={strike} />
    </Animated.View>
  );
}

export const Ring = memo(function Ring({ winner = null, lobby = false, opponentWeapon }: {
  winner?: Fighter | null; lobby?: boolean; opponentWeapon?: WeaponId;
}) {
  const { width, height } = useWindowDimensions();
  const styles = useStyles();
  const c = useColors();
  const journey = journeyFromXp(useUserStore((s) => s.xp));
  const arenaHeight = Math.min(width * 0.61, Math.max(120, height * (lobby ? 0.29 : height < 740 ? 0.2 : 0.25)));
  const size = Math.min(width * 0.4, arenaHeight * 0.75);
  const burstSize = size * 0.34;
  const gap = width * 0.42;
  const still = useReducedMotion();
  const time = useSharedValue(0);
  const direction = winner === 'user' ? 1 : -1;
  useEffect(() => {
    time.value = 0;
    if (winner && !still) time.value = withTiming(1, { duration: 1070, easing: Easing.linear });
    return () => cancelAnimation(time);
  }, [time, winner, still]);
  const burst = useAnimatedStyle(() => ({
    opacity: interpolate(time.value, [0, 0.23, 0.26, 0.42, 0.61, 1], [0, 0, 1, 1, 0, 0]),
    transform: [
      { translateX: direction * (gap / 2 - size * 0.14) },
      { scale: interpolate(time.value, [0, 0.24, 0.33, 0.59, 1], [0, 0.1, 1.25, 0.72, 0.72]) },
      { rotate: `${time.value * 85}deg` },
    ],
  }));
  const reward = useAnimatedStyle(() => ({
    opacity: still ? 1 : interpolate(time.value, [0, 0.25, 0.32, 0.82, 1], [0, 0, 1, 1, 0]),
    transform: [{ translateY: still ? 0 : (0.5 - time.value) * 48 }, { translateX: -direction * gap * 0.48 }],
  }));

  return (
    <View style={[styles.scene, { height: arenaHeight }]} pointerEvents="none">
      <Landscape id={journey.current.id} stage={journey.stage} arena />
      <View style={styles.plinth} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 210" preserveAspectRatio="none">
        <Ellipse cx="200" cy="176" rx="168" ry="22" stroke={c.borderStrong} strokeWidth="1.2" fill="none" />
        <Ellipse cx="200" cy="175" rx="153" ry="17" fill="none" stroke={c.borderStrong} strokeWidth="1" strokeDasharray="6 5" />
        <Path d="M200 158 V193" stroke={c.borderStrong} strokeWidth="1" strokeDasharray="4 4" />
        {[116, 284].map((cx) => (
          <Ellipse key={cx} cx={cx} cy="177" rx="39" ry="6" fill={c.tint} />
        ))}
      </Svg>
      <Corner side="user" winner={winner} time={time} size={size} gap={gap} />
      <Corner side="bot" opponentWeapon={opponentWeapon} winner={winner} time={time} size={size} gap={gap} />
      {winner && (
        <>
          <Animated.View style={[styles.burst, { top: arenaHeight * 0.47 - burstSize / 2 }, burst]}>
            <Svg width={burstSize} height={burstSize} viewBox="0 0 72 72">
              <Path
                d="M34 2L41 20 60 9 53 27 71 35 52 41 63 60 42 53 35 70 27 51 7 62 18 41 1 32 21 26 11 9 30 20Z"
                fill={c.surface2}
                stroke={c.line}
                strokeWidth="2.5"
              />
              <Path d="M36 18L42 31 54 37 40 42 34 54 29 40 18 34 31 30Z" fill={c.text} />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.reward, reward]}>
            <View style={styles.gain}>
              <Text style={styles.point}>+1</Text>
            </View>
          </Animated.View>
        </>
      )}
    </View>
  );
});

const useStyles = themed((c) =>
  StyleSheet.create({
    scene: { alignItems: 'center', overflow: 'hidden' },
    plinth: {
      backgroundColor: c.surface,
      position: 'absolute',
      width: '84%',
      height: '21%',
      bottom: '5.7%',
      borderRadius: 80,
      transform: [{ scaleY: 0.98 }],
    },
    corner: { position: 'absolute', bottom: '11%' },
    burst: { position: 'absolute', zIndex: 3 },
    reward: {
      position: 'absolute',
      top: '13%',
      zIndex: 4,
    },
    gain: {
      backgroundColor: c.surface2,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 2,
    },
    point: { color: c.text, fontSize: 22, fontWeight: '900' },
  }),
);
