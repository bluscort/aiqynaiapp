export const XP_PER_LEVEL = 400;
export const levelFromXp = (xp: number) => Math.floor(xp / XP_PER_LEVEL) + 1;
const xpAtLevel = (level: number) => (level - 1) * XP_PER_LEVEL;

export const locations = [
  { id: 'orchard', level: 1, complete: 49 },
  { id: 'harbor', level: 50, complete: 99 },
  { id: 'skyCity', level: 100, complete: 150 },
] as const;
export type LocationId = (typeof locations)[number]['id'];

// Leave a full level to enjoy the finished picture before changing scenery.
const milestones = [50, 300, 1000, 2400, 4400, 7200, 10000, 13200, 16400];
export const STAGE_COUNT = milestones.length + 1;

/** Derive both the scenery and the route from saved XP, including partial levels. */
export function journeyFromXp(savedXp: number) {
  const xp = Math.max(0, savedXp);
  const level = levelFromXp(xp);
  const index = locations.filter((stop) => level >= stop.level).length - 1;
  const current = locations[index]!;
  const next = locations[index + 1];
  const start = xpAtLevel(current.level);
  const complete = xpAtLevel(current.complete);
  const goal = next ? xpAtLevel(next.level) : complete;
  const thresholds = [...milestones.map(offset => start + offset), complete];
  const stage = thresholds.filter(goalXp => xp >= goalXp).length;
  const previous = thresholds[stage - 1] ?? start;
  const upcoming = thresholds[stage];
  return {
    current,
    index,
    next,
    remaining: Math.max(0, goal - xp),
    progress: Math.min(1, (xp - start) / (goal - start)),
    stage,
    stageRemaining: upcoming ? upcoming - xp : 0,
    stageProgress: upcoming ? (xp - previous) / (upcoming - previous) : 1,
  };
}

export type Journey = ReturnType<typeof journeyFromXp>;
