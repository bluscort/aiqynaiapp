// Run with node --experimental-strip-types --test tests/game.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { BATTLE_MS, startDuel, stepDuel } from '../src/lib/duel.ts';
import { newPlush, jolt, advance } from '../src/lib/plush.ts';
import { journeyFromXp, levelFromXp } from '../src/lib/progression.ts';

test('home scenes switch exactly at levels 50 and 100 and stay unlocked', () => {
  for (const [xp, level, id, index, remaining] of [
    [0, 1, 'orchard', 0, 19600],
    [19599, 49, 'orchard', 0, 1],
    [19600, 50, 'harbor', 1, 20000],
    [39599, 99, 'harbor', 1, 1],
    [39600, 100, 'skyCity', 2, 0],
    [52000, 131, 'skyCity', 2, 0],
  ]) {
    const journey = journeyFromXp(xp);
    assert.equal(levelFromXp(xp), level);
    assert.deepEqual([journey.current.id, journey.index, journey.remaining], [id, index, remaining]);
  }
});

test('each route segment fills from XP, including progress within a level', () => {
  assert.equal(journeyFromXp(0).progress, 0);
  assert.equal(journeyFromXp(9800).progress, 0.5);
  assert.equal(journeyFromXp(19600).progress, 0);
  assert.equal(journeyFromXp(29600).progress, 0.5);
  assert.equal(journeyFromXp(39600).progress, 1);
  assert.equal(journeyFromXp(40000).next, undefined);
});

const correctBot = { answer: 1, botChoice: 1, delay: 4000 };
const wrongBot = { ...correctBot, botChoice: 2 };
const hit = { index: 0, choice: 1 };
const miss = { index: 0, choice: 3 };

test('first correct answer wins, even with a late timer and repeated taps', () => {
  const start = startDuel([correctBot], 0);
  const won = stepDuel(start, 3999, hit);
  assert.deepEqual(won.scores, { user: 1, bot: 0 });
  assert.deepEqual(stepDuel(won, 4100, hit).scores, won.scores);
  assert.deepEqual(won.userWins, [0]);
  const late = stepDuel(start, 4010, hit);
  assert.deepEqual(late.scores, { user: 0, bot: 1 });
  assert.equal(late.round.selected, null);
  assert.equal(late.finished, false);
  assert.equal(stepDuel(late, late.round.revealUntil).finished, true);
});

test('a miss uses up that turn, and two misses give nobody a point', () => {
  const waiting = stepDuel(startDuel([correctBot], 0), 100, miss);
  assert.equal(stepDuel(waiting, 300, hit).round.selected, miss.choice);
  assert.equal(stepDuel(waiting, 4000).round.winner, 'bot');
  const botMiss = stepDuel(startDuel([wrongBot], 0), 4000);
  assert.equal(botMiss.round.revealUntil, 0);
  assert.equal(stepDuel(botMiss, 5000, hit).round.winner, 'user');
  const draw = stepDuel(botMiss, 5000, miss);
  assert.deepEqual(draw.scores, { user: 0, bot: 0 });
  assert.ok(draw.round.revealUntil);
});

test('a previous question tap and an answer after the deadline cannot score', () => {
  let game = stepDuel(startDuel([wrongBot, correctBot], 0), BATTLE_MS - 3000, hit);
  game = stepDuel(game, game.round.revealUntil);
  assert.equal(game.round.index, 1);
  game = stepDuel(game, BATTLE_MS - 100, hit);
  assert.equal(game.round.selected, null);
  game = stepDuel(game, BATTLE_MS + 5000, { index: 1, choice: 1 });
  assert.equal(game.finished, true);
  assert.deepEqual(game.scores, { user: 1, bot: 0 });
});

test('the toy rebounds on both sides, flexes independent joints and comes to rest', () => {
  for (const vx of [-3300, 3300]) {
    const p = Object.assign(newPlush(), { vx, vy: -1100, omega: vx / 250 });
    jolt(p, vx, p.vy);
    let rest = false,
      wall = false,
      floor = false,
      flexed = false;
    for (let i = 0; i < 1200 && !rest; i++) {
      const previous = p.vx;
      const event = advance(p, 1 / 120, 390, 540, 184);
      assert.ok(Math.abs(p.x) < 195 && Math.abs(p.y) < 270);
      wall ||= previous * p.vx < 0;
      floor ||= event.vertical && event.speed > 300 && p.vy < 0;
      flexed ||= Math.abs(p.pose.left - p.pose.right) > 5 && Math.abs(p.pose.tall - p.pose.floppy) > 10;
      rest = event.resting;
    }
    assert.ok(wall && floor && flexed && rest);
    assert.equal(p.vy, 0);
  }
});
