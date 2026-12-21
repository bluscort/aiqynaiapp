export const BATTLE_MS = 60_000;
const REVEAL_MS = 1400;
export type Fighter = 'user' | 'bot';
export interface RoundPlan {
  answer: number;
  botChoice: number;
  delay: number;
}

export function planRound(answer: number, optionCount: number, length: number): RoundPlan {
  const miss = Math.floor(Math.random() * (optionCount - 1));
  return {
    answer,
    botChoice: Math.random() < 0.68 ? answer : miss < answer ? miss : miss + 1,
    // Allow reading time for longer questions before the opponent can win.
    delay: 3100 + Math.min(2800, 18 * length) + Math.round(Math.random() * 3000),
  };
}

function round(index: number, start: number) {
  return { index, start, selected: null as number | null, botAnswered: false, winner: null as Fighter | null, revealUntil: 0 };
}

export function startDuel(plans: RoundPlan[], now: number) {
  return {
    plans,
    now,
    deadline: now + BATTLE_MS,
    round: round(0, now),
    scores: { user: 0, bot: 0 },
    userWins: [] as number[],
    finished: false,
  };
}

export type Duel = ReturnType<typeof startDuel>;
export type Pick = { index: number; choice: number };

// Use the scheduled response instant even if the JS timer was delayed.
// A completed round is immutable until both characters finish their animations.
export function stepDuel(duel: Duel, now: number, pick?: Pick): Duel {
  if (duel.finished) return duel;
  const r = duel.round;
  const plan = duel.plans[r.index]!;
  const next = { ...duel, now };
  if (r.revealUntil) {
    if (now < r.revealUntil) return next;
    if (now >= duel.deadline || r.index + 1 === duel.plans.length) return { ...next, finished: true };
    return { ...next, round: round(r.index + 1, now) };
  }

  const botAt = r.start + plan.delay;
  const botAnswered = botAt <= now && botAt < duel.deadline;
  const botWon = botAnswered && plan.botChoice === plan.answer;
  const canChoose = !botWon && now < duel.deadline && r.selected === null && pick?.index === r.index;
  const selected = canChoose ? pick.choice : r.selected;
  const winner = botWon ? 'bot' : selected === plan.answer ? 'user' : null;
  const reveal = winner !== null || (botAnswered && selected !== null);
  if (winner) {
    next.scores = { ...duel.scores, [winner]: duel.scores[winner] + 1 };
    if (winner === 'user') next.userWins = [...duel.userWins, r.index];
  }
  next.round = { ...r, selected, botAnswered, winner, revealUntil: reveal ? now + REVEAL_MS : 0 };
  next.finished = !reveal && now >= duel.deadline;
  return next;
}
