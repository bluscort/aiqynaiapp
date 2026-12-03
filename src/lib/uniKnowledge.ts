import {
  WORLD_UNIVERSITY_COUNT,
  cheapestWorldUniversities,
  countryName,
  findMentionedCountry,
  findMentionedUniversities,
  formatRanks,
  locationLabel,
  topWorldUniversities,
  tuitionLabel,
  universityFact,
  type WorldUniversity,
} from '@/data/worldUniversities';
import type { L10n, Lang } from '@/i18n/types';

/**
 * RAG over the UniPage dataset. The app looks up the universities / country a message
 * mentions and (a) sends them as facts to the AI server, (b) answers offline from them.
 */

const MAX_FACTS = 8;

/** Words that mean "this question is about universities / studying abroad". */
const UNI_INTENT =
  /(вуз|универ|колледж|институт|поступ|учить|учёб|учеб|обуч|рейтинг|стоим|сколько стоит|цена|дешев|бесплат|топ|лучш|оқу|жоо|университет|арзан|тегін|university|college|study|studying|tuition|cost|cheap|free|ranking|best|top|apply|admission)/i;
const CHEAP_INTENT = /(дешев|бесплат|недорог|бюджет|арзан|тегін|cheap|free|afford|low cost|budget)/i;

export interface UniversityContext {
  universities: WorldUniversity[];
  country: { code: string; name: string } | null;
  countryList: WorldUniversity[];
  cheap: boolean;
}

export function lookupUniversities(input: string): UniversityContext {
  const text = input.replace(/ё/g, 'е').replace(/Ё/g, 'Е');
  const universities = findMentionedUniversities(text, 3);
  const country = findMentionedCountry(text);
  const cheap = CHEAP_INTENT.test(text);
  const wantsList = !!country && universities.length === 0 && UNI_INTENT.test(text);
  const countryList = wantsList
    ? cheap
      ? cheapestWorldUniversities(country.code, 6)
      : topWorldUniversities(6, country.code)
    : [];
  return { universities, country, countryList, cheap };
}

/** English fact lines for the LLM system prompt (target university first). */
export function universityFacts(text: string, target?: WorldUniversity): string[] {
  const ctx = lookupUniversities(text);
  const facts: string[] = [];
  const seen = new Set<string>();
  const push = (u: WorldUniversity) => {
    if (!seen.has(u.id) && facts.length < MAX_FACTS) {
      seen.add(u.id);
      facts.push(universityFact(u));
    }
  };
  if (target) push(target);
  ctx.universities.forEach(push);
  if (ctx.countryList.length > 0) {
    facts.push(
      `${ctx.cheap ? 'Lowest listed bachelor tuition' : 'Best-ranked universities'} in ${ctx.country!.name} from the app database (${WORLD_UNIVERSITY_COUNT} universities):`,
    );
    ctx.countryList.forEach(push);
  }
  return facts;
}

// ── Offline answers ─────────────────────────────────────────────────────

const T: Record<'ranks' | 'tuition' | 'noTuition' | 'noRanks' | 'more' | 'tip' | 'top' | 'cheap' | 'from', L10n> = {
  ranks: { ru: 'Рейтинги', kk: 'Рейтингтер', en: 'Rankings' },
  tuition: { ru: 'Стоимость в год (UniPage)', kk: 'Жылдық құны (UniPage)', en: 'Tuition per year (UniPage)' },
  noTuition: { ru: 'нет данных', kk: 'дерек жоқ', en: 'no data' },
  noRanks: { ru: 'нет в QS / THE / ARWU', kk: 'QS / THE / ARWU-да жоқ', en: 'not in QS / THE / ARWU' },
  more: { ru: 'Подробнее', kk: 'Толығырақ', en: 'More' },
  tip: {
    ru: 'Цифры ориентировочные — проверяй на сайте вуза. Для поступления за рубеж обычно нужны IELTS/TOEFL, для США — ещё SAT, эссе и рекомендации. Спроси меня про план подготовки!',
    kk: 'Сандар болжамды — ЖОО сайтынан тексер. Шетелге түсу үшін әдетте IELTS/TOEFL, АҚШ-қа қосымша SAT, эссе мен ұсыныс хаттар керек. Дайындық жоспарын сұра!',
    en: 'Numbers are orientative — always confirm on the university website. Studying abroad usually needs IELTS/TOEFL; the US also asks for SAT, essays and recommendations. Ask me for a prep plan!',
  },
  top: { ru: 'Лучшие вузы — {c}', kk: 'Үздік ЖОО-лар — {c}', en: 'Top universities — {c}' },
  cheap: { ru: 'Самое доступное обучение — {c}', kk: 'Ең қолжетімді оқу — {c}', en: 'Most affordable tuition — {c}' },
  from: { ru: 'бакалавриат от', kk: 'бакалавриат', en: 'bachelor from' },
};

function card(u: WorldUniversity, lang: Lang): string {
  return [
    `**${u.name}** — ${locationLabel(u, lang)}`,
    `• ${T.ranks[lang]}: ${formatRanks(u) || T.noRanks[lang]}`,
    `• ${T.tuition[lang]}: ${tuitionLabel(u, lang) || T.noTuition[lang]}`,
    `• ${T.more[lang]}: ${u.url}`,
  ].join('\n');
}

function listLine(u: WorldUniversity, i: number, lang: Lang, cheap: boolean): string {
  const ranks = formatRanks(u);
  const fee = u.bachelor ? `${T.from[lang]} $${u.bachelor[0].toLocaleString('en-US')}` : '';
  const detail = cheap ? [fee, ranks] : [ranks, fee];
  return `${i + 1}. **${u.name}**${u.city ? `, ${u.city}` : ''} — ${detail.filter(Boolean).join(' · ')}`;
}

/** Offline tutor reply about world universities, or null if the message is not about them. */
export function worldUniversityReply(text: string, lang: Lang): string | null {
  const ctx = lookupUniversities(text);
  if (ctx.universities.length > 0) {
    // Local Kazakh grant questions ("баллы на KBTU") are handled by the UNT dataset instead.
    if (ctx.universities.every((u) => u.countryCode === 'KZ') && /(балл|бал |балы|пор|шекті|проход|өту|грант)/i.test(text)) return null;
    return `${ctx.universities.map((u) => card(u, lang)).join('\n\n')}\n\n${T.tip[lang]}`;
  }
  if (ctx.countryList.length > 0 && ctx.country) {
    const title = (ctx.cheap ? T.cheap : T.top)[lang].replace('{c}', countryName(ctx.country.code, ctx.country.name, lang));
    const rows = ctx.countryList.map((u, i) => listLine(u, i, lang, ctx.cheap)).join('\n');
    return `**${title}**\n\n${rows}\n\n${T.tip[lang]}`;
  }
  return null;
}
