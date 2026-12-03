import type { L10n } from '@/i18n/types';

export type Subject =
  | 'math'
  | 'physics'
  | 'informatics'
  | 'chemistry'
  | 'biology'
  | 'geography'
  | 'history'
  | 'reading';

export type ComboId = 'math-phys' | 'math-inf' | 'bio-chem' | 'math-geo';

export interface Combo {
  id: ComboId;
  short: L10n;
  subjects: [Subject, Subject];
}

export const COMBOS: Combo[] = [
  { id: 'math-phys', short: { ru: 'Физ-Мат', kk: 'Физ-Мат', en: 'Math-Phys' }, subjects: ['math', 'physics'] },
  { id: 'math-inf', short: { ru: 'Мат-Инф', kk: 'Мат-Инф', en: 'Math-CS' }, subjects: ['math', 'informatics'] },
  { id: 'bio-chem', short: { ru: 'Био-Хим', kk: 'Био-Хим', en: 'Bio-Chem' }, subjects: ['biology', 'chemistry'] },
  { id: 'math-geo', short: { ru: 'Мат-Гео', kk: 'Мат-Гео', en: 'Math-Geo' }, subjects: ['math', 'geography'] },
];

export const getCombo = (id: ComboId): Combo => COMBOS.find((c) => c.id === id) ?? COMBOS[0]!;

export const SUBJECTS: Subject[] = [
  'math',
  'physics',
  'informatics',
  'chemistry',
  'biology',
  'geography',
  'history',
  'reading',
];

export const SUBJECT_LABELS: Record<Subject, L10n> = {
  math: { ru: 'Математика', kk: 'Математика', en: 'Mathematics' },
  physics: { ru: 'Физика', kk: 'Физика', en: 'Physics' },
  informatics: { ru: 'Информатика', kk: 'Информатика', en: 'Computer Science' },
  chemistry: { ru: 'Химия', kk: 'Химия', en: 'Chemistry' },
  biology: { ru: 'Биология', kk: 'Биология', en: 'Biology' },
  geography: { ru: 'География', kk: 'География', en: 'Geography' },
  history: { ru: 'История КЗ', kk: 'Қазақстан тарихы', en: 'History of KZ' },
  reading: { ru: 'Грамотность', kk: 'Сауаттылық', en: 'Literacy' },
};

export const SUBJECT_SHORT: Record<Subject, L10n> = {
  math: { ru: 'Мат', kk: 'Мат', en: 'Math' },
  physics: { ru: 'Физ', kk: 'Физ', en: 'Phys' },
  informatics: { ru: 'Инф', kk: 'Инф', en: 'CS' },
  chemistry: { ru: 'Хим', kk: 'Хим', en: 'Chem' },
  biology: { ru: 'Био', kk: 'Био', en: 'Bio' },
  geography: { ru: 'Гео', kk: 'Гео', en: 'Geo' },
  history: { ru: 'Ист', kk: 'Тар', en: 'Hist' },
  reading: { ru: 'Грам', kk: 'Сауат', en: 'Lit' },
};
