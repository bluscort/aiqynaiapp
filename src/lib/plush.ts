// The torso carries the momentum. Each soft joint trails it with its own
// angular spring. Coordinates are screen points, seconds and degrees.
const springs = {
  head: { stiffness: 154, damping: 11, limit: 35 },
  tall: { stiffness: 88, damping: 8, limit: 122 },
  floppy: { stiffness: 74, damping: 6, limit: 108 },
  paw: { stiffness: 130, damping: 10, limit: 92 },
  arm: { stiffness: 112, damping: 9, limit: 92 },
  left: { stiffness: 112, damping: 8, limit: 68 },
  right: { stiffness: 94, damping: 7, limit: 68 },
};
type Joint = keyof typeof springs;
const joints = Object.keys(springs) as Joint[];
const empty = () => ({ head: 0, tall: 0, floppy: 0, paw: 0, arm: 0, left: 0, right: 0 });
export const relaxed = { ...empty(), flinch: 0, fold: 0 };
export type PlushPose = typeof relaxed;
export const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(n, limit));

export function newPlush() {
  return { x: 0, y: 0, originY: 0, landing: 0, spin: 0, vx: 0, vy: 0, omega: 0, pose: { ...relaxed }, speeds: empty() };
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

// A soft toy has no rigid ankles. Its upper limbs fall across the torso and
// the lower pair fold against the ground. Angles are local to the stitched joints.
const onRight = { head: 4, tall: -31, floppy: -7, paw: -82, arm: 71, left: 13, right: 25 };
const onLeft = { head: 17, tall: 1, floppy: -62, paw: -55, arm: 88, left: -21, right: -10 };

export function flex(p: Plush, dt: number, held = false) {
  const c = Math.cos(p.spin),
    s = Math.sin(p.spin);
  const x = clamp((p.vx * c + p.vy * s) / 1400, 1);
  const y = clamp((p.vy * c - p.vx * s) / 1400, 1);
  const spin = clamp(p.omega / 10, 1);
  // While carried, the hanging limbs seek world-down even if the torso tilts.
  // On release the spring targets follow flight and rotation instead.
  const down = (-p.spin * 180) / Math.PI;
  const target = p.landing ? (p.landing > 0 ? onRight : onLeft) : held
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
  p.pose.fold += (Math.sign(p.landing) - p.pose.fold) * Math.min(1, dt * 10);
  p.pose.flinch = Math.max(0, p.pose.flinch - dt * 5);
  let moving = p.pose.flinch > 0;
  for (const key of joints) {
    const { stiffness, damping, limit } = springs[key];
    const displacement = target[key] - p.pose[key];
    const drag = p.landing ? damping + 5 : damping;
    const speed = p.speeds[key] + (displacement * stiffness - drag * p.speeds[key]) * dt;
    const angle = p.pose[key] + speed * dt;
    p.pose[key] = clamp(angle, limit);
    p.speeds[key] = Math.abs(angle) > limit ? -0.24 * speed : speed;
    if (Math.abs(speed) > 2 || Math.abs(displacement) > 0.4) moving = true;
  }
  return moving;
}

// Coordinates relative to the centre of the 400 × 400 drawing, excluding the shadow.
const contours = {
  body: [-65,63, -65,92, -50,112, -24,124, 0,127, 28,125, 50,111, 61,94, 63,74, 59,51],
  head: [-92,-32, -90,-12, -79,8, -60,22, -38,33, -12,38, 15,37, 40,30, 63,17, 78,-2, 83,-21, 81,-37, 74,-60, 57,-84, 34,-99, -7,-110, -48,-97, -80,-75],
  tall: [1,-90, 2,-131, 20,-172, 42,-188, 59,-187, 74,-175, 77,-158, 72,-140, 56,-124, 29,-81],
  floppy: [-35,-89, -61,-118, -75,-127, -102,-120, -122,-96, -136,-42, -137,-26, -136,-16, -121,0, -106,0, -92,-7, -76,-48, -68,-96],
  paw: [-30,28, -58,36, -98,64, -114,80, -109,95, -103,102, -89,104, -74,100, -24,62],
  arm: [27,29, 62,33, 88,15, 101,-6, 115,-5, 126,2, 129,16, 125,29, 113,46, 68,70, 36,64],
  left: [-38,104, -44,140, -68,156, -60,172, -45,175, -30,172, -19,171, -9,153, 0,119],
  right: [4,118, 11,146, 20,165, 41,170, 54,165, 67,158, 69,147, 60,135, 42,132, 36,105],
};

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
  // Contact samples on the ink outline. All pivots match the SVG artwork.
  const outline = (points: number[], x = 0, y = 0, angle = 0, head = false) => {
    const r = angle * Math.PI / 180;
    const cos = Math.cos(r), sin = Math.sin(r);
    for (let i = 0; i < points.length; i += 2) {
      const dx = points[i]! - x, dy = points[i + 1]! - y;
      const u = x + dx * cos - dy * sin, v = y + dx * sin + dy * cos;
      if (head) limb(0, -20, u, v + 20, a.head, 1);
      else include(u, v, 1);
    }
  };
  outline(contours.body);
  outline(contours.head, 0, -20, a.head);
  outline(contours.tall, 16, -94, 9 + a.tall, true);
  outline(contours.floppy, -52, -88, a.floppy, true);
  outline(contours.paw, -45, 46, a.paw);
  outline(contours.arm, 40, 45, 48 + a.arm);
  outline(contours.left, -22, 110, a.left);
  outline(contours.right, 22, 110, a.right);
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
  if (p.landing) {
    // Rotate about the contact, keeping the lowest moving joint on the floor.
    const delta = p.landing - p.spin;
    p.omega += (135 * delta - 20 * p.omega) * dt;
    p.spin += p.omega * dt;
    p.x += p.vx * dt;
    p.vx *= Math.exp(-8 * dt);
    const moving = flex(p, dt);
    const resting = !moving && Math.abs(delta) < 0.002 && Math.abs(p.omega) < 0.04 && Math.abs(p.vx) < 1;
    if (resting) {
      p.spin = p.landing;
      p.omega = p.vx = 0;
    }
    p.y = confine(p, width, height, size).maxY;
    return { speed: 0, wall: false, floor: true, vertical: true, resting };
  }
  p.vx *= Math.exp(-0.22 * dt);
  p.vy += 1900 * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.spin += p.omega * dt;
  flex(p, dt);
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
    p.vy = -vy * (floor ? 0.41 : 0.61);
    p.vx *= floor ? Math.exp(-4 * dt) : 0.91;
    p.omega = clamp(p.vx / (size * 0.42) - 0.25 * p.omega, 13);
  } else {
    p.omega *= Math.exp(-0.58 * dt);
  }
  const speed = Math.max(speedX, speedY);
  if (speed > 115) jolt(p, p.vx - vx, p.vy - vy, true);
  if (floor && speedY < 470) {
    p.spin = Math.atan2(Math.sin(p.spin), Math.cos(p.spin));
    const side = Math.sign(Math.sin(p.spin) + clamp(vx / 700, 0.6)) || (p.x > 0 ? -1 : 1);
    p.landing = side > 0 ? 1.38 : -1.37;
    p.vy = 0;
    p.omega = clamp(p.omega, 4);
  }
  return { speed, wall, floor, vertical: speedY >= speedX, resting: false };
}
