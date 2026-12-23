// The torso carries the momentum. Each soft joint trails it with its own
// angular spring. Coordinates are screen points, seconds and degrees.
const springs = {
  head: { stiffness: 154, damping: 11, limit: 35 },
  tall: { stiffness: 88, damping: 8, limit: 150 },
  floppy: { stiffness: 74, damping: 6, limit: 148 },
  paw: { stiffness: 130, damping: 10, limit: 135 },
  arm: { stiffness: 112, damping: 9, limit: 135 },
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
  return { x: 0, y: 0, originY: 0, shoes: false, grounded: 0, spin: 0, vx: 0, vy: 0, omega: 0, pose: { ...relaxed }, speeds: empty() };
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

// Coordinates relative to the centre of the 400 × 400 drawing, excluding the shadow.
const contours = {
  body: [-32,9, -56,46, -65,63, -65,92, -50,112, -24,124, 0,127, 28,125, 50,111, 61,94, 63,74, 59,51, 29,13],
  head: [-92,-32, -90,-12, -79,8, -60,22, -38,33, -12,38, 15,37, 40,30, 63,17, 78,-2, 83,-21, 81,-37, 74,-60, 57,-84, 34,-99, -7,-110, -48,-97, -80,-75],
  tall: [1,-90, 2,-131, 20,-172, 42,-188, 59,-187, 74,-175, 77,-158, 72,-140, 56,-124, 29,-81],
  floppy: [-35,-89, -61,-118, -75,-127, -102,-120, -122,-96, -136,-42, -137,-26, -136,-16, -121,0, -106,0, -92,-7, -76,-48, -68,-96],
  paw: [-43,28, -58,36, -98,64, -114,80, -109,95, -103,102, -89,104, -74,100, -30,63, -24,49, -28,35],
  arm: [37,27, 62,33, 88,15, 101,-6, 115,-5, 126,2, 129,16, 125,29, 113,46, 68,70, 33,64, 20,54, 20,38],
  left: [-38,104, -44,140, -68,156, -60,172, -45,175, -30,172, -19,171, -9,153, 0,119],
  right: [4,118, 11,146, 20,165, 41,170, 54,165, 67,158, 69,147, 60,135, 42,132, 36,105],
};

const shoes = {
  left: [-43,108, -46,130, -75,145, -80,161, -74,174, -45,177, -4,173, -3,154, -8,110],
  right: [43,103, 46,125, 75,140, 80,156, 74,169, 45,172, 4,168, 3,149, 8,105],
};
function outline(p: Plush, part: Part) {
  return p.shoes && (part === 'left' || part === 'right') ? shoes[part] : contours[part];
}
const rad = Math.PI / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
type Part = keyof typeof contours;
const isFoot = (part: Part) => part === 'left' || part === 'right';
// Stitched pivots and the initial angle of each SVG layer, relative to the drawing centre.
export const pivots: Record<Part, [number, number, number]> = {
  body: [0, 0, 0], head: [0, -20, 0], tall: [16, -94, 9], floppy: [-52, -88, 0],
  paw: [-45, 46, 0], arm: [40, 45, 48], left: [-22, 110, 0], right: [22, 110, 0],
};
const parts = Object.keys(pivots) as Part[];
const isEar = (key: Part) => key === 'tall' || key === 'floppy';

// Use the same transform for finger picking, the pin constraint and edge contacts.
// Each ear inherits the head's rotation before the whole toy turns.
function frame(p: Plush, part: Part) {
  const [x, y, base] = pivots[part];
  const parent = p.spin + (isEar(part) ? p.pose.head * rad : 0);
  const c = Math.cos(parent), s = Math.sin(parent);
  const angle = parent + (part === 'body' ? 0 : base + p.pose[part]) * rad;
  return {
    x: x * c - (y + 20) * s + 20 * Math.sin(p.spin),
    y: x * s + (y + 20) * c - 20 * Math.cos(p.spin),
    c: Math.cos(angle), s: Math.sin(angle),
  };
}

type Pin = { part: Part; u: number; v: number };
export function pinOffset(p: Plush, pin: Pin, size: number) {
  const f = frame(p, pin.part);
  return {
    x: (f.x + pin.u * f.c - pin.v * f.s) * size / 400,
    y: (f.y + pin.u * f.s + pin.v * f.c) * size / 400,
  };
}

// Distance to the actual ink, including irregular shapes like the bent ear.
function distance(points: number[], x: number, y: number) {
  let inside = false, best = Infinity;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const a = points[j], b = points[j + 1];
    const dx = points[i] - a, dy = points[i + 1] - b;
    if ((b > y) !== (points[i + 1] > y) && x < a + dx * (y - b) / dy) inside = !inside;
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(a + t * dx - x, b + t * dy - y));
  }
  return inside ? 0 : best;
}

export function gripAt(p: Plush, x: number, y: number, size: number) {
  const dx = (x - p.x) * 400 / size, dy = (y - p.y) * 400 / size;
  let nearest = Infinity;
  let pin: Pin = { part: 'body', u: 0, v: 0 };
  for (const part of parts) {
    const f = frame(p, part);
    const u = (dx - f.x) * f.c + (dy - f.y) * f.s;
    const v = (dy - f.y) * f.c - (dx - f.x) * f.s;
    const d = distance(outline(p, part), u + pivots[part][0], v + pivots[part][1]);
    if (d < nearest) {
      pin = { part, u, v };
      nearest = d;
    }
    if (!d) break;
  }
  // The line from the held joint to the centre of mass hangs vertically.
  const { part, u, v } = pin;
  const direct = part === 'body' || part === 'head';
  const [ax, ay] = pivots[part];
  const tilt = direct ? Math.atan2(-u, (part === 'body' ? 88 : 25) - ay - v) : Math.atan2(-ax, 25 - ay);
  return { ...pin, x, y, tilt, contact: 0 };
}
export type Grip = ReturnType<typeof gripAt>;

export function throwSpin(p: Plush, pin: Grip, size: number) {
  const arm = pinOffset(p, pin, size);
  // An upward flick at either side should spin the toy without needing
  // enough sideways velocity to immediately hit the wall.
  const torque = (arm.x * p.vy - arm.y * p.vx) / (size * (p.vy < -250 ? 14 : 48));
  return clamp(p.omega + torque + p.vx / 280, p.vy < -250 ? 18 : 14);
}

export function hang(p: Plush, grip: Grip, dt: number, width: number, height: number, size: number) {
  p.grounded = 0;
  const swing = wrap(grip.tilt - p.spin) + clamp(p.vx / 2300, 0.65);
  const load = Math.abs(grip.contact);
  // A foot starts almost directly below the centre of mass. Gravity has
  // very little leverage there, then accelerates the torso through the arc.
  const foot = isFoot(grip.part);
  const pull = foot ? 4 * swing + 22 * Math.sin(swing) : 76 * swing;
  const torque = (1 - load) * pull + (load ? grip.contact * tippingTorque(p) : 0);
  const damping = foot ? 7.5 + 5.5 * load : 13;
  p.omega += (torque - damping * p.omega) * dt;
  p.spin += p.omega * dt;
  flex(p, dt, true, grip);
  const offset = pinOffset(p, grip, size);
  p.x = grip.x - offset.x;
  p.y = grip.y - offset.y;
  const desiredY = p.y;
  const { maxY } = confine(p, width, height, size);
  // As the hand lowers the toy onto the floor, gradually transfer its weight
  // to the contact instead of waiting for the finger to let go.
  const pressure = Math.max(0, Math.min(1, (desiredY - maxY) / (size * 0.13)));
  const side = Math.sign(grip.contact || Math.sin(p.spin + 0.12 * p.omega)) || (p.x < 0 ? -1 : 1);
  grip.contact = side * pressure;
}

function tippingTorque(p: Plush) {
  return clamp((lowest(p, 'body') - lowest(p, 'head')) * 0.92, 56);
}

function lowest(p: Plush, part: Part) {
  const f = frame(p, part);
  const points = outline(p, part), [x, y] = pivots[part];
  let bottom = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    bottom = Math.max(bottom, f.y + (points[i] - x) * f.s + (points[i + 1] - y) * f.c);
  }
  return bottom;
}

// Where the floor interrupts a relaxed limb, turn it just far enough to lie flat.
// Solve each point's allowed vertical reach around its joint, in drawing units.
function floorAngle(p: Plush, part: Joint, floor: number) {
  let target = 0;
  const f = frame(p, part);
  const points = outline(p, part), [x, y] = pivots[part];
  const base = Math.atan2(f.s, f.c) - p.pose[part] * rad;
  const direction = isEar(part) || part === 'paw' || part === 'left' ? -1 : 1;
  const reach = Math.max(0, floor - f.y);
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i] - x, dy = points[i + 1] - y;
    const r = Math.hypot(dx, dy);
    if (r <= reach) continue;
    const delta = wrap(base + target * rad + Math.atan2(dy, dx) - Math.PI / 2);
    const arc = Math.acos(reach / r);
    if (Math.abs(delta) < arc) target += (direction * arc - delta) / rad;
  }
  return target;
}

export function flex(p: Plush, dt: number, held = false, grip?: Grip) {
  const c = Math.cos(p.spin), s = Math.sin(p.spin);
  const x = clamp((p.vx * c + p.vy * s) / 1400, 1);
  const y = clamp((p.vy * c - p.vx * s) / 1400, 1);
  const spin = clamp(p.omega / 10, 1);
  // Project gravity into the local axes. When upside down the arms swing
  // toward the ears, without wrapping discontinuously at half a turn.
  const legSwing = -38 * s + x * 36 - spin * 10;
  const target = held ? {
    head: grip && isEar(grip.part) ? 0 : 6 - 18 * s - x * 14,
    tall: 34 + 66 * c - 19 * s - x * 38 + y * 18,
    floppy: 35 - 58 * c - 55 * s - x * 33 - y * 12,
    paw: Math.max(-26, Math.min(65, 9 - 49 * c - 39 * s + x * 48 + y * 26)),
    arm: Math.min(42, Math.max(-58, -10 + 64 * c - 26 * s + x * 53 - y * 31)),
    left: legSwing + 3 + y * 20,
    right: legSwing - 3 - y * 22,
  } : {
    head: -10 * x - 6 * spin,
    tall: -32 * x - 22 * spin + 16 * y,
    floppy: 21 * x - 13 * spin + 26 * y,
    paw: 52 * y + 30 * x - 32 * spin,
    arm: -56 * y + 35 * x - 37 * spin,
    left: 35 * x + 30 * y - 25 * spin,
    right: 44 * x - 31 * y - 23 * spin,
  };
  if (grip && grip.part !== 'body') {
    const { part, u, v, tilt } = grip;
    // Extend only the part being held. Other joints still respond to gravity.
    const axis = Math.atan2(v, u) + pivots[part][2] * rad;
    const trail = isFoot(part) ? 0.1 : 0.32;
    target[part] = part === 'head' ? 0 :
      (wrap(-Math.PI / 2 - tilt - axis) + trail * wrap(tilt - p.spin)) / rad;
  }
  const contact = grip?.contact ?? p.grounded;
  if (contact) {
    const support = Math.max(lowest(p, 'body'), lowest(p, 'head'));
    for (const key of joints) {
      if (key === 'head' || key === grip?.part) continue;
      const flat = floorAngle(p, key, support);
      target[key] += (flat - target[key]) * Math.abs(contact);
    }
    // The trailing foot yields to the supporting one so their soles don't cross.
    if (contact > 0 && grip?.part !== 'left') target.left = Math.max(target.left, target.right - 5);
    if (contact < 0 && grip?.part !== 'right') target.right = Math.min(target.right, target.left + 5);
  }
  p.pose.flinch = Math.max(0, p.pose.flinch - dt * 5);
  let moving = p.pose.flinch > 0;
  for (const key of joints) {
    const { stiffness, damping, limit } = springs[key];
    const displacement = clamp(target[key], limit) - p.pose[key];
    const drag = contact ? 20 : grip?.part === key ? 17 : damping;
    const speed = p.speeds[key] + (displacement * stiffness - drag * p.speeds[key]) * dt;
    const next = p.pose[key] + speed * dt;
    p.pose[key] = clamp(next, limit);
    p.speeds[key] = Math.abs(next) > limit ? 0 : speed;
    if (Math.abs(speed) > 2 || Math.abs(displacement) > 0.4) moving = true;
  }
  return moving;
}

export function confine(p: Plush, width: number, height: number, size: number) {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const part of parts) {
    const f = frame(p, part);
    const points = outline(p, part), [x, y] = pivots[part];
    for (let i = 0; i < points.length; i += 2) {
      const dx = points[i] - x, dy = points[i + 1] - y;
      const u = f.x + dx * f.c - dy * f.s, v = f.y + dx * f.s + dy * f.c;
      left = Math.min(left, u - 1);
      right = Math.max(right, u + 1);
      top = Math.min(top, v - 1);
      bottom = Math.max(bottom, v + 1);
    }
  }
  const scale = size / 400;
  const minX = -width / 2 - left * scale, maxX = width / 2 - right * scale;
  const minY = -height / 2 - p.originY - top * scale, maxY = height / 2 - p.originY - bottom * scale;
  p.x = Math.max(minX, Math.min(maxX, p.x));
  p.y = Math.max(minY, Math.min(maxY, p.y));
  return { minX, maxX, minY, maxY };
}

export function advance(p: Plush, dt: number, width: number, height: number, size: number) {
  if (p.grounded) {
    // The heavier unsupported end rolls down until the head and belly share the load.
    // Never rewind spin or switch drawing layers at impact.
    p.omega += (p.grounded * tippingTorque(p) - 13 * p.omega) * dt;
    p.vx *= Math.exp(-9 * dt);
  } else {
    p.vx *= Math.exp(-0.22 * dt);
    p.omega *= Math.exp(-0.58 * dt);
  }
  p.vy += 1900 * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.spin += p.omega * dt;
  const moving = flex(p, dt);
  const b = confine(p, width, height, size);
  const wall = (p.x === b.maxX && p.vx > 0) || (p.x === b.minX && p.vx < 0);
  const floor = p.y === b.maxY && p.vy >= 0;
  const ceiling = p.y === b.minY && p.vy < 0;
  const vx = p.vx, vy = p.vy;
  if (p.grounded) {
    if (floor) p.vy = 0;
    if (wall) p.vx = 0;
    const resting = floor && !moving && Math.abs(p.omega) < 0.015 && Math.abs(p.vx) < 1;
    if (resting) p.omega = p.vx = 0;
    return { speed: 0, wall, floor, vertical: true, resting };
  }
  const speedX = wall ? Math.abs(vx) : 0;
  const speedY = floor || ceiling ? Math.abs(vy) : 0;
  if (wall) {
    p.vx = -vx * 0.69;
    p.omega = clamp(-0.55 * p.omega + (Math.sign(vx) * vy) / 190, 13);
  }
  if (floor || ceiling) {
    p.vy = -vy * (floor ? 0.26 : 0.61);
    p.vx *= floor ? 0.76 : 0.91;
    p.omega = clamp(p.vx / (size * 0.53) + (floor ? 0.4 : 0.7) * p.omega, 12);
  }
  const speed = Math.max(speedX, speedY);
  if (speed > 115) jolt(p, p.vx - vx, p.vy - vy, true);
  if (floor && speedY < 390) {
    p.grounded = Math.sign(Math.sin(p.spin + 0.12 * p.omega)) || (p.x > 0 ? -1 : 1);
    p.vy = 0;
    p.omega = clamp(p.omega, 4);
  }
  return { speed, wall, floor, vertical: speedY >= speedX, resting: false };
}
