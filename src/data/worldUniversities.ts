import type { L10n, Lang } from '@/i18n/types';
import { COUNTRIES, RAW } from './worldUniversities.data';

/**
 * World universities from the UniPage export (see scripts/build-universities.mjs).
 * Rankings: QS / THE / ARWU. Tuition: USD per year as listed on UniPage — orientative,
 * always confirm on the university's own site.
 */

export interface WorldUniversity {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  city: string;
  qs: string;
  the: string;
  arwu: string;
  bachelor: [number, number] | null;
  master: [number, number] | null;
  doctorate: [number, number] | null;
  url: string;
  /** Position in the ranking-sorted list (0 = best ranked). */
  order: number;
}

interface Entry {
  uni: WorldUniversity;
  /** Normalised name. */
  n: string;
  /** Normalised name + city + country (incl. localised country names). */
  hay: string;
  /** Initials of the capitalised words, e.g. "mit", "ucl". */
  acr: string;
  /** Leading all-caps word, e.g. "eth" for "ETH Zürich", "lmu" for "LMU Munich". */
  abbr: string;
}

/** Lower-case, strip diacritics (Zürich → zurich), collapse punctuation. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

// ── Localised country names (popular study destinations) ──────────────────

/** code → names in ru / kk / en plus extra search stems (ru/kk word starts). */
const COUNTRY_L10N: Record<string, { ru: string; kk: string; stems: string[] }> = {
  US: { ru: 'США', kk: 'АҚШ', stems: ['сша', 'акш', 'америк', 'штатах', 'штаты'] },
  GB: { ru: 'Великобритания', kk: 'Ұлыбритания', stems: ['великобрит', 'британ', 'англи', 'ұлыбритан'] },
  CA: { ru: 'Канада', kk: 'Канада', stems: ['канад'] },
  AU: { ru: 'Австралия', kk: 'Австралия', stems: ['австрали'] },
  NZ: { ru: 'Новая Зеландия', kk: 'Жаңа Зеландия', stems: ['зеланд'] },
  IE: { ru: 'Ирландия', kk: 'Ирландия', stems: ['ирланд'] },
  DE: { ru: 'Германия', kk: 'Германия', stems: ['герман', 'немец'] },
  FR: { ru: 'Франция', kk: 'Франция', stems: ['франц'] },
  IT: { ru: 'Италия', kk: 'Италия', stems: ['итали'] },
  ES: { ru: 'Испания', kk: 'Испания', stems: ['испан'] },
  PT: { ru: 'Португалия', kk: 'Португалия', stems: ['португал'] },
  NL: { ru: 'Нидерланды', kk: 'Нидерланды', stems: ['нидерланд', 'голланд'] },
  BE: { ru: 'Бельгия', kk: 'Бельгия', stems: ['бельги'] },
  CH: { ru: 'Швейцария', kk: 'Швейцария', stems: ['швейцар'] },
  AT: { ru: 'Австрия', kk: 'Австрия', stems: ['австрия', 'австрии', 'австрию', 'австрияда'] },
  SE: { ru: 'Швеция', kk: 'Швеция', stems: ['швеци'] },
  NO: { ru: 'Норвегия', kk: 'Норвегия', stems: ['норвег'] },
  DK: { ru: 'Дания', kk: 'Дания', stems: ['дания', 'дании', 'данию', 'датск'] },
  FI: { ru: 'Финляндия', kk: 'Финляндия', stems: ['финлянд'] },
  PL: { ru: 'Польша', kk: 'Польша', stems: ['польш'] },
  CZ: { ru: 'Чехия', kk: 'Чехия', stems: ['чехи'] },
  HU: { ru: 'Венгрия', kk: 'Венгрия', stems: ['венгр'] },
  TR: { ru: 'Турция', kk: 'Түркия', stems: ['турци', 'туркия', 'түркия'] },
  RU: { ru: 'Россия', kk: 'Ресей', stems: ['росси', 'ресей'] },
  KZ: { ru: 'Казахстан', kk: 'Қазақстан', stems: ['казахстан', 'қазақстан'] },
  UZ: { ru: 'Узбекистан', kk: 'Өзбекстан', stems: ['узбекистан', 'өзбекстан'] },
  KG: { ru: 'Кыргызстан', kk: 'Қырғызстан', stems: ['кыргыз', 'киргиз', 'қырғыз'] },
  CN: { ru: 'Китай', kk: 'Қытай', stems: ['китай', 'китае', 'китая', 'қытай'] },
  HK: { ru: 'Гонконг', kk: 'Гонконг', stems: ['гонконг'] },
  JP: { ru: 'Япония', kk: 'Жапония', stems: ['япони', 'жапони'] },
  KR: { ru: 'Южная Корея', kk: 'Оңтүстік Корея', stems: ['корея', 'корее', 'корею', 'кореи'] },
  SG: { ru: 'Сингапур', kk: 'Сингапур', stems: ['сингапур'] },
  MY: { ru: 'Малайзия', kk: 'Малайзия', stems: ['малайзи'] },
  IN: { ru: 'Индия', kk: 'Үндістан', stems: ['индия', 'индии', 'индию', 'үндістан'] },
  AE: { ru: 'ОАЭ', kk: 'БАӘ', stems: ['оаэ', 'эмират', 'дубай', 'баә'] },
  QA: { ru: 'Катар', kk: 'Катар', stems: ['катар'] },
  SA: { ru: 'Саудовская Аравия', kk: 'Сауд Арабиясы', stems: ['саудов', 'сауд'] },
  IL: { ru: 'Израиль', kk: 'Израиль', stems: ['израил'] },
  EE: { ru: 'Эстония', kk: 'Эстония', stems: ['эстони'] },
  LV: { ru: 'Латвия', kk: 'Латвия', stems: ['латви'] },
  LT: { ru: 'Литва', kk: 'Литва', stems: ['литва', 'литве', 'литву'] },
  GE: { ru: 'Грузия', kk: 'Грузия', stems: ['грузи'] },
  BY: { ru: 'Беларусь', kk: 'Беларусь', stems: ['беларус', 'белорус'] },
  UA: { ru: 'Украина', kk: 'Украина', stems: ['украин'] },
  BR: { ru: 'Бразилия', kk: 'Бразилия', stems: ['бразили'] },
  MX: { ru: 'Мексика', kk: 'Мексика', stems: ['мексик'] },
  GR: { ru: 'Греция', kk: 'Грекия', stems: ['греци', 'греки'] },
  CY: { ru: 'Кипр', kk: 'Кипр', stems: ['кипр'] },
  MT: { ru: 'Мальта', kk: 'Мальта', stems: ['мальт'] },
};

export function countryName(code: string, english: string, lang: Lang): string {
  const l = COUNTRY_L10N[code];
  return lang === 'en' || !l ? english : l[lang];
}

// ── Lazy parse + index ────────────────────────────────────────────────────

let entries: Entry[] | null = null;
let byId: Map<string, WorldUniversity> | null = null;

const STOP = new Set(['of', 'the', 'and', 'for', 'de', 'del', 'la', 'le', 'des', 'du', 'di', 'da', 'do', 'in', 'at', 'y', 'e', 'et', 'und', 'fur']);

function acronym(name: string): string {
  return name
    .split(/[\s\-–,()]+/)
    .filter((w) => w.length > 0 && !STOP.has(w.toLowerCase()) && /^\p{Lu}/u.test(w))
    .map((w) => w[0]!)
    .join('')
    .toLowerCase();
}

const range = (from: string, to: string): [number, number] | null => {
  if (from === '' && to === '') return null;
  const a = from === '' ? Number(to) : Number(from);
  const b = to === '' ? a : Number(to);
  return [Math.min(a, b), Math.max(a, b)];
};

function load(): Entry[] {
  if (entries) return entries;
  const lines = RAW.split('\n');
  entries = new Array(lines.length);
  byId = new Map();
  for (let i = 0; i < lines.length; i++) {
    const f = lines[i]!.split('\t');
    const [id, slug, name, ci, city, qs, the, arwu, bf, bt, mf, mt, df, dt] = f as [
      string, string, string, string, string, string, string, string, string, string, string, string, string, string,
    ];
    const [country, code] = COUNTRIES[Number(ci)] ?? ['', ''];
    const uni: WorldUniversity = {
      id,
      name,
      country,
      countryCode: code,
      city,
      qs,
      the,
      arwu,
      bachelor: range(bf, bt),
      master: range(mf, mt),
      doctorate: range(df, dt),
      url: slug ? `https://www.unipage.net/en/${id}/${slug}` : `https://www.unipage.net/institute/${id}`,
      order: i,
    };
    const l = COUNTRY_L10N[code];
    const n = normalize(name);
    entries[i] = {
      uni,
      n,
      hay: `${n} ${normalize(city)} ${normalize(country)}${l ? ` ${normalize(l.ru)} ${normalize(l.kk)}` : ''}`,
      acr: acronym(name),
      abbr: /^[A-Z]{2,6}\b/.exec(name)?.[0].toLowerCase() ?? '',
    };
    byId.set(id, uni);
  }
  return entries;
}

function countLines(): number {
  if (RAW.length === 0) return 0;
  let n = 1;
  for (let i = RAW.indexOf('\n'); i !== -1; i = RAW.indexOf('\n', i + 1)) n++;
  return n;
}

export const WORLD_UNIVERSITY_COUNT = countLines();

export function getWorldUniversity(id: string): WorldUniversity | undefined {
  load();
  return byId!.get(id);
}

/**
 * Picker search. Every query word must appear in name / city / country. Order: exact name or
 * acronym hit → ranked universities (QS/THE/ARWU) → name prefix → word prefix → anywhere,
 * each group in global-ranking order (the dataset is pre-sorted).
 */
export function searchWorldUniversities(query: string, limit = 40): WorldUniversity[] {
  const q = normalize(query)
    .replace(/^(казанск.*|қазан.*|кфу|kfu)$/, 'kazan federal university')
    .replace(/^гарвард.*$/, 'harvard university')
    .replace(/^(массачусет.*|мит)$/, 'massachusetts institute of technology');
  if (!q) return [];
  const words = q.split(' ');
  const scored: { uni: WorldUniversity; key: number }[] = [];
  let exact = 0;
  for (const e of load()) {
    const acrHit = words.length === 1 && (e.acr === q || e.abbr === q);
    if (!acrHit && !words.every((w) => e.hay.includes(w))) continue;
    let tier: number;
    if (acrHit || e.n === q) tier = 0;
    else if (isRanked(e.uni)) tier = 1;
    else if (e.n.startsWith(q)) tier = 2;
    else if (e.n.includes(` ${words[0]}`)) tier = 3;
    else tier = 4;
    if (tier === 0) exact++;
    // An exact hit on an unranked school goes after the ranked ones ("eth" → ETH Zürich, not a US trade school).
    const t = tier === 0 && !isRanked(e.uni) ? 1.5 : tier;
    scored.push({ uni: e.uni, key: t * 1e6 + e.uni.order });
    // Unranked tail is long (US/China/India have thousands of colleges) — stop once we have plenty.
    if (scored.length >= limit * 25 && exact > 0) break;
  }
  return scored
    .sort((a, b) => a.key - b.key)
    .slice(0, limit)
    .map((s) => s.uni);
}

const isRanked = (u: WorldUniversity) => u.qs !== '' || u.the !== '' || u.arwu !== '';

/** Exact (or prefix) lookup by normalised name — used for nicknames, so "Berkeley" never lands on a random college. */
function findByName(fragment: string): WorldUniversity | undefined {
  const f = normalize(fragment);
  const list = load();
  return (list.find((e) => e.n === f) ?? list.find((e) => e.n.startsWith(`${f} `)))?.uni;
}

/** Best-ranked universities first (the dataset is pre-sorted). */
export function topWorldUniversities(limit = 20, countryCode?: string): WorldUniversity[] {
  const out: WorldUniversity[] = [];
  for (const e of load()) {
    if (countryCode && e.uni.countryCode !== countryCode) continue;
    out.push(e.uni);
    if (out.length >= limit) break;
  }
  return out;
}

export function cheapestWorldUniversities(countryCode: string, limit = 6): WorldUniversity[] {
  return load()
    .filter((e) => e.uni.countryCode === countryCode && e.uni.bachelor)
    .slice(0, 400) // keep it to reasonably well-known schools
    .sort((a, b) => a.uni.bachelor![0] - b.uni.bachelor![0])
    .slice(0, limit)
    .map((e) => e.uni);
}

// ── Mentions in free text (for the AI tutor) ───────────────────────────────

/** Famous universities as students write them in Russian / Kazakh / slang → UniPage name fragment. */
const NICKNAMES: [RegExp, string][] = [
  [/казанск|қазан|кфу/, 'kazan federal university'],
  [/гарвард/, 'harvard university'],
  [/(^|[^а-яa-z])(мит|mit)([^а-яa-z]|$)|массачусет/, 'massachusetts institute of technology'],
  [/оксфорд/, 'university of oxford'],
  [/кембридж/, 'university of cambridge'],
  [/принстон/, 'princeton university'],
  [/колумбийск/, 'columbia university'],
  [/(^|[^а-яa-z])(ucla|укла)([^а-яa-z]|$)/, 'university of california los angeles'],
  [/калтех|caltech/, 'california institute of technology'],
  [/чикагск/, 'university of chicago'],
  [/корнел/, 'cornell university'],
  [/(^|[^а-яa-z])(eth|етх)([^а-яa-z]|$)|цюрих/, 'eth zurich'],
  [/(^|[^а-яa-z])(ucl)([^а-яa-z]|$)|университетский колледж лондон/, 'university college london'],
  [/импери(ал|эл)|imperial/, 'imperial college london'],
  [/(^|[^а-яa-z])(lse)([^а-яa-z]|$)|лондонская школа экономик/, 'london school of economics'],
  [/торонто/, 'university of toronto'],
  [/макгилл|mcgill/, 'mcgill university'],
  [/мельбурн/, 'university of melbourne'],
  [/сиднейск/, 'university of sydney'],
  [/(^|[^а-яa-z])(nus)([^а-яa-z]|$)|национальный университет сингапур/, 'national university of singapore'],
  [/(^|[^а-яa-z])(ntu)([^а-яa-z]|$)|наньян/, 'nanyang technological university'],
  [/цинхуа|tsinghua/, 'tsinghua university'],
  [/пекинск/, 'peking university'],
  [/токийск/, 'university of tokyo'],
  [/(^|[^а-яa-z])(kaist|кайст)([^а-яa-z]|$)/, 'korea advanced institute of science'],
  [/сеульск/, 'seoul national university'],
  [/сорбонн/, 'sorbonne university'],
  [/(^|[^а-яa-z])(tum)([^а-яa-z]|$)|мюнхенск.*техн/, 'technical university of munich'],
  [/(^|[^а-яa-z])(мгу|msu)([^а-яa-z]|$)|ломоносов/, 'lomonosov moscow state university'],
  [/(^|[^а-яa-z])(вшэ|hse)([^а-яa-z]|$)|высшая школа экономик/, 'higher school of economics'],
  [/(^|[^а-яa-z])(мфти)([^а-яa-z]|$)/, 'moscow institute of physics and technology'],
  [/(^|[^а-яa-z])(бога?зичи|bogazici)/, 'bogazici university'],
  [/назарбаев|(^|[^а-яa-z])(nu)([^а-яa-z]|$)/, 'nazarbayev university'],
];

/** Words too generic to identify a university on their own. */
const GENERIC = new Set([
  'university', 'universitat', 'universite', 'universidad', 'universita', 'universiteit', 'universidade', 'college',
  'institute', 'institut', 'instituto', 'school', 'academy', 'of', 'the', 'and', 'state', 'national', 'technology',
  'technical', 'science', 'sciences', 'applied', 'medical', 'federal', 'polytechnic', 'de', 'del', 'la', 'for',
  'international', 'american', 'new', 'north', 'south', 'east', 'west', 'central', 'city', 'business', 'management',
  'arts', 'design', 'education', 'research', 'higher', 'studies', 'community', 'public', 'private', 'catholic',
]);

function core(n: string): string {
  return n
    .split(' ')
    .filter((w) => !GENERIC.has(w))
    .join(' ');
}

/** Country words that also appear inside university names ("Korea University") — never treat them as a university mention. */
let countryWords: Set<string> | null = null;
function getCountryWords(): Set<string> {
  if (!countryWords) {
    countryWords = new Set<string>();
    for (const [english] of COUNTRIES) {
      const n = normalize(english);
      countryWords.add(n);
      for (const w of n.split(' ')) if (w.length >= 4) countryWords.add(w);
    }
    for (const w of EN_COUNTRY_WORDS.keys()) countryWords.add(w);
  }
  return countryWords;
}

/** Finds universities mentioned in a chat message (by full name, distinctive part of the name, nickname or acronym). */
export function findMentionedUniversities(text: string, limit = 3): WorldUniversity[] {
  const raw = text.toLowerCase();
  const q = ` ${normalize(text)} `;
  const found: WorldUniversity[] = [];
  const seen = new Set<string>();
  const usedAcronyms = new Set<string>();
  const add = (u: WorldUniversity | undefined, acr?: string) => {
    // UniPage lists some schools twice (separate campuses) — keep the best-ranked one per name.
    if (u && !seen.has(u.name) && found.length < limit) {
      seen.add(u.name);
      found.push(u);
      if (acr) usedAcronyms.add(acr);
    }
  };

  const list = load();
  for (const [re, fragment] of NICKNAMES) {
    if (!re.test(raw)) continue;
    const u = findByName(fragment);
    if (u) {
      add(u, list[u.order]!.acr);
      usedAcronyms.add(list[u.order]!.abbr);
    }
  }

  const upperTokens = new Set((text.match(/\b[A-Z]{2,6}\b/g) ?? []).map((t) => t.toLowerCase()));
  const countries = getCountryWords();
  for (let i = 0; i < list.length && found.length < limit; i++) {
    const e = list[i]!;
    if (q.includes(` ${e.n} `)) {
      add(e.uni, e.acr);
      continue;
    }
    // Short acronyms only for the top-ranked schools, otherwise "IT" or "UK" would match something obscure.
    if (
      (upperTokens.has(e.abbr) && !usedAcronyms.has(e.abbr) && i < 3000) ||
      (upperTokens.has(e.acr) && !usedAcronyms.has(e.acr) && (e.acr.length >= 4 || (i < 1500 && e.acr.length === 3)))
    ) {
      add(e.uni, e.acr);
      continue;
    }
    const c = core(e.n);
    if (i < 3000 && c.length >= 5 && c.split(' ').length <= 2 && !countries.has(c) && q.includes(` ${c} `)) add(e.uni, e.acr);
  }
  return found;
}

/** English country words students use that differ from the UniPage country name. */
const EN_COUNTRY_WORDS = new Map<string, string>([
  ['usa', 'US'], ['america', 'US'], ['us', 'US'], ['uk', 'GB'], ['britain', 'GB'], ['england', 'GB'], ['scotland', 'GB'],
  ['korea', 'KR'], ['emirates', 'AE'], ['uae', 'AE'], ['dubai', 'AE'], ['holland', 'NL'], ['czechia', 'CZ'],
]);

/** Country mentioned in a message (localised stems, common English words, or the English name). */
export function findMentionedCountry(text: string): { code: string; name: string } | null {
  const raw = text.toLowerCase();
  const q = ` ${normalize(text)} `;
  const english = (code: string) => COUNTRIES.find(([, c]) => c === code)?.[0];
  for (const [code, l] of Object.entries(COUNTRY_L10N)) {
    if (l.stems.some((s) => raw.includes(s))) {
      const name = english(code);
      if (name) return { code, name };
    }
  }
  for (const [word, code] of EN_COUNTRY_WORDS) {
    // "us" only as an explicit upper-case "US", never the pronoun.
    if (word === 'us' ? /\bUS\b/.test(text) : q.includes(` ${word} `)) {
      const name = english(code);
      if (name) return { code, name };
    }
  }
  for (const [name, code] of COUNTRIES) {
    if (name.length >= 4 && q.includes(` ${normalize(name)} `)) return { code, name };
  }
  return null;
}

// ── Formatting ────────────────────────────────────────────────────────────

const fmtUsd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const fmtRange = (r: [number, number]) => (r[0] === r[1] ? fmtUsd(r[0]) : `${fmtUsd(r[0])}–${fmtUsd(r[1])}`);

export function formatRanks(u: WorldUniversity, layout: 'inline' | 'card' = 'inline'): string {
  // On cards keep each ranking together, including ranges, when the line wraps.
  const rank = (label: string, value: string) => {
    if (!value) return '';
    return layout === 'card' ? `${label}\u00a0#${value.replace(/-/g, '\u2011')}` : `${label} #${value}`;
  };
  return [rank('QS', u.qs), rank('THE', u.the), rank('ARWU', u.arwu)]
    .filter(Boolean)
    .join(layout === 'card' ? '\u2003' : ' · ');
}

export function locationLabel(u: WorldUniversity, lang: Lang): string {
  const country = countryName(u.countryCode, u.country, lang);
  return u.city ? `${u.city}, ${country}` : country;
}

const LEVELS: Record<'bachelor' | 'master' | 'doctorate', L10n> = {
  bachelor: { ru: 'бакалавриат', kk: 'бакалавриат', en: 'bachelor' },
  master: { ru: 'магистратура', kk: 'магистратура', en: 'master' },
  doctorate: { ru: 'докторантура', kk: 'докторантура', en: 'doctorate' },
};

export function tuitionLabel(u: WorldUniversity, lang: Lang): string {
  const parts = (['bachelor', 'master', 'doctorate'] as const)
    .filter((k) => u[k])
    .map((k) => `${LEVELS[k][lang]} ${fmtRange(u[k]!)}`);
  return parts.join('; ');
}

/** Compact English fact line for the LLM system prompt. */
export function universityFact(u: WorldUniversity): string {
  const ranks = formatRanks(u) || 'not in QS/THE/ARWU rankings';
  const tuition = tuitionLabel(u, 'en');
  return `${u.name} — ${u.city ? `${u.city}, ` : ''}${u.country}. Rankings: ${ranks}. Tuition per year (UniPage, USD): ${tuition || 'no data'}. More: ${u.url}`;
}
