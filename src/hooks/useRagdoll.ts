import { useUserStore } from '@/store/userStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { grab, toss, trackToss, newGame, throwVelocity, type TouchSample, type CatchGame } from '@/lib/catchGame';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type LayoutChangeEvent } from 'react-native';
import { useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { advance, clamp, gripAt, hang, jolt, newPlush, relaxed, throwSpin, type Grip } from '@/lib/plush';

const RECORD_KEY = 'izyumchik.catch.best';

export type Ragdoll = ReturnType<typeof useRagdoll>;

/** Grab immediately or tap five times to knock the toy off its feet. */
export function useRagdoll(size: number) {
  const game = useRef(newGame);
  const [round, setRound] = useState(newGame);
  const [best, setBest] = useState(0);
  const record = useRef(0);
  useEffect(() => {
    void AsyncStorage.getItem(RECORD_KEY)
      .then((stored) => {
        if (Number(stored) > record.current) {
          record.current = Number(stored);
          setBest(record.current);
        }
      })
      .catch(() => {});
  }, []);
  const update = useCallback((next: CatchGame) => {
    const prev = game.current;
    if (next === prev) return;
    game.current = next;
    // Fractional rotation is sampled at 120 Hz. Publish only visible changes.
    if (next.phase === prev.phase && next.flips === prev.flips && next.score === prev.score) return;
    if (next.flips > prev.flips) void Haptics.selectionAsync();
    setRound(next);
    if (next.score > record.current) {
      setBest(next.score);
      record.current = next.score;
      void AsyncStorage.setItem(RECORD_KEY, String(next.score)).catch(() => {});
    }
  }, []);
  const chatProgress = useSharedValue(0);
  const originY = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const spin = useSharedValue(0);
  const joints = useSharedValue(relaxed);
  const idlePose = useSharedValue({ ...relaxed, lift: 0 });
  const squash = useSharedValue(0);
  const squashVertical = useSharedValue(1);
  const stageH = useSharedValue(0);
  const [active, setActive] = useState(false);
  const playing = useRef(false);
  const stage = useRef({ w: 0, h: 0, top: 0, content: 0 });
  const toy = useRef(newPlush());
  const taps = useRef({ count: 0, last: 0 });
  const drag = useRef<{ pin: Grip; last: number; samples: TouchSample[] } | null>(null);
  const frame = useRef<number | null>(null);
  const lastImpact = useRef(0);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const syncPose = useCallback(() => {
    if (playing.current) return;
    const p = toy.current;
    const { lift, ...pose } = idlePose.value;
    p.shoes = !!useUserStore.getState().outfit.shoes;
    p.x = x.value;
    p.y = y.value + lift;
    p.spin = spin.value;
    p.pose = pose;
    p.grounded = 0;
    squash.value = 0;
    joints.value = { ...pose };
    y.value = p.y;
  }, [idlePose, x, y, spin, joints, squash]);

  const startGame = useCallback(() => {
    syncPose();
    playing.current = true;
    setActive(true);
    taps.current.count = 0;
    void Haptics.selectionAsync();
  }, [syncPose]);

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
          hang(p, drag.current.pin, tick, w, h, size);
          continue;
        }
        const previousSpin = p.spin;
        const result = advance(p, tick, w, h, size);
        update(trackToss(game.current, p.y, result.wall, result.floor, p.spin - previousSpin));
        resting = result.resting;
        if (result.speed > 180 && time - lastImpact.current > 70) {
          lastImpact.current = time;
          const amount = Math.min(result.floor ? 0.065 : 0.2, result.speed / 5100);
          squashVertical.value = result.vertical ? 1 : 0;
          squash.value = withSequence(withTiming(amount, { duration: 34 }), withSpring(0, { damping: 9, stiffness: 325 }));
          if (result.speed > 510)
            void Haptics.impactAsync(result.speed > 1000 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
        }
      }
      publish();
      frame.current = resting ? null : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [publish, size, squash, squashVertical, update]);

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
    syncPose();
    playing.current = true;
    setActive(true);
    const p = toy.current;
    p.grounded = 0;
    p.vx = (p.x > 0 ? -1 : 1) * (340 + Math.random() * 430);
    p.vy = -740;
    p.omega = p.vx / 95;
    jolt(p, p.vx, p.vy);
    update(toss(newGame, p.y, p.vy));
    startLoop();
  }, [squash, squashVertical, startLoop, syncPose, update]);

  const reset = useCallback(() => {
    stopLoop();
    clearTimeout(holdTimer.current);
    toy.current = newPlush();
    toy.current.originY = originY.value;
    update(newGame);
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
  }, [spin, squash, stopLoop, x, y, joints, originY, update]);

  // The resting pose belongs to the home scene. Collision bounds belong to the window.
  const layout = useCallback(
    (part: 'root' | 'pager' | 'home', e: LayoutChangeEvent) => {
      const box = e.nativeEvent.layout;
      const field = stage.current;
      if (part === 'root') {
        field.w = box.width;
        field.h = box.height;
      }
      if (part === 'pager') field.top = box.y;
      if (part === 'home') {
        field.content = box.height;
        stageH.value = box.height;
      }
      // The UI-thread shared value may still contain the previous layout on first drag.
      const offset = field.top + (field.content - field.h) / 2;
      toy.current.originY = offset;
      originY.value = offset;
      if (playing.current && game.current.phase !== 'ready') startLoop();
    },
    [originY, stageH, startLoop],
  );

  const panResponder = useMemo(() => {
    let startX = 0, startY = 0;
    const begin = () => {
      clearTimeout(holdTimer.current);
      syncPose();
      const p = toy.current;
      const { w, h } = stage.current;
      const pin = gripAt(p, startX - w / 2, startY - h / 2 - p.originY, size);
      const caught = grab(game.current);
      if (caught.score > game.current.score) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      update(caught);
      playing.current = true;
      setActive(true);
      taps.current.count = 0;
      const last = Date.now();
      drag.current = { pin, last, samples: [{ x: startX, y: startY, time: last }] };
      p.grounded = 0;
      squash.value = 0;
      jolt(p, -p.vx, -p.vy);
      p.vx = p.vy = 0;
      p.omega *= 0.3;
      void Haptics.selectionAsync();
      startLoop();
    };
    const release = (cancelled: boolean) => {
      clearTimeout(holdTimer.current);
      if (!drag.current) {
        if (!cancelled && !playing.current) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          registerTap();
        }
        return;
      }
      const p = toy.current;
      const v = throwVelocity(cancelled ? [] : drag.current.samples, Date.now());
      p.vx = v.vx;
      p.vy = v.vy;
      p.omega = throwSpin(p, drag.current.pin, size);
      drag.current = null;
      update(toss(game.current, p.y, p.vy));
      startLoop();
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => {
        if (drag.current) return false;
        startX = e.nativeEvent.pageX;
        startY = e.nativeEvent.pageY;
        // Preserve the development-only mood preview on a stationary long press.
        return playing.current || !__DEV__;
      },
      onMoveShouldSetPanResponderCapture: (_, g) => Math.hypot(g.dx, g.dy) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (playing.current || __DEV__) begin();
        else holdTimer.current = setTimeout(begin, 140);
      },
      onPanResponderMove: (e, g) => {
        if (g.numberActiveTouches !== 1) return;
        const { pageX, pageY } = e.nativeEvent;
        if (!drag.current && Math.hypot(pageX - startX, pageY - startY) > 4) begin();
        const held = drag.current;
        if (!held) return;
        const p = toy.current;
        const vx = clamp((g.vx || 0) * 1000, 3400), vy = clamp((g.vy || 0) * 1000, 3400);
        jolt(p, vx - p.vx, vy - p.vy);
        p.vx = vx;
        p.vy = vy;
        held.last = Date.now();
        held.samples.push({ x: pageX, y: pageY, time: held.last });
        while (held.samples.length > 2 && held.samples[0]!.time < held.last - 120) held.samples.shift();
        const { w, h } = stage.current;
        held.pin.x = pageX - w / 2;
        held.pin.y = pageY - h / 2 - p.originY;
        hang(p, held.pin, 0, w, h, size);
        publish();
      },
      onPanResponderRelease: () => release(false),
      onPanResponderTerminate: () => release(true),
    });
  }, [size, startLoop, publish, update, registerTap, syncPose, squash]);

  return {
    startGame,
    active,
    x,
    y,
    spin,
    joints,
    idlePose,
    squash,
    squashVertical,
    stageH,
    registerTap,
    reset,
    layout,
    size,
    originY,
    chatProgress,
    round,
    best,
    panHandlers: panResponder.panHandlers,
  };
}
