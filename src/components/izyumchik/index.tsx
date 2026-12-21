import * as Haptics from 'expo-haptics';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { useT } from '@/i18n';
import type { Mood } from '@/lib/mascot';
import * as art from './artwork';
import { motion, poseAt } from './motion';

interface Props {
  mood: Mood;
  size?: number;
  thinking?: boolean;
  tumbling?: boolean;
  /** Progress of the home screen's transition into the compact chat header. */
  chatProgress?: SharedValue<number>;
  onPress?: () => void;
  onLongPress?: () => void;
}

// Keep the pen strokes static. Only the native views around them move each frame.
const Drawing = memo(function Drawing({ paths }: { paths: string }) {
  return (
    <SvgXml
      xml={`<svg viewBox="0 0 400 400">${paths}</svg>`}
      width="100%"
      height="100%"
      style={StyleSheet.absoluteFill}
    />
  );
});

export function Izyumchik({ mood, size = 180, thinking, tumbling, chatProgress, onPress, onLongPress }: Props) {
  const t = useT();
  const expression = thinking ? 'thinking' : mood;
  const duration = motion[expression].duration;
  const reduceMotion = useReducedMotion();
  const turns = useSharedValue(0);
  const press = useSharedValue(1);

  useEffect(() => {
    turns.value = 0;
    if (reduceMotion || tumbling) return;
    turns.value = withRepeat(withTiming(2, { duration: duration * 2, easing: Easing.linear }), -1);
    return () => cancelAnimation(turns);
  }, [duration, reduceMotion, tumbling, turns]);

  const unit = size / 400;
  const pose = useDerivedValue(() => poseAt(expression, turns.value, chatProgress?.value ?? (size <= 96 ? 1 : 0)));
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: unit * pose.value.y }, { scale: press.value }],
  }));
  const shadow = useAnimatedStyle(() => ({
    opacity: tumbling ? 0 : pose.value.shadowOpacity,
    transform: [{ scaleX: pose.value.shadowScale }],
  }));
  const body = useAnimatedStyle(() => ({ opacity: pose.value.bodyOpacity }));
  const legs = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.legs}deg` }] }));
  const paw = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.paw}deg` }] }));
  const wave = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.arm}deg` }] }));
  const head = useAnimatedStyle(() => ({
    transform: [
      { translateX: pose.value.headX * unit },
      { translateY: pose.value.headY * unit },
      { scale: pose.value.zoom },
      { rotate: `${pose.value.tilt}deg` },
    ],
  }));
  const floppy = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.floppy}deg` }] }));
  const tall = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.tall}deg` }] }));
  const openEyes = useAnimatedStyle(() => ({
    opacity: pose.value.blink ? 0 : 1,
    transform: [{ translateY: thinking ? -4 * unit : 0 }],
  }));
  const closedEyes = useAnimatedStyle(() => ({ opacity: pose.value.blink ? 1 : 0 }));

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
      style={{ width: size, height: size }}
      accessibilityRole="button"
      accessibilityLabel={t(`mascot_${expression}`)}
    >
      <Animated.View style={[styles.layer, shadow]} pointerEvents="none">
        <Drawing paths={art.shadow} />
      </Animated.View>
      <Animated.View style={[styles.layer, lift]} pointerEvents="none">
        <Animated.View style={[styles.layer, body]}>
          <Animated.View style={[styles.legs, legs]}><Drawing paths={art.legs} /></Animated.View>
          <Animated.View style={[styles.paw, paw]}><Drawing paths={art.paw} /></Animated.View>
          <Animated.View style={[styles.wave, wave]}><Drawing paths={art.wave} /></Animated.View>
          <Drawing paths={art.body} />
        </Animated.View>
        <Animated.View style={[styles.head, head]}>
          <Animated.View style={[styles.floppy, floppy]}><Drawing paths={art.floppyEar} /></Animated.View>
          <Animated.View style={[styles.tall, tall]}><Drawing paths={art.tallEar} /></Animated.View>
          <Drawing paths={art.head + art.expressions[expression] + art.nose} />
          <Animated.View style={[styles.layer, openEyes]}>
            <Drawing paths={expression === 'critical' ? art.tiredEyes : art.eyes} />
          </Animated.View>
          <Animated.View style={[styles.layer, closedEyes]}><Drawing paths={art.shutEyes} /></Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

// Anchor each joint in the same coordinate system as the SVG.
const joint = (x: number, y: number) => ({
  ...StyleSheet.absoluteFill,
  transformOrigin: `${x / 4}% ${y / 4}%`,
});
const styles = StyleSheet.create({
  layer: StyleSheet.absoluteFill,
  legs: joint(200, 310),
  paw: joint(155, 246),
  wave: joint(240, 245),
  head: joint(200, 180),
  floppy: joint(148, 112),
  tall: joint(216, 106),
});
