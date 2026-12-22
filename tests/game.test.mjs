// Run with node --experimental-strip-types --test tests/game.test.mjs
import { newGame, grab, toss, trackToss, throwVelocity } from '../src/lib/catchGame.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { BATTLE_MS, startDuel, stepDuel } from '../src/lib/duel.ts';
import { newPlush, jolt, advance, flex, confine } from '../src/lib/plush.ts';
import { journeyFromXp, levelFromXp, STAGE_COUNT } from '../src/lib/progression.ts';
import { starColor, streakColor } from '../src/lib/rewardColors.ts';
import { STATIC_QUESTIONS } from '../src/data/questions.ts';
import { duelParams } from '../supabase/functions/leaderboard/duel.ts';

test('the flame changes on each fifth streak day, including after a full palette cycle', () => {
  assert.notDeepEqual(streakColor(0), streakColor(1));
  assert.equal(streakColor(1), streakColor(4));
  assert.equal(streakColor(1), streakColor(30));
  for (let day = 1; day <= 365; day++) {
    const color = streakColor(day);
    assert.notDeepEqual(color, starColor);
    assert.notDeepEqual(color, streakColor(0));
    if (day % 5 === 0) assert.notDeepEqual(color, streakColor(day - 1));
    else if (day > 1) assert.deepEqual(color, streakColor(day - 1));
  }
});

test('home scenes switch exactly at levels 50 and 100 and stay unlocked', () => {
  for (const [xp, level, id, index, remaining] of [
    [0, 1, 'orchard', 0, 19600],
    [19599, 49, 'orchard', 0, 1],
    [19600, 50, 'harbor', 1, 20000],
    [39599, 99, 'harbor', 1, 1],
    [39600, 100, 'skyCity', 2, 20000],
    [52000, 131, 'skyCity', 2, 7600],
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
  assert.equal(journeyFromXp(39600).progress, 0);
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

test('the picture grows in ten stages in each location, then reaches a real ending', () => {
  for (const [begin, finish] of [
    [0, 19200],
    [19600, 39200],
    [39600, 59600],
  ]) {
    assert.equal(journeyFromXp(begin).stage, 0);
    assert.equal(journeyFromXp(begin + 49).stageRemaining, 1);
    assert.equal(journeyFromXp(begin + 50).stage, 1);
    assert.equal(journeyFromXp(begin + 300).stage, 2);
    assert.equal(journeyFromXp(finish - 1).stage, STAGE_COUNT - 1);
    assert.equal(journeyFromXp(finish).stage, STAGE_COUNT);
    assert.equal(journeyFromXp(finish).stageRemaining, 0);
    for (let xp = begin; xp <= finish; xp += 100) {
      const { stageProgress, progress } = journeyFromXp(xp);
      assert.ok(stageProgress >= 0 && stageProgress <= 1 && progress >= 0 && progress <= 1);
    }
  }
  assert.equal(journeyFromXp(90000).progress, 1);
});

test('one catch per upward toss, no points for taps, drops or rebounds', () => {
  let round = grab(newGame);
  assert.equal(grab(toss(round, 80, -800)).score, 0);
  assert.equal(grab(trackToss(toss(round, 80, 50), 40, false, false)).score, 0);
  for (let n = 1; n <= 4; n++) {
    round = grab(trackToss(toss(round, 80, -800), 30, false, false));
    assert.equal(round.score, n);
    assert.equal(grab(round).score, n);
  }
  for (const wall of [true, false]) {
    const hit = trackToss(toss(round, 20, -400), -30, wall, !wall);
    assert.equal(hit.miss, wall ? 'wall' : 'floor');
    assert.equal(hit.score, 4);
    assert.equal(grab(hit).score, 0);
  }
});

test('the held toy hangs down and can land over the bottom navigation', () => {
  const p = newPlush();
  p.originY = -35;
  for (let i = 0; i < 180; i++) flex(p, 1 / 120, true);
  assert.ok(p.pose.tall > 90 && p.pose.paw < -40 && p.pose.arm > 50);
  assert.ok(p.pose.left < -10 && p.pose.right > 10);
  p.y = 1000;
  confine(p, 390, 844, 180);
  const center = 844 / 2 + p.originY + p.y;
  assert.ok(center > 750 && center < 790);
});

test('an actual toss can be caught before landing and side impacts end the round', () => {
  const p = Object.assign(newPlush(), { vy: -760 });
  let game = toss(grab(newGame), p.y, p.vy);
  for (let i = 0; i < 60; i++) {
    const hit = advance(p, 1 / 120, 390, 844, 184);
    game = trackToss(game, p.y, hit.wall, hit.floor);
  }
  assert.equal(grab(game).score, 1);
  p.vx = 2000;
  for (let i = 0; i < 24; i++) {
    const hit = advance(p, 1 / 120, 390, 844, 184);
    game = trackToss(game, p.y, hit.wall, hit.floor);
  }
  assert.equal(game.miss, 'wall');
});

test('end of a flick keeps its momentum, but a deliberate pause drops straight down', () => {
  const samples = [
    { x: 160, y: 220, time: 5 },
    { x: 10, y: 80, time: 100 },
    { x: 5, y: 20, time: 160 },
    { x: 5, y: 19, time: 180 },
  ];
  const flick = throwVelocity(samples, 190);
  assert.ok(flick.vy < -700 && Math.abs(flick.vx) < 100);
  assert.deepEqual(throwVelocity(samples, 300), { vx: 0, vy: 0 });
  assert.deepEqual(throwVelocity([], 300), { vx: 0, vy: 0 });
});

test('a dropped toy folds onto either side at the physical screen edge, then unfolds when picked up', () => {
  const sides = new Set();
  for (const [width, height, size] of [[375, 667, 118], [393, 852, 185], [430, 932, 196]]) {
    for (const vx of [-400, 0, 400]) {
      const p = Object.assign(newPlush(), { vx, vy: 1250, omega: (vx + 350) / 130, originY: -46 });
      let resting = false;
      for (let i = 0; i < 600 && !resting; i++) resting = advance(p, 1 / 120, width, height, size).resting;
      assert.ok(resting);
      assert.ok(Math.abs(Math.cos(p.spin)) < 0.25);
      sides.add(Math.sign(p.spin));
      const gap = (height / 2 - p.originY - p.y) * 400 / size;
      assert.ok(gap > 78 && gap < 85, 'body and head should touch the floor');
      assert.equal(p.y, confine(p, width, height, size).maxY);
      assert.ok(Math.abs(p.pose.left - p.pose.right) > 8);
      assert.ok(Math.abs(p.pose.arm - p.pose.paw) > 120);
      p.landing = p.spin = 0;
      for (let i = 0; i < 180; i++) flex(p, 1 / 120, true);
      assert.ok(Math.abs(p.pose.fold) < 0.01);
      assert.ok(p.pose.left < 0 && p.pose.right > 0);
    }
  }
  assert.equal(sides.size, 2);
});

test('the server supplies one shuffled set for everyone without revealing explanations', () => {
  const invite = duelParams('host', { command: 'invite', target: '123456789a', p_questions: [] });
  const quiz = invite.p_questions;
  assert.equal(quiz.length, 5);
  assert.equal(new Set(quiz.map(q => q.ru.q)).size, 5);
  for (const q of quiz) {
    const source = STATIC_QUESTIONS.find(s => s.ru.q === q.ru.q);
    assert.ok(source);
    for (const lang of ['ru', 'en', 'kk']) {
      assert.equal(q[lang].options[q.answer], source[lang].options[source.answer]);
      assert.equal(q[lang].explain, undefined);
      assert.deepEqual(q[lang].options.toSorted(), source[lang].options.toSorted());
    }
  }
});

test('duel commands validate the round and choice and ignore forged scores or player ids', () => {
  const id = '20d10a44-a181-4034-8ebf-68e3ce8025fe';
  const cmd = { command: 'answer', id, turn: 4, choice: 0, p_hash: 'guest', score: 900 };
  assert.deepEqual(duelParams('host', cmd), { p_hash: 'host', p_action: 'answer', p_id: id, p_turn: 4, p_choice: 0 });
  for (const patch of [{ id: '-'.repeat(36) }, { turn: 5 }, { turn: -1 }, { choice: 4 }, { choice: 1.2 }, { command: 'win' }]) {
    assert.equal(duelParams('host', { ...cmd, ...patch }), null);
  }
});
