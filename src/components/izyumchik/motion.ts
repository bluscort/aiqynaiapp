import type { Mood } from '@/lib/mascot';

export type Expression = Mood | 'thinking';

export const motion = {
  happy: { duration: 2320, lift: 26, head: -6, tall: 9, floppy: 4, arm: 0, paw: 0 },
  hungry: { duration: 3280, lift: 17, head: 1, tall: 20, floppy: -6, arm: 79, paw: -22 },
  critical: { duration: 3740, lift: 10, head: 5, tall: 62, floppy: -12, arm: 102, paw: -26 },
  thinking: { duration: 1560, lift: 19, head: -11, tall: -6, floppy: 0, arm: 46, paw: -8 },
};

// One turn is one rise and fall. The soft parts trail the body on the way up
// and swing past it on the way down. Angles are in degrees, lengths in SVG units.
export function poseAt(expression: Expression, turns: number, portrait: number) {
  'worklet';
  const base = motion[expression];
  const angle = turns * 2 * Math.PI;
  const rise = (1 - Math.cos(angle)) / 2;
  const swing = Math.sin(angle);
  const tired = expression === 'critical';
  const greeting = expression === 'happy';
  const wave = greeting ? 11 * rise * Math.sin(3 * angle) : 0;
  const blink = !tired && Math.abs(turns - 1.24) < 0.026;

  return {
    y: (6 - base.lift * rise) * (1 - 0.5 * portrait),
    legs: 3 * swing,
    arm: base.arm + wave + 4 * swing,
    paw: base.paw - 5 * swing,
    tall: base.tall + 7 * swing - 4 * rise,
    floppy: base.floppy - 6 * swing + 3 * rise,
    tilt: base.head + (tired ? 1 : 3) * Math.sin(angle - 0.4),
    blink,
    shadowScale: 1 - 0.22 * rise,
    shadowOpacity: (0.58 - rise * 0.25) * (1 - portrait),
    // The head turns into the chat avatar. Folded ears change its visual centre.
    zoom: 1 + portrait * (tired ? 0.3 : 0.46),
    headX: portrait * (tired ? 0 : 29),
    headY: portrait * (tired ? 56 : 98),
    bodyOpacity: Math.max(0, 1 - portrait * 1.8),
  };
}
