import * as Haptics from 'expo-haptics';
import { useEffect, useId } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { Mood } from '@/lib/mascot';

interface MoodLook {
  core: [string, string, string];
  outline: string;
  outlineWidth: number;
  highlight: number;
  /** Half-period of one breath, ms. */
  duration: number;
  coreScale: [number, number];
}

const LOOKS: Record<Mood, MoodLook> = {
  // Calm, vibrant breathing.
  happy: {
    core: ['#93C5FD', '#2563EB', '#1E3A8A'],
    outline: '#1E3A8A',
    outlineWidth: 2,
    highlight: 0.4,
    duration: 2400,
    coreScale: [0.97, 1.03],
  },
  // Sluggish amber pulse.
  hungry: {
    core: ['#FDE68A', '#F59E0B', '#92400E'],
    outline: '#92400E',
    outlineWidth: 2,
    highlight: 0.3,
    duration: 4200,
    coreScale: [0.99, 1.01],
  },
  // Dim gray body, red dashed outline, jitter.
  critical: {
    core: ['#A1A1AA', '#52525B', '#27272A'],
    outline: '#DC2626',
    outlineWidth: 3,
    highlight: 0.12,
    duration: 1700,
    coreScale: [1, 1],
  },
};

const THINKING_DURATION = 650;

interface OrbProps {
  mood: Mood;
  size?: number;
  /** Faster pulse while the AI is generating an answer. */
  thinking?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}

export function Orb({ mood, size = 180, thinking = false, onPress, onLongPress }: OrbProps) {
  const look = LOOKS[mood];
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pulse = useSharedValue(0);
  const jitter = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    cancelAnimation(pulse);
    pulse.value = 0;
    pulse.value = withRepeat(
      withTiming(1, { duration: thinking ? THINKING_DURATION : look.duration, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );

    cancelAnimation(jitter);
    jitter.value = 0;
    if (mood === 'critical') {
      jitter.value = withRepeat(
        withSequence(
          withTiming(-3, { duration: 40 }),
          withTiming(2.5, { duration: 40 }),
          withTiming(-1.5, { duration: 40 }),
          withTiming(1, { duration: 40 }),
          withTiming(0, { duration: 40 }),
          withDelay(900 + Math.random() * 600, withTiming(0, { duration: 1 })),
        ),
        -1,
        false,
      );
    }
    return () => {
      cancelAnimation(pulse);
      cancelAnimation(jitter);
    };
  }, [mood, thinking, look.duration, pulse, jitter]);

  const coreStyle = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: jitter.value },
        { scale: interpolate(pulse.value, [0, 1], look.coreScale) * press.value },
      ],
    }),
    [mood],
  );

  const c = size / 2;

  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      onLongPress={onLongPress}
      delayLongPress={600}
      onPressIn={() => (press.value = withSpring(0.9, { damping: 12 }))}
      onPressOut={() => (press.value = withSpring(1, { damping: 8 }))}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessibilityRole="button"
      accessibilityLabel={`Aiqyn: ${mood}`}
    >
      <Animated.View style={[{ width: size, height: size }, coreStyle]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id={`${gid}c`} cx="38%" cy="32%" r="78%">
              <Stop offset="0" stopColor={look.core[0]} />
              <Stop offset="0.55" stopColor={look.core[1]} />
              <Stop offset="1" stopColor={look.core[2]} />
            </RadialGradient>
          </Defs>
          <Circle
            cx={c}
            cy={c}
            r={c - look.outlineWidth / 2}
            fill={`url(#${gid}c)`}
            stroke={look.outline}
            strokeWidth={look.outlineWidth}
            strokeDasharray={mood === 'critical' ? '6 5' : undefined}
          />
          <Ellipse cx={size * 0.37} cy={size * 0.28} rx={size * 0.17} ry={size * 0.09} fill="#FFFFFF" opacity={look.highlight} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
