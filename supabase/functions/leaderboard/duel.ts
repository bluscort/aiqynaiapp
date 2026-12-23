import { STATIC_QUESTIONS } from '../../../src/data/questions.ts';
import { weaponFor } from '../../../src/lib/wardrobe.ts';

function shuffled<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

// The same five questions and option order for both devices, in each player's language.
// Explanations contain the solution, so never send them with a live question.
export function makeQuestions() {
  return shuffled([...STATIC_QUESTIONS]).slice(0, 5).map((q) => {
    const order = shuffled([0, 1, 2, 3]);
    const local = (lang: 'kk' | 'ru' | 'en') => ({
      q: q[lang].q, options: order.map(i => q[lang].options[i]),
    });
    return { subject: q.subject, ru: local('ru'), kk: local('kk'), en: local('en'), answer: order.indexOf(q.answer) };
  });
}

export function duelParams(hash: string, body: Record<string, unknown>) {
  const { command, id, target, turn, choice } = body;
  const base = { p_hash: hash, p_action: command };
  if (command === 'sync') return base;
  if (command === 'invite') {
    if (typeof target !== 'string' || !/^[a-f0-9]{10}$/.test(target)) return null;
    return { ...base, p_target: target, p_questions: makeQuestions(), p_weapon: weaponFor(body.weapon) };
  }
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) return null;
  if (command === 'answer') {
    if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn >= 5 ||
        typeof choice !== 'number' || !Number.isInteger(choice) || choice < 0 || choice >= 4) return null;
    return { ...base, p_id: id, p_turn: turn, p_choice: choice };
  }
  if (command === 'accept') return { ...base, p_id: id, p_weapon: weaponFor(body.weapon) };
  if (command === 'decline' || command === 'cancel' || command === 'dismiss') {
    return { ...base, p_id: id };
  }
  return null;
}
