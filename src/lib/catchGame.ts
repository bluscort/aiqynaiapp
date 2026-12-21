// A toss must actually rise before it can be counted. Re-grabbing a falling
// rabbit after it has bounced or merely tapping a held toy earns nothing.
export type CatchGame = {
  phase: 'ready' | 'held' | 'air' | 'miss';
  score: number;
  startY: number;
  eligible: boolean;
  miss: 'wall' | 'floor' | null;
};

export const newGame: CatchGame = { phase: 'ready', score: 0, startY: 0, eligible: false, miss: null };

export function grab(game: CatchGame): CatchGame {
  const scored = game.phase === 'air' && game.eligible;
  return { ...newGame, phase: 'held', score: game.phase === 'miss' ? 0 : game.score + Number(scored) };
}

export function toss(game: CatchGame, y: number, vy: number): CatchGame {
  return { ...game, phase: 'air', startY: vy < -250 ? y : -Infinity, eligible: false };
}

export function trackToss(game: CatchGame, y: number, wall: boolean, floor: boolean): CatchGame {
  if (game.phase !== 'air') return game;
  if (wall || floor) return { ...game, phase: 'miss', miss: wall ? 'wall' : 'floor', eligible: false };
  if (!game.eligible && game.startY - y >= 30) return { ...game, eligible: true };
  return game;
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
