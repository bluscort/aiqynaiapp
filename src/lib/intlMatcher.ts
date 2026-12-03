import { resolveTarget } from '@/data/target';
import {
  countryName,
  topWorldUniversities,
  type WorldUniversity,
} from '@/data/worldUniversities';
import { translate, type Lang } from '@/i18n';
import { grantProbability, pct, tierOf, type Tier } from './matcher';

/**
 * Smart Matcher for universities abroad: SAT (USA), IELTS and TOEFL.
 *
 * UniPage has rankings and tuition but no admission requirements, so the required score
 * is ESTIMATED from the university's best global rank (QS / THE / ARWU). The bands below
 * follow typical published figures (SAT middle-50% of admitted students, minimum IELTS /
 * TOEFL for undergraduate entry) — orientative only, always confirm on the university site.
 */

export type ExamId = 'unt' | 'sat' | 'ielts' | 'toefl';
export type IntlExam = Exclude<ExamId, 'unt'>;

export const EXAMS: ExamId[] = ['unt', 'sat', 'ielts', 'toefl'];

export const EXAM_LABEL: Record<IntlExam, string> = { sat: 'SAT', ielts: 'IELTS', toefl: 'TOEFL iBT' };

export interface ExamScale {
  min: number;
  max: number;
  step: number;
  /** Spread used for the chance curve, in exam points. */
  sigma: number;
}

export const EXAM_SCALE: Record<IntlExam, ExamScale> = {
  sat: { min: 400, max: 1600, step: 10, sigma: 40 },
  ielts: { min: 0, max: 9, step: 0.5, sigma: 0.3 },
  toefl: { min: 0, max: 120, step: 1, sigma: 4 },
};

/**
 * [rank up to, required score]; the last row covers everything else (incl. unranked).
 * SAT uses the position among US universities (global ranks undersell selective US
 * colleges like Brown or Rice); IELTS / TOEFL use the best global rank.
 */
const BANDS: Record<IntlExam, [number, number][]> = {
  sat: [
    [10, 1540],
    [20, 1520],
    [35, 1490],
    [60, 1450],
    [100, 1400],
    [150, 1350],
    [250, 1290],
    [400, 1210],
    [Infinity, 1130],
  ],
  ielts: [
    [10, 7.5],
    [50, 7],
    [200, 6.5],
    [500, 6],
    [Infinity, 5.5],
  ],
  toefl: [
    [10, 105],
    [50, 100],
    [200, 92],
    [500, 80],
    [Infinity, 72],
  ],
};

/** Countries where TOEFL is the usual language test for international undergraduates. */
const TOEFL_COUNTRIES = new Set(['KR', 'JP', 'TW']);

/** Mode the Matcher opens in for a given target university. */
export function recommendedExam(targetUniId: string): ExamId {
  const target = resolveTarget(targetUniId, 'en');
  if (target.local) return target.local.id === 'nu' ? 'ielts' : 'unt';
  const code = target.world?.countryCode ?? 'KZ';
  if (code === 'KZ') return target.world?.name === 'Nazarbayev University' ? 'ielts' : 'unt';
  if (code === 'US') return 'sat';
  if (TOEFL_COUNTRIES.has(code)) return 'toefl';
  return 'ielts';
}

const rankNum = (r: string) => {
  const n = parseInt(r, 10);
  return Number.isFinite(n) ? n : Infinity;
};

export function bestRank(u: WorldUniversity): number {
  return Math.min(rankNum(u.qs), rankNum(u.the), rankNum(u.arwu));
}

let usPosition: Map<string, number> | null = null;

/** 1-based position among ranked US universities (the dataset is sorted by best rank). */
function nationalRankUS(u: WorldUniversity): number {
  if (!usPosition) {
    usPosition = new Map();
    let pos = 0;
    for (const x of topWorldUniversities(600, 'US')) {
      if (!Number.isFinite(bestRank(x))) break;
      if (!usPosition.has(x.name)) usPosition.set(x.name, ++pos);
    }
  }
  return u.countryCode === 'US' ? (usPosition.get(u.name) ?? Infinity) : bestRank(u);
}

export function requiredScore(u: WorldUniversity, exam: IntlExam): number {
  const rank = exam === 'sat' ? nationalRankUS(u) : bestRank(u);
  return BANDS[exam].find(([upTo]) => rank <= upTo)![1];
}

export function admissionChance(score: number, required: number, exam: IntlExam): number {
  // Reuse the UNT logistic curve, rescaled to the exam's own spread.
  return grantProbability(5 * ((score - required) / EXAM_SCALE[exam].sigma), 0);
}

export interface ScoredUniversity {
  uni: WorldUniversity;
  required: number;
  probability: number;
  tier: Tier;
  ranked: boolean;
}

export interface IntlPlan {
  exam: IntlExam;
  score: number;
  countryCode: string;
  countryName: string;
  /** The student's own (dream) university, scored. */
  dream: ScoredUniversity | null;
  reach: ScoredUniversity[];
  target: ScoredUniversity[];
  safety: ScoredUniversity[];
  /** 4 applications: 1 reach, 2 target, 1 safety (most ambitious first). */
  choices: ScoredUniversity[];
  hasSafety: boolean;
  /** Score is below what even the least selective ranked universities in this country expect. */
  belowRange: boolean;
}

/** Which country's universities to suggest: the target's, or the exam's home market. */
function poolCountry(exam: IntlExam, target?: WorldUniversity): string {
  if (exam === 'sat') return 'US';
  if (target && target.countryCode !== 'KZ') return target.countryCode;
  return exam === 'toefl' ? 'US' : 'GB';
}

/** Enough ranked universities that every score band has Reach / Target / Safety options. */
const POOL_SIZE = 700;

export function buildIntlPlan(exam: IntlExam, score: number, targetUniId: string, lang: Lang): IntlPlan {
  const target = resolveTarget(targetUniId, lang).world;
  const countryCode = poolCountry(exam, target);

  const scoreOf = (uni: WorldUniversity): ScoredUniversity => {
    const required = requiredScore(uni, exam);
    const probability = admissionChance(score, required, exam);
    return { uni, required, probability, tier: tierOf(probability), ranked: Number.isFinite(bestRank(uni)) };
  };

  // Only ranked universities: for them the requirement estimate means something.
  const seenNames = new Set<string>();
  const pool = topWorldUniversities(POOL_SIZE, countryCode)
    .filter((u) => Number.isFinite(bestRank(u)) && !seenNames.has(u.name) && seenNames.add(u.name))
    .map(scoreOf);

  const byRank = (a: ScoredUniversity, b: ScoredUniversity) => a.uni.order - b.uni.order;
  const reach = pool.filter((s) => s.tier === 'reach' && s.probability >= 0.05).sort(byRank);
  const targetTier = pool.filter((s) => s.tier === 'target').sort(byRank);
  const safety = pool.filter((s) => s.tier === 'safety').sort(byRank);

  const dream = target ? scoreOf(target) : null;
  const choices: ScoredUniversity[] = [];
  const add = (s: ScoredUniversity | undefined) => {
    if (s && choices.length < 4 && !choices.some((c) => c.uni.id === s.uni.id)) choices.push(s);
  };
  // The dream university always goes first if it's in this country.
  if (dream && dream.uni.countryCode === countryCode) add(dream);
  else add(reach[0]);
  targetTier.slice(0, 2).forEach(add);
  add(safety[0]);
  [...pool].sort((a, b) => b.probability - a.probability).forEach(add);
  choices.sort((a, b) => a.probability - b.probability);

  const english = target?.countryCode === countryCode ? target.country : topWorldUniversities(1, countryCode)[0]?.country ?? countryCode;

  return {
    exam,
    score,
    countryCode,
    countryName: countryName(countryCode, english, lang),
    dream,
    reach: reach.slice(0, 3),
    target: targetTier.slice(0, 3),
    safety: safety.slice(0, 3),
    choices,
    hasSafety: choices.some((c) => c.tier === 'safety'),
    belowRange: pool.every((s) => s.probability < 0.15),
  };
}

export const formatExamScore = (exam: IntlExam, v: number) => (exam === 'ielts' ? v.toFixed(1) : String(Math.round(v)));

export function formatIntlPlan(plan: IntlPlan, lang: Lang): string {
  const header = translate(lang, 'exportHeaderIntl', { exam: EXAM_LABEL[plan.exam], score: formatExamScore(plan.exam, plan.score) });
  const lines = plan.choices.map(
    (c, i) =>
      `${i + 1}. [${c.tier.toUpperCase()} ${pct(c.probability)}] ${c.uni.name} — ${EXAM_LABEL[plan.exam]} ~${formatExamScore(plan.exam, c.required)} · ${c.uni.url}`,
  );
  return [header, ...lines].join('\n');
}

