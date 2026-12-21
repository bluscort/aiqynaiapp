// The torso carries the momentum. Each soft joint trails it with its own
// angular spring. Coordinates are screen points, seconds and degrees.
const springs = {
  head: { stiffness: 154, damping: 11, limit: 35 },
  tall: { stiffness: 88, damping: 8, limit: 122 },
  floppy: { stiffness: 74, damping: 6, limit: 75 },
  paw: { stiffness: 130, damping: 10, limit: 92 },
  arm: { stiffness: 112, damping: 9, limit: 92 },
  left: { stiffness: 112, damping: 8, limit: 68 },
  right: { stiffness: 94, damping: 7, limit: 68 },
};
type Joint = keyof typeof springs;
const joints = Object.keys(springs) as Joint[];
const empty = () => ({ head: 0, tall: 0, floppy: 0, paw: 0, arm: 0, left: 0, right: 0 });
export const relaxed = { ...empty(), flinch: 0 };
export type PlushPose = typeof relaxed;
export const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(n, limit));

export function newPlush() {
  return { x: 0, y: 0, originY: 0, spin: 0, vx: 0, vy: 0, omega: 0, pose: { ...relaxed }, speeds: empty() };
}
type Plush = ReturnType<typeof newPlush>;

// Resolve a jolt in the toy's local axes, even when it's upside down.
export function jolt(p: Plush, dx: number, dy: number, impact = false) {
  const c = Math.cos(p.spin),
    s = Math.sin(p.spin);
  const x = clamp(dx * c + dy * s, 2800),
    y = clamp(dy * c - dx * s, 2800);
  const v = p.speeds;
  v.head -= x * 0.14 + y * 0.05;
  v.tall -= x * 0.35 + y * 0.16;
  v.floppy += x * 0.16 + y * 0.29;
  v.paw += x * 0.19 + y * 0.31;
  v.arm += x * 0.23 - y * 0.34;
  v.left += x * 0.28 + y * 0.14;
  v.right += x * 0.23 - y * 0.18;
  if (impact) p.pose.flinch = Math.min(1, Math.hypot(x, y) / 1150);
}

export function flex(p: Plush, dt: number, held = false) {
  const c = Math.cos(p.spin),
    s = Math.sin(p.spin);
  const x = clamp((p.vx * c + p.vy * s) / 1400, 1);
  const y = clamp((p.vy * c - p.vx * s) / 1400, 1);
  const spin = clamp(p.omega / 10, 1);
  // While carried, the hanging limbs seek world-down even if the torso tilts.
  // On release the spring targets follow flight and rotation instead.
  const down = (-p.spin * 180) / Math.PI;
  const target = held
    ? {
        head: 11 + down * 0.32 - x * 14,
        tall: 99 + down * 0.42 - x * 38 + y * 18,
        floppy: -18 + down * 0.48 - x * 33 - y * 12,
        paw: -46 + down + x * 48 + y * 26,
        arm: 60 + down + x * 53 - y * 31,
        left: -17 + down + x * 38 + y * 22,
        right: 19 + down + x * 46 - y * 25,
      }
    : {
        head: -10 * x - 6 * spin,
        tall: -32 * x - 22 * spin + 16 * y,
        floppy: 21 * x - 13 * spin + 26 * y,
        paw: 52 * y + 30 * x - 32 * spin,
        arm: -56 * y + 35 * x - 37 * spin,
        left: 35 * x + 30 * y - 25 * spin,
        right: 44 * x - 31 * y - 23 * spin,
      };
  p.pose.flinch = Math.max(0, p.pose.flinch - dt * 5);
  let moving = p.pose.flinch > 0;
  for (const key of joints) {
    const { stiffness, damping, limit } = springs[key];
    const displacement = target[key] - p.pose[key];
    const speed = p.speeds[key] + (displacement * stiffness - damping * p.speeds[key]) * dt;
    const angle = p.pose[key] + speed * dt;
    p.pose[key] = clamp(angle, limit);
    p.speeds[key] = Math.abs(angle) > limit ? -0.24 * speed : speed;
    if (Math.abs(speed) > 2 || Math.abs(displacement) > 0.4) moving = true;
  }
  return moving;
}

// A slender toy touches the floor much sooner on its feet than on its side.
// The circles below approximate the skull, belly, ear tips, paws and shoes.
export function confine(p: Plush, width: number, height: number, size: number) {
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0;
  const c = Math.cos(p.spin),
    s = Math.sin(p.spin);
  const include = (x: number, y: number, radius: number) => {
    const u = x * c - y * s,
      v = x * s + y * c;
    left = Math.min(left, u - radius);
    right = Math.max(right, u + radius);
    top = Math.min(top, v - radius);
    bottom = Math.max(bottom, v + radius);
  };
  const a = p.pose;
  const limb = (x: number, y: number, dx: number, dy: number, angle: number, radius: number) => {
    const r = (angle * Math.PI) / 180;
    include(x + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r), radius);
  };
  include(0, -32, 81);
  include(0, 65, 65);
  // Ear tips rotate around their own roots, then around the head joint.
  const ear = (x: number, y: number, dx: number, dy: number, angle: number, radius: number) => {
    const r = (angle * Math.PI) / 180;
    limb(0, -20, x + dx * Math.cos(r) - dy * Math.sin(r), y + dx * Math.sin(r) + dy * Math.cos(r), a.head, radius);
  };
  ear(16, -74, 33, -65, 9 + a.tall, 29);
  ear(-52, -68, -59, 59, a.floppy, 31);
  ear(-52, -68, -34, -8, a.floppy, 32);
  limb(-45, 46, -50, 35, a.paw, 21);
  limb(40, 45, 70, -35, 48 + a.arm, 21);
  limb(-22, 110, -19, 46, a.left, 21);
  limb(22, 110, 20, 42, a.right, 22);
  const scale = size / 400;
  const minX = -width / 2 - left * scale,
    maxX = width / 2 - right * scale;
  const minY = -height / 2 - p.originY - top * scale,
    maxY = height / 2 - p.originY - bottom * scale;
  p.x = Math.max(minX, Math.min(maxX, p.x));
  p.y = Math.max(minY, Math.min(maxY, p.y));
  return { minX, maxX, minY, maxY };
}

export function advance(p: Plush, dt: number, width: number, height: number, size: number) {
  p.vx *= Math.exp(-0.22 * dt);
  p.vy += 1900 * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.spin += p.omega * dt;
  const moving = flex(p, dt);
  const b = confine(p, width, height, size);
  const wall = (p.x === b.maxX && p.vx > 0) || (p.x === b.minX && p.vx < 0);
  const floor = p.y === b.maxY && p.vy >= 0;
  const ceiling = p.y === b.minY && p.vy < 0;
  const vx = p.vx,
    vy = p.vy;
  const speedX = wall ? Math.abs(vx) : 0;
  const speedY = floor || ceiling ? Math.abs(vy) : 0;
  if (wall) {
    p.vx = -vx * 0.69;
    p.omega = clamp(-0.55 * p.omega + (Math.sign(vx) * vy) / 190, 13);
  }
  if (floor || ceiling) {
    p.vy = floor && vy < 115 ? 0 : -vy * 0.61;
    p.vx *= floor ? Math.exp(-4 * dt) : 0.91;
    p.omega = clamp(p.vx / (size * 0.42) - 0.25 * p.omega, 13);
  } else {
    p.omega *= Math.exp(-0.58 * dt);
  }
  const speed = Math.max(speedX, speedY);
  if (speed > 115) jolt(p, p.vx - vx, p.vy - vy, true);
  const resting = floor && p.vy === 0 && Math.abs(p.vx) < 12;
  if (resting) p.vx = p.omega = 0;
  return { speed, wall, floor, vertical: speedY >= speedX, resting: resting && !moving };
}
