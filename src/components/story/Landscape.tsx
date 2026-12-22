import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { useColors } from '@/theme';
import type { LocationId } from '@/lib/progression';
import { orchard } from './scenery';
import { harbor } from './harbor';
import { skyCity } from './skyCity';

type Drawing = { stage: number; motion: string; paths: string };
const scenes: Record<LocationId, Drawing[]> = { orchard, harbor, skyCity };
const TAU = Math.PI * 2;

// Each illustration uses a single pen. Paper-coloured masks hide lines behind nearer objects.
const Layer = memo(function Layer({ drawing, clock, animate }: {
  drawing: Drawing; clock: SharedValue<number>; animate: boolean;
}) {
  const { bg, line } = useColors();
  const { motion, paths } = drawing;
  const sails = motion === 'sails';
  const vessel = motion === 'airship' || motion === 'ship';
  // Give drifting layers 10% extra ink on both sides without changing the drawing scale.
  const wide = motion === 'clouds' || motion === 'mist' || motion === 'water' || motion === 'grass';
  const box = sails ? '-60 -60 120 120' : vessel ? '0 0 120 120' : wide ? '-40 0 480 560' : '0 0 400 560';
  const xml = `<svg viewBox="${box}"><g fill="none" stroke="${line}" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round">${paths.replaceAll('canvas', bg)}</g></svg>`;
  const style = useAnimatedStyle(() => {
    if (!animate || motion === 'still') return {};
    const t = clock.value;
    const wave = Math.sin(t * 5);
    let x = 0, y = 0, angle = 0, opacity = 1;
    switch (motion) {
      case 'sails': angle = t * 360 / TAU; break;
      case 'sun': y = Math.sin(2*t) * 4; break;
      case 'clouds': x = 17 * Math.sin(t); break;
      case 'birds': x = 27 * Math.sin(t); y = wave * 4; break;
      case 'hills': y = Math.sin(t) * 1.6; break;
      case 'flowers': angle = wave * .85; break;
      case 'grass': x = wave * 1.8; break;
      case 'trees': angle = Math.sin(t * 3) * .45; break;
      case 'water': x = Math.sin(t * 3) * 10; y = wave * 1.5; break;
      case 'surf': y = wave * 2.4; break;
      case 'shells': angle = Math.sin(t*2)*.55; break;
      case 'starfish': y = wave * 1.8; break;
      case 'ship': y = 3 * wave; angle = Math.sin(t * 6) * 3.1; break;
      case 'stars': opacity = .74 + .25 * wave; break;
      case 'glint': opacity = .66 + .33 * Math.sin(t*8); break;
      case 'shooting': x = Math.cos(2*t)*24; y = -x*.55; opacity = Math.pow(Math.sin(2*t), 4); break;
      case 'mist': x = Math.sin(t) * 8; break;
      case 'bridge': y = Math.sin(3*t) * 2; break;
      case 'island': y = Math.sin(3*t) * 5; break;
      case 'farIsland': y = -wave * 4; break;
      case 'crystals': y = 1.5 * wave; break;
      case 'airship': x = -8 + 12 * Math.cos(2*t); y = 9 * Math.sin(3*t); angle = wave * 1.7; break;
    }
    return { opacity, transform: [{ translateX:x }, { translateY:y }, { rotate: `${angle}deg` }] };
  });

  return (
    <Animated.View entering={animate ? FadeIn.duration(650) : undefined}
      style={[sails ? styles.sails : vessel ? styles.vessel : wide ? styles.wide : StyleSheet.absoluteFill, style]}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </Animated.View>
  );
});

type Props = { id: LocationId; stage: number; preview?: boolean; arena?: boolean; bottomInset?: number };
export const Landscape = memo(function Landscape({ id, stage, preview = false, arena = false, bottomInset = 0 }: Props) {
  const c = useColors();
  const clock = useSharedValue(0);
  const reduced = useReducedMotion();
  const animate = !reduced && !preview && stage > 0;
  useEffect(() => {
    clock.value = 0;
    if (animate) clock.value = withRepeat(withTiming(TAU, { duration: 24000, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [clock, animate, id]);

  return (
    <View pointerEvents="none" style={[styles.frame, { backgroundColor: c.bg, paddingBottom: bottomInset }]}>
      <View style={styles.bounds}>
        <View style={[styles.page, arena && styles.arena]}>
          {scenes[id].map((drawing, index) => drawing.stage <= stage && (
            <Layer key={`${id}-${index}`} drawing={drawing} clock={clock} animate={animate} />
          ))}
        </View>
        {!preview && (
          <View style={[StyleSheet.absoluteFill, {
            backgroundImage: `linear-gradient(180deg, ${c.bg}, ${c.bg}00 12%, ${c.bg}00 86%, ${c.bg})`,
          }]} />
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  // Fade along the visible edges of the art, even when the view is taller than the page.
  bounds: { flexShrink: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  page: { width: '101%', aspectRatio: 400 / 560 },
  wide: { position: 'absolute', left: '-10%', width: '120%', height: '100%' },
  arena: { transform: [{ translateY: '-4%' }] },
  sails: { position: 'absolute', width: '30%', aspectRatio: 1, left: '68.25%', top: '30%' },
  vessel: { position: 'absolute', width: '30%', aspectRatio: 1, left: '68.25%', top: '31.6%' },
});
