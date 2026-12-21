import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type LayoutChangeEvent } from 'react-native';
import { useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { advance, clamp, confine, flex, jolt, newPlush, relaxed } from '@/lib/plush';

/** Grab immediately or tap five times to knock the toy off its feet. */
export function useRagdoll(size: number) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const spin = useSharedValue(0);
  const joints = useSharedValue(relaxed);
  const squash = useSharedValue(0);
  const squashVertical = useSharedValue(1);
  const stageH = useSharedValue(0);
  const [active, setActive] = useState(false);
  const playing = useRef(false);
  const stage = useRef({ w: 0, h: 0 });
  const toy = useRef(newPlush());
  const taps = useRef({ count: 0, last: 0 });
  const drag = useRef<{ x: number; y: number; last: number } | null>(null);
  const frame = useRef<number | null>(null);
  const lastImpact = useRef(0);

  const publish = useCallback(() => {
    const p = toy.current;
    x.value = p.x;
    y.value = p.y;
    spin.value = p.spin;
    joints.value = { ...p.pose };
  }, [x, y, spin, joints]);

  const stopLoop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);
  useEffect(() => stopLoop, [stopLoop]);

  const startLoop = useCallback(() => {
    if (frame.current !== null) return;
    let last = 0;
    const step = (time: number) => {
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
      last = time;
      const p = toy.current;
      const { w, h } = stage.current;
      let resting = false;
      // Substeps keep fast throws and angular springs stable after a slow frame.
      const steps = Math.max(1, Math.ceil(dt * 120));
      for (let i = 0; i < steps; i++) {
        const tick = dt / steps;
        if (drag.current) {
          if (Date.now() - drag.current.last > 45) {
            p.vx *= Math.exp(-24 * tick);
            p.vy *= Math.exp(-24 * tick);
          }
          p.spin += (clamp(p.vx / 2400, 0.62) - p.spin) * 9 * tick;
          flex(p, tick);
          confine(p, w, h, size);
          continue;
        }
        const result = advance(p, tick, w, h, size);
        resting = result.resting;
        if (result.speed > 180 && time - lastImpact.current > 70) {
          lastImpact.current = time;
          const amount = Math.min(0.29, result.speed / 4100);
          squashVertical.value = result.vertical ? 1 : 0;
          squash.value = withSequence(withTiming(amount, { duration: 34 }), withSpring(0, { damping: 9, stiffness: 325 }));
          if (amount > 0.1)
            void Haptics.impactAsync(amount > 0.22 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
        }
      }
      publish();
      frame.current = resting ? null : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [publish, size, squash, squashVertical]);

  const registerTap = useCallback(() => {
    const now = Date.now();
    const tap = taps.current;
    tap.count = now - tap.last > 1200 ? 1 : tap.count + 1;
    tap.last = now;
    squashVertical.value = 1;
    squash.value = withSequence(
      withTiming(0.07 + tap.count * 0.02, { duration: 50 }),
      withSpring(0, { damping: 6, stiffness: 240 }),
    );
    if (tap.count < 5 && !playing.current) return;
    tap.count = 0;
    playing.current = true;
    setActive(true);
    const p = toy.current;
    p.vx = (p.x > 0 ? -1 : 1) * (340 + Math.random() * 430);
    p.vy = -740;
    p.omega = p.vx / 95;
    jolt(p, p.vx, p.vy);
    startLoop();
  }, [squash, squashVertical, startLoop]);

  const reset = useCallback(() => {
    stopLoop();
    toy.current = newPlush();
    taps.current.count = 0;
    drag.current = null;
    const cfg = { damping: 16, stiffness: 185 };
    spin.value = Math.atan2(Math.sin(spin.value), Math.cos(spin.value));
    x.value = withSpring(0, cfg);
    y.value = withSpring(0, cfg);
    spin.value = withSpring(0, cfg);
    squash.value = withSpring(0, cfg);
    joints.value = withSpring(relaxed, cfg);
    playing.current = false;
    setActive(false);
  }, [spin, squash, stopLoop, x, y, joints]);

  const onStageLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      stage.current = { w: width, h: height };
      stageH.value = height;
      if (playing.current) startLoop();
    },
    [stageH, startLoop],
  );

  const panResponder = useMemo(() => {
    const release = () => {
      if (!drag.current) return;
      const p = toy.current;
      if (Date.now() - drag.current.last > 90) p.vx = p.vy = 0;
      p.omega = clamp((p.vx + p.vy * 0.28) / 130, 14);
      drag.current = null;
      startLoop();
    };
    return PanResponder.create({
      // Catch a flying toy on contact, before the next move event.
      onStartShouldSetPanResponderCapture: () => playing.current,
      onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const p = toy.current;
        playing.current = true;
        setActive(true);
        taps.current.count = 0;
        drag.current = { x: p.x, y: p.y, last: Date.now() };
        jolt(p, -p.vx, -p.vy);
        p.vx = p.vy = p.omega = 0;
        p.spin = Math.atan2(Math.sin(p.spin), Math.cos(p.spin));
        void Haptics.selectionAsync();
        startLoop();
      },
      onPanResponderMove: (_, g) => {
        const grab = drag.current;
        if (!grab) return;
        const p = toy.current;
        const vx = clamp((g.vx || 0) * 1100, 3400),
          vy = clamp((g.vy || 0) * 1100, 3400);
        jolt(p, vx - p.vx, vy - p.vy);
        p.vx = vx;
        p.vy = vy;
        grab.last = Date.now();
        p.x = grab.x + g.dx;
        p.y = grab.y + g.dy;
        confine(p, stage.current.w, stage.current.h, size);
        publish();
      },
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    });
  }, [size, startLoop, publish]);

  return {
    active,
    x,
    y,
    spin,
    joints,
    squash,
    squashVertical,
    stageH,
    registerTap,
    reset,
    onStageLayout,
    panHandlers: panResponder.panHandlers,
  };
}
