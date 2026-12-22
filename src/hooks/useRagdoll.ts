import AsyncStorage from '@react-native-async-storage/async-storage';
import { grab, toss, trackToss, newGame, throwVelocity, type TouchSample, type CatchGame } from '@/lib/catchGame';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, type LayoutChangeEvent } from 'react-native';
import { useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { advance, clamp, confine, flex, jolt, newPlush, relaxed } from '@/lib/plush';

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
    if (next === game.current) return;
    game.current = next;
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
  const squash = useSharedValue(0);
  const squashVertical = useSharedValue(1);
  const stageH = useSharedValue(0);
  const [active, setActive] = useState(false);
  const playing = useRef(false);
  const stage = useRef({ w: 0, h: 0, top: 0, content: 0 });
  const toy = useRef(newPlush());
  const taps = useRef({ count: 0, last: 0 });
  const drag = useRef<{ x: number; y: number; last: number; samples: TouchSample[] } | null>(null);
  const frame = useRef<number | null>(null);
  const lastImpact = useRef(0);

  const startGame = useCallback(() => {
    playing.current = true;
    setActive(true);
    taps.current.count = 0;
    void Haptics.selectionAsync();
  }, []);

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
          flex(p, tick, true);
          confine(p, w, h, size);
          continue;
        }
        const result = advance(p, tick, w, h, size);
        update(trackToss(game.current, p.y, result.wall, result.floor));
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
    playing.current = true;
    setActive(true);
    const p = toy.current;
    p.landing = 0;
    p.vx = (p.x > 0 ? -1 : 1) * (340 + Math.random() * 430);
    p.vy = -740;
    p.omega = p.vx / 95;
    jolt(p, p.vx, p.vy);
    update(toss(newGame, p.y, p.vy));
    startLoop();
  }, [squash, squashVertical, startLoop, update]);

  const reset = useCallback(() => {
    stopLoop();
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
    const release = () => {
      if (!drag.current) return;
      const p = toy.current;
      const v = throwVelocity(drag.current.samples, Date.now());
      p.vx = v.vx;
      p.vy = v.vy;
      update(toss(game.current, p.y, p.vy));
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
        p.landing = 0;
        const caught = grab(game.current);
        if (caught.score > game.current.score) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        update(caught);
        playing.current = true;
        setActive(true);
        taps.current.count = 0;
        drag.current = { x: p.x, y: p.y, last: Date.now(), samples: [{ x: 0, y: 0, time: Date.now() }] };
        jolt(p, -p.vx, -p.vy);
        p.speeds.tall += 285;
        p.speeds.paw -= 160;
        p.speeds.arm += 250;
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
        grab.samples.push({ x: g.dx, y: g.dy, time: grab.last });
        while (grab.samples.length > 2 && grab.samples[0]!.time < grab.last - 120) grab.samples.shift();
        p.x = grab.x + g.dx;
        p.y = grab.y + g.dy;
        confine(p, stage.current.w, stage.current.h, size);
        publish();
      },
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    });
  }, [size, startLoop, publish, update]);

  return {
    startGame,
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
    layout,
    size,
    originY,
    chatProgress,
    round,
    best,
    panHandlers: panResponder.panHandlers,
  };
}
