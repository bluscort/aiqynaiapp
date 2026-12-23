// A toss must actually rise before it can be counted. Re-grabbing a falling
// rabbit after it has bounced or merely tapping a held toy earns nothing.
export type CatchGame = {
  phase: 'ready' | 'held' | 'air' | 'miss';
  score: number;
  flips: number;
  direction: number;
  rotation: number;
  pendingBonus: number;
  startY: number;
  eligible: boolean;
  miss: 'wall' | 'floor' | null;
};

export const newGame: CatchGame = {
  phase: 'ready', score: 0, startY: 0, eligible: false, miss: null,
  flips: 0, direction: 0, rotation: 0, pendingBonus: 0,
};

export const flipMultiplier = (flips: number) => (Math.max(1, flips) + 4) / 5;

export function grab(game: CatchGame): CatchGame {
  const points = game.phase === 'air' && game.eligible ? 1 + game.pendingBonus : 0;
  return {
    ...newGame, phase: 'held', flips: game.flips, direction: game.direction,
    score: game.phase === 'miss' ? 0 : Math.round((game.score + points) * 10) / 10,
  };
}

export function toss(game: CatchGame, y: number, vy: number): CatchGame {
  return { ...game, phase: 'air', startY: vy < -250 ? y : -Infinity, eligible: false, rotation: 0, pendingBonus: 0 };
}

const turn = 2 * Math.PI;

export function trackToss(game: CatchGame, y: number, wall: boolean, floor: boolean, deltaSpin = 0): CatchGame {
  if (game.phase !== 'air') return game;
  if (wall || floor) return { ...newGame, score: game.score, phase: 'miss', miss: wall ? 'wall' : 'floor' };
  if (game.startY === -Infinity) return game;
  const eligible = game.eligible || game.startY - y >= 30;
  if (!deltaSpin && eligible === game.eligible) return game;
  // Count uninterrupted turns in either direction. A reversal loses the
  // partial arc, while completed flips stay in the combo until a miss.
  let rotation = (game.rotation * deltaSpin < 0 ? 0 : game.rotation) + deltaSpin;
  let { flips, direction, pendingBonus } = game;
  while (eligible && Math.abs(rotation) >= turn) {
    direction = Math.sign(rotation);
    rotation -= direction * turn;
    flips++;
    pendingBonus += flipMultiplier(flips);
  }
  return { ...game, eligible, rotation, flips, direction, pendingBonus };
}

export type TouchSample = { x: number; y: number; time: number };

/** A short history preserves the flick even when the last move is a tiny one. */
export function throwVelocity(samples: TouchSample[], time: number) {
  const end = samples[samples.length - 1];
  if (!end || time - end.time > 90) return { vx: 0, vy: 0 };
  const start = samples.find((s) => end.time - s.time <= 100);
  if (!start || start.time === end.time) return { vx: 0, vy: 0 };
  const scale = 1000 / Math.max(12, end.time - start.time);
  const vx = (end.x - start.x) * scale;
  const vy = (end.y - start.y) * scale;
  // Give a deliberate upward flick enough hang time to reach for the toy.
  return {
    vx: Math.max(-3100, Math.min(3100, vx)),
    vy: vy < -180 ? Math.max(-2000, Math.min(-670, vy)) : Math.min(3100, vy),
  };
}
