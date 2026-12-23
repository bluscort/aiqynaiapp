import * as Haptics from 'expo-haptics';
import { memo, useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedReaction,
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
import { pivots, type PlushPose } from '@/lib/plush';
import { useUserStore } from '@/store/userStore';
import { weaponFor, type Outfit } from '@/lib/wardrobe';
import { dressLayers } from './wardrobeArt';
import * as art from './artwork';
import { robot } from './robot';
import { motion, poseAt } from './motion';

interface Props {
  mood: Mood;
  outfit?: Outfit;
  size?: number;
  thinking?: boolean;
  tumbling?: boolean;
  joints?: SharedValue<PlushPose>;
  idlePose?: SharedValue<PlushPose & { lift: number }>;
  fighter?: 'user' | 'bot';
  /** Positive on the strike, negative on the recoil. */
  strike?: SharedValue<number>;
  /** Progress of the home screen's transition into the compact chat header. */
  chatProgress?: SharedValue<number>;
  onPress?: () => void;
  onLongPress?: () => void;
}

// Keep the pen strokes static. Only the native views around them move each frame.
const Drawing = memo(function Drawing({ paths }: { paths: string }) {
  return <SvgXml xml={`<svg viewBox="0 0 400 400">${paths}</svg>`} width="100%" height="100%" style={StyleSheet.absoluteFill} />;
});

export const Izyumchik = memo(function Izyumchik({
  mood,
  outfit,
  size = 180,
  thinking,
  tumbling,
  joints,
  idlePose,
  fighter,
  strike,
  chatProgress,
  onPress,
  onLongPress,
}: Props) {
  const equipped = useUserStore(s => s.outfit);
  const gear = fighter === 'bot' ? {} : outfit ?? equipped;
  const clothes = dressLayers(fighter ? { ...gear, weapons: weaponFor(gear.weapons) } : gear);
  const layers = fighter === 'bot' ? robot : art;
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
  const pose = useDerivedValue(() => {
    const base = poseAt(expression, turns.value, chatProgress?.value ?? (!fighter && size <= 96 ? 1 : 0));
    const p = joints?.value;
    if (p && tumbling) {
      return {
        ...base,
        y: 0,
        tilt: p.head,
        arm: pivots.arm[2] + p.arm,
        paw: p.paw,
        tall: pivots.tall[2] + p.tall,
        floppy: p.floppy,
        left: p.left,
        right: p.right,
        blink: p.flinch > 0.24,
      };
    }
    if (fighter) {
      const hit = strike?.value ?? 0;
      const bob = Math.sin(turns.value * 4 * Math.PI);
      return {
        ...base,
        y: bob * 5,
        tilt: base.tilt + 15 * hit,
        tall: base.tall - 28 * hit,
        floppy: base.floppy + 16 * hit,
        arm: -3 + 4 * bob + 22 * hit,
        paw: 35 + 5 * bob - 29 * hit,
        left: bob * 4 + 19 * hit,
        right: -bob * 3 - 9 * hit,
        blink: base.blink || hit < -0.28,
      };
    }
    return { ...base, left: base.legs, right: -base.legs };
  });
  // Pick up the exact wave and bounce frame that the finger landed on.
  useAnimatedReaction(
    () => (idlePose && !tumbling ? pose.value : null),
    (v) => {
      if (!idlePose || !v) return;
      idlePose.value = {
        lift: unit * v.y, head: v.tilt, tall: v.tall - pivots.tall[2], floppy: v.floppy,
        paw: v.paw, arm: v.arm - pivots.arm[2], left: v.left, right: v.right, flinch: 0,
      };
    },
  );
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: unit * pose.value.y }, { scale: tumbling ? 1 : press.value }],
  }));
  const shadow = useAnimatedStyle(() => ({
    opacity: tumbling || fighter ? 0 : pose.value.shadowOpacity,
    transform: [{ scaleX: pose.value.shadowScale }],
  }));
  const body = useAnimatedStyle(() => ({ opacity: pose.value.bodyOpacity }));
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.left}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.right}deg` }] }));
  const paw = useAnimatedStyle(() => ({
    transform: [{ rotate: `${pose.value.paw}deg` }],
  }));
  const wave = useAnimatedStyle(() => ({ transform: [{ rotate: `${pose.value.arm}deg` }] }));
  const weapon = useAnimatedStyle(() => {
    const hit = strike?.value ?? 0;
    return { transform: [{ rotate: `${24 + (hit > 0 ? 26 : -24) * hit}deg` }] };
  });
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
      disabled={!!fighter}
      accessible={!fighter}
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
      {!joints && !fighter && (
        <Animated.View style={[styles.layer, shadow]} pointerEvents="none">
          <Drawing paths={art.shadow} />
        </Animated.View>
      )}
      <Animated.View style={[styles.layer, lift]} pointerEvents="none">
        <Animated.View style={[styles.layer, body]}>
          <Animated.View style={[styles.left, left]}>
            <Drawing paths={layers.leftFoot + (clothes.leftFoot ?? '')} />
          </Animated.View>
          <Animated.View style={[styles.right, right]}>
            <Drawing paths={layers.rightFoot + (clothes.rightFoot ?? '')} />
          </Animated.View>
          <Animated.View style={[styles.paw, paw]}>
            <Drawing paths={layers.paw + (clothes.paw ?? '')} />
          </Animated.View>
          <Animated.View style={[styles.wave, wave]}>
            {fighter && clothes.weapon && (
              <Animated.View style={[styles.weapon, weapon]}>
                <Drawing paths={`<g transform="translate(310 214)">${clothes.weapon}</g>`} />
              </Animated.View>
            )}
            <Drawing paths={layers.wave + (clothes.wave ?? '')} />
          </Animated.View>
          <Drawing paths={layers.body + (clothes.body ?? '')} />
        </Animated.View>
        <Animated.View style={[styles.head, head]}>
          <Animated.View style={[styles.floppy, floppy]}>
            <Drawing paths={layers.floppyEar} />
          </Animated.View>
          <Animated.View style={[styles.tall, tall]}>
            <Drawing paths={layers.tallEar} />
          </Animated.View>
          <Drawing paths={fighter === 'bot' ? robot.head : art.head + art.expressions[expression] + art.nose} />
          {clothes.hat && <Drawing paths={clothes.hat} />}
          <Animated.View style={[styles.layer, openEyes]}>
            <Drawing paths={expression === 'critical' && !fighter ? art.tiredEyes : layers.eyes} />
          </Animated.View>
          <Animated.View style={[styles.layer, closedEyes]}>
            <Drawing paths={layers.shutEyes} />
          </Animated.View>
          {clothes.glasses && <Drawing paths={clothes.glasses} />}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
});

// Anchor each joint in the same coordinate system as the SVG.
const joint = ([x, y]: number[]) => ({
  ...StyleSheet.absoluteFill,
  transformOrigin: `${50 + x / 4}% ${50 + y / 4}%`,
});
const styles = StyleSheet.create({
  layer: StyleSheet.absoluteFill,
  left: joint(pivots.left),
  right: joint(pivots.right),
  paw: joint(pivots.paw),
  wave: joint(pivots.arm),
  weapon: joint([110, 14]),
  head: joint(pivots.head),
  floppy: joint(pivots.floppy),
  tall: joint(pivots.tall),
});
