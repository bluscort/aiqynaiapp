import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type LayoutChangeEvent } from 'react-native';
import { useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

/** Taps needed (in quick succession) to knock the mascot out. */
const KNOCKOUT_TAPS = 5;
/** Max gap between taps before the counter resets, ms. */
const TAP_WINDOW_MS = 1200;

const GRAVITY = 2600; // px/s²
const FLOOR_BOUNCE = 0.58;
const WALL_BOUNCE = 0.62;
const ROLL_FRICTION = 2.2; // per second, applied while touching the floor
const AIR_DRAG = 0.12; // per second
const REST_SPEED = 28; // px/s below which the mascot settles
const MAX_SPEED = 3600;
/** Keeps the mascot above the hint/reset bar at the bottom of the stage. */
const FLOOR_INSET = 76;
const MAX_SQUASH = 0.32;

/**
 * Knockout ragdoll for the mascot: tap it five times and it drops, bounces around the stage,
 * and can be dragged and flung. The mascot squashes on impact and springs back.
 *
 * `x`/`y` are offsets from the mascot's resting position at the stage centre.
 */
export function useRagdoll(radius: number) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const spin = useSharedValue(0);
  /** 0..1 impact squash amount; eases back to 0 after every bounce. */
  const squash = useSharedValue(0);
  /** 1 = compressed vertically (floor hit), 0 = compressed horizontally (wall hit). */
  const squashVertical = useSharedValue(1);
  const stageW = useSharedValue(0);
  const stageH = useSharedValue(0);

  const [active, setActive] = useState(false);
  const activeRef = useRef(false);
  const taps = useRef({ count: 0, last: 0 });
  const stage = useRef({ w: 0, h: 0 });
  const vel = useRef({ x: 0, y: 0, spin: 0 });
  const pos = useRef({ x: 0, y: 0, spin: 0 });
  const frame = useRef<number | null>(null);
  const lastT = useRef(0);
  const dragStart = useRef({ x: 0, y: 0 });

  const bounds = useCallback(() => {
    const { w, h } = stage.current;
    return {
      maxX: Math.max(0, w / 2 - radius),
      floorY: Math.max(0, h / 2 - radius - FLOOR_INSET),
      ceilY: -Math.max(0, h / 2 - radius),
    };
  }, [radius]);

  const stopLoop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  const impact = useCallback(
    (speed: number, vertical: boolean) => {
      const s = Math.min(MAX_SQUASH, speed / 2800);
      if (s < 0.04) return;
      squashVertical.value = vertical ? 1 : 0;
      squash.value = withSequence(withTiming(s, { duration: 55 }), withSpring(0, { damping: 7, stiffness: 260 }));
      if (s > 0.12) void Haptics.impactAsync(s > 0.24 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
    },
    [squash, squashVertical],
  );

  const step = useCallback(
    (t: number) => {
      const dt = Math.min(0.032, (t - lastT.current) / 1000 || 0.016);
      lastT.current = t;
      const b = bounds();
      const v = vel.current;
      const p = pos.current;

      v.y += GRAVITY * dt;
      v.x *= 1 - AIR_DRAG * dt;
      p.x += v.x * dt;
      p.y += v.y * dt;

      let onFloor = false;
      if (p.y >= b.floorY) {
        p.y = b.floorY;
        onFloor = true;
        if (v.y > REST_SPEED * 3) {
          impact(Math.abs(v.y), true);
          v.y = -v.y * FLOOR_BOUNCE;
        } else {
          v.y = 0;
        }
        // Rolling friction and the spin that comes with rolling along the floor.
        v.x *= Math.max(0, 1 - ROLL_FRICTION * dt);
        v.spin = v.x / radius;
      } else if (p.y <= b.ceilY) {
        p.y = b.ceilY;
        impact(Math.abs(v.y), true);
        v.y = Math.abs(v.y) * FLOOR_BOUNCE;
      }

      if (p.x >= b.maxX) {
        p.x = b.maxX;
        impact(Math.abs(v.x), false);
        v.x = -Math.abs(v.x) * WALL_BOUNCE;
        v.spin = -v.spin * 0.6;
      } else if (p.x <= -b.maxX) {
        p.x = -b.maxX;
        impact(Math.abs(v.x), false);
        v.x = Math.abs(v.x) * WALL_BOUNCE;
        v.spin = -v.spin * 0.6;
      }

      if (!onFloor) v.spin *= 1 - 0.4 * dt;
      p.spin += v.spin * dt;

      x.value = p.x;
      y.value = p.y;
      spin.value = p.spin;

      const resting = onFloor && Math.abs(v.x) < REST_SPEED && Math.abs(v.y) < REST_SPEED;
      if (resting) {
        v.x = 0;
        v.y = 0;
        v.spin = 0;
        frame.current = null;
        return;
      }
      frame.current = requestAnimationFrame(step);
    },
    [bounds, impact, radius, spin, x, y],
  );

  const startLoop = useCallback(() => {
    if (frame.current !== null) return;
    lastT.current = 0;
    frame.current = requestAnimationFrame((t) => {
      lastT.current = t;
      frame.current = requestAnimationFrame(step);
    });
  }, [step]);

  const knockout = useCallback(() => {
    activeRef.current = true;
    setActive(true);
    pos.current = { x: 0, y: 0, spin: 0 };
    vel.current = {
      x: (Math.random() < 0.5 ? -1 : 1) * (220 + Math.random() * 260),
      y: -520,
      spin: (Math.random() < 0.5 ? -1 : 1) * 6,
    };
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    startLoop();
  }, [startLoop]);

  /** Call on every tap of the mascot; the fifth quick tap knocks it out. Does nothing once knocked out. */
  const registerTap = useCallback(() => {
    if (activeRef.current) return;
    const now = Date.now();
    const tap = taps.current;
    tap.count = now - tap.last > TAP_WINDOW_MS ? 1 : tap.count + 1;
    tap.last = now;
    // A small wobble per hit so the taps feel like they land.
    squashVertical.value = 1;
    squash.value = withSequence(withTiming(0.06 + tap.count * 0.02, { duration: 50 }), withSpring(0, { damping: 6, stiffness: 240 }));
    if (tap.count >= KNOCKOUT_TAPS) {
      tap.count = 0;
      knockout();
    }
  }, [knockout, squash, squashVertical]);

  /** Spring the mascot back to the centre and leave ragdoll mode. */
  const reset = useCallback(() => {
    stopLoop();
    vel.current = { x: 0, y: 0, spin: 0 };
    pos.current = { x: 0, y: 0, spin: 0 };
    taps.current = { count: 0, last: 0 };
    // Unwind to the nearest upright angle rather than spinning all the way back.
    const twoPi = Math.PI * 2;
    spin.value = ((spin.value % twoPi) + twoPi) % twoPi;
    if (spin.value > Math.PI) spin.value -= twoPi;
    const cfg = { damping: 14, stiffness: 160 };
    x.value = withSpring(0, cfg);
    y.value = withSpring(0, cfg);
    spin.value = withSpring(0, cfg);
    squash.value = withSpring(0, cfg);
    activeRef.current = false;
    setActive(false);
  }, [spin, squash, stopLoop, x, y]);

  const onStageLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      stage.current = { w: width, h: height };
      stageW.value = width;
      stageH.value = height;
    },
    [stageH, stageW],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Only grab the gesture once it is clearly a drag, so plain taps still reach the mascot's Pressable.
        onMoveShouldSetPanResponderCapture: (_, g) => activeRef.current && (Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          stopLoop();
          vel.current = { x: 0, y: 0, spin: 0 };
          dragStart.current = { x: pos.current.x, y: pos.current.y };
        },
        onPanResponderMove: (_, g) => {
          const b = bounds();
          const nx = Math.max(-b.maxX, Math.min(b.maxX, dragStart.current.x + g.dx));
          const ny = Math.max(b.ceilY, Math.min(b.floorY, dragStart.current.y + g.dy));
          pos.current.spin += ((nx - pos.current.x) / radius) * 0.5;
          pos.current.x = nx;
          pos.current.y = ny;
          x.value = nx;
          y.value = ny;
          spin.value = pos.current.spin;
        },
        onPanResponderRelease: (_, g) => {
          // gestureState velocity is px/ms.
          const clamp = (v: number) => Math.max(-MAX_SPEED, Math.min(MAX_SPEED, v));
          vel.current = { x: clamp(g.vx * 1000), y: clamp(g.vy * 1000), spin: (g.vx * 1000) / radius };
          startLoop();
        },
        onPanResponderTerminate: () => startLoop(),
      }),
    [bounds, radius, spin, startLoop, stopLoop, x, y],
  );

  useEffect(() => stopLoop, [stopLoop]);

  return {
    active,
    x,
    y,
    spin,
    squash,
    squashVertical,
    stageW,
    stageH,
    registerTap,
    reset,
    onStageLayout,
    panHandlers: panResponder.panHandlers,
  };
}
