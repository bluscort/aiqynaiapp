import { PROGRAMS, UNIVERSITIES } from '@/data/universities';
import type { Lang } from '@/i18n/types';
import { WORLD_UNIVERSITY_COUNT } from '@/data/worldUniversities';
import { fmtNum } from './format';
import { worldUniversityReply } from './uniKnowledge';

/**
 * Offline tutor used when no AI endpoint is configured (and as a fallback when the
 * network is down). It solves linear/quadratic equations and arithmetic step by
 * step and answers the most common admission questions from the local dataset.
 */

export interface TutorContext {
  language: Lang;
  name: string;
  universityShort: string;
  comboLabel: string;
  grade: number | 'applicant';
  /** Facts about the target / mentioned world universities, for the AI server (see lib/uniKnowledge). */
  universityFacts?: string[];
}

type Bi = Record<Lang, string>;

// ── Equations ────────────────────────────────────────────────────────────

type Poly = [number, number, number];

function parseSide(side: string): Poly | null {
  const out: Poly = [0, 0, 0];
  const terms = side.replace(/\*/g, '').replace(/-/g, '+-').split('+').filter((t) => t.length > 0);
  if (terms.length === 0) return null;
  for (const term of terms) {
    let deg = 0;
    let coef = term;
    if (term.endsWith('x^2')) {
      deg = 2;
      coef = term.slice(0, -3);
    } else if (term.endsWith('x')) {
      deg = 1;
      coef = term.slice(0, -1);
    }
    const value = coef === '' ? 1 : coef === '-' ? -1 : Number(coef);
    if (!Number.isFinite(value)) return null;
    out[deg] += value;
  }
  return out;
}

function trySolveEquation(text: string, lang: Lang): string | null {
  const norm = text
    .toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '^2')
    .replace(/х/g, 'x') // Cyrillic "х" typed instead of Latin "x"
    .replace(/,/g, '.');
  const match = norm.match(/([0-9x.^*+\-\s]+)=([0-9x.^*+\-\s]+)/);
  if (!match || !match[0].includes('x')) return null;
  const left = parseSide(match[1]!.replace(/\s/g, ''));
  const right = parseSide(match[2]!.replace(/\s/g, ''));
  if (!left || !right) return null;

  const a = left[2] - right[2];
  const b = left[1] - right[1];
  const c = left[0] - right[0];
  const n = fmtNum;

  if (a === 0) {
    if (b === 0) return null;
    const x = -c / b;
    return {
      ru: `Решаем линейное уравнение по шагам:\n\n**1. Приводим к виду kx + m = 0**\n${n(b)}x ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0\n\n**2. Переносим свободный член**\n${n(b)}x = ${n(-c)}\n\n**3. Делим на коэффициент при x**\nx = ${n(-c)} / ${n(b)} = **${n(x)}**\n\n**Проверка:** ${n(b)}·${n(x)} ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0 ✓`,
      kk: `Сызықтық теңдеуді қадамдап шешеміз:\n\n**1. kx + m = 0 түріне келтіреміз**\n${n(b)}x ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0\n\n**2. Бос мүшені көшіреміз**\n${n(b)}x = ${n(-c)}\n\n**3. x-тің коэффициентіне бөлеміз**\nx = ${n(-c)} / ${n(b)} = **${n(x)}**\n\n**Тексеру:** ${n(b)}·${n(x)} ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0 ✓`,
en: `Solving the linear equation step by step:\n\n**1. Bring it to the form kx + m = 0**\n${n(b)}x ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0\n\n**2. Move the constant term**\n${n(b)}x = ${n(-c)}\n\n**3. Divide by the coefficient of x**\nx = ${n(-c)} / ${n(b)} = **${n(x)}**\n\n**Check:** ${n(b)}·${n(x)} ${c >= 0 ? '+' : '−'} ${n(Math.abs(c))} = 0 ✓`,
    }[lang];
  }

  const d = b * b - 4 * a * c;
  const head: Bi = {
    ru: `Решаем квадратное уравнение по шагам:\n\n**1. Приводим к виду ax² + bx + c = 0**\na = ${n(a)}, b = ${n(b)}, c = ${n(c)}\n\n**2. Дискриминант**\nD = b² − 4ac = ${n(b * b)} − ${n(4 * a * c)} = ${n(d)}`,
    kk: `Квадрат теңдеуді қадамдап шешеміз:\n\n**1. ax² + bx + c = 0 түріне келтіреміз**\na = ${n(a)}, b = ${n(b)}, c = ${n(c)}\n\n**2. Дискриминант**\nD = b² − 4ac = ${n(b * b)} − ${n(4 * a * c)} = ${n(d)}`,
en: `Solving the quadratic equation step by step:\n\n**1. Bring it to the form ax² + bx + c = 0**\na = ${n(a)}, b = ${n(b)}, c = ${n(c)}\n\n**2. Discriminant**\nD = b² − 4ac = ${n(b * b)} − ${n(4 * a * c)} = ${n(d)}`,
  };

  if (d < 0) {
    return head[lang] + {
      ru: `\n\n**3. Вывод**\nD < 0 — действительных корней нет.`,
      kk: `\n\n**3. Қорытынды**\nD < 0 — нақты түбірлері жоқ.`,
en: `\n\n**3. Conclusion**\nD < 0 — there are no real roots.`,
    }[lang];
  }
  if (d === 0) {
    const x = -b / (2 * a);
    return head[lang] + {
      ru: `\n\n**3. Корень**\nD = 0, значит один корень: x = −b / 2a = **${n(x)}**`,
      kk: `\n\n**3. Түбір**\nD = 0, яғни бір түбір: x = −b / 2a = **${n(x)}**`,
en: `\n\n**3. Root**\nD = 0, so there is one root: x = −b / 2a = **${n(x)}**`,
    }[lang];
  }
  const sq = Math.sqrt(d);
  const x1 = (-b + sq) / (2 * a);
  const x2 = (-b - sq) / (2 * a);
  const rootD = Number.isInteger(sq) ? n(sq) : `√${n(d)}`;
  return head[lang] + {
    ru: `\n\n**3. Корни**\nx₁ = (−b + √D) / 2a = (${n(-b)} + ${rootD}) / ${n(2 * a)} = **${n(x1)}**\nx₂ = (−b − √D) / 2a = (${n(-b)} − ${rootD}) / ${n(2 * a)} = **${n(x2)}**\n\n**Проверка по Виету:** x₁ + x₂ = ${n(x1 + x2)} = −b/a ✓, x₁·x₂ = ${n(x1 * x2)} = c/a ✓`,
    kk: `\n\n**3. Түбірлер**\nx₁ = (−b + √D) / 2a = (${n(-b)} + ${rootD}) / ${n(2 * a)} = **${n(x1)}**\nx₂ = (−b − √D) / 2a = (${n(-b)} − ${rootD}) / ${n(2 * a)} = **${n(x2)}**\n\n**Виет бойынша тексеру:** x₁ + x₂ = ${n(x1 + x2)} = −b/a ✓, x₁·x₂ = ${n(x1 * x2)} = c/a ✓`,
en: `\n\n**3. Roots**\nx₁ = (−b + √D) / 2a = (${n(-b)} + ${rootD}) / ${n(2 * a)} = **${n(x1)}**\nx₂ = (−b − √D) / 2a = (${n(-b)} − ${rootD}) / ${n(2 * a)} = **${n(x2)}**\n\n**Vieta check:** x₁ + x₂ = ${n(x1 + x2)} = −b/a ✓, x₁·x₂ = ${n(x1 * x2)} = c/a ✓`,
  }[lang];
}

// ── Arithmetic (recursive-descent parser, no eval) ───────────────────────

function evaluate(expr: string): number | null {
  let pos = 0;
  const peek = () => expr[pos];
  const parseNumber = (): number | null => {
    const m = expr.slice(pos).match(/^\d+(\.\d+)?/);
    if (!m) return null;
    pos += m[0].length;
    return Number(m[0]);
  };
  const parseFactor = (): number | null => {
    if (peek() === '-') {
      pos++;
      const v = parseFactor();
      return v === null ? null : -v;
    }
    let base: number | null;
    if (peek() === '(') {
      pos++;
      base = parseExpr();
      if (peek() !== ')') return null;
      pos++;
    } else {
      base = parseNumber();
    }
    if (base === null) return null;
    if (peek() === '^') {
      pos++;
      const exp = parseFactor();
      return exp === null ? null : Math.pow(base, exp);
    }
    return base;
  };
  const parseTerm = (): number | null => {
    let v = parseFactor();
    while (v !== null && (peek() === '*' || peek() === '/')) {
      const op = expr[pos++];
      const r = parseFactor();
      if (r === null || (op === '/' && r === 0)) return null;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const parseExpr = (): number | null => {
    let v = parseTerm();
    while (v !== null && (peek() === '+' || peek() === '-')) {
      const op = expr[pos++];
      const r = parseTerm();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const result = parseExpr();
  return pos === expr.length ? result : null;
}

function tryArithmetic(text: string, lang: Lang): string | null {
  const prefix = text.match(/^[^\d(−-]*/)?.[0] ?? '';
  // Only treat the message as arithmetic if it is short or an explicit "calculate" request,
  // so "Что нового в ЕНТ 2025-2026?" is not answered with −1.
  if (prefix.trim().length > 0 && !/(посчитай|вычисли|сколько будет|реши|есепте|шеш|calculate|compute|solve|what is)/i.test(prefix)) return null;
  const cleaned = text
    .slice(prefix.length)
    .replace(/[?=\s]+$/, '')
    .replace(/[−–—]/g, '-')
    .replace(/[×·]/g, '*')
    .replace(/[÷:]/g, '/')
    .replace(/,/g, '.')
    .replace(/\s/g, '');
  if (!/^[\d.+\-*/()^]+$/.test(cleaned) || !/\d[+\-*/^]/.test(cleaned)) return null;
  const value = evaluate(cleaned);
  if (value === null || !Number.isFinite(value)) return null;
  return {
    ru: `Считаем с учётом порядка действий (скобки → степени → × и ÷ → + и −):\n\n${cleaned} = **${fmtNum(value)}**`,
    kk: `Амалдардың ретін сақтап есептейміз (жақша → дәреже → × пен ÷ → + пен −):\n\n${cleaned} = **${fmtNum(value)}**`,
en: `Calculating with the order of operations (brackets → powers → × and ÷ → + and −):\n\n${cleaned} = **${fmtNum(value)}**`,
  }[lang];
}

// ── Cutoff lookup from the local dataset (RAG-lite) ─────────────────────

const GOP_KEYWORDS: [RegExp, string][] = [
  [/((^|[^a-z])it([^a-z]|$)|айти|информац|ақпарат|программ|computer)/, 'B057'],
  [/(безопасн|қауіпсіз|кибер)/, 'B058'],
  [/(медицин|врач|дәрігер|medic|doctor)/, 'B086'],
  [/(финанс|эконом|қаржы|банк|financ|econom)/, 'B046'],
  [/(менеджм|басқару)/, 'B044'],
  [/(энергет|электр)/, 'B062'],
  [/(горн|тау-кен)/, 'B071'],
  [/(химия|химик)/, 'B053'],
  [/(биолог)/, 'B050'],
  [/(физик)/, 'B054'],
];

const LETTER = 'a-zа-яёәіңғүұқөһ0-9';
const RURAL: Bi = { ru: '(сельская квота ~', kk: '(ауыл квотасы ~', en: '(rural quota ~' };

/** Whole-word match, so "NU" does not fire inside "kaznu" or "menu". */
function hasWord(q: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^${LETTER}])${escaped}($|[^${LETTER}])`).test(q);
}

function tryCutoffLookup(q: string, lang: Lang): string | null {
  if (!/(балл|бал |балы|пор|шекті|проход|өту|грант|score|cutoff|grant)/.test(q)) return null;
  const uni = UNIVERSITIES.find((u) => [u.short.ru, u.short.kk, u.short.en, u.id].some((w) => hasWord(q, w.toLowerCase())));
  if (!uni) return null;
  const gop = GOP_KEYWORDS.find(([re]) => re.test(q))?.[1];
  const matches = PROGRAMS.filter((p) => p.uniId === uni.id && (!gop || p.gop === gop));
  if (matches.length === 0) return null;
  const rows = matches
    .map((p) => `• ${p.gop} ${p.name[lang]}: ~${p.cutoff} ${RURAL[lang]}${p.ruralCutoff})`)
    .join('\n');
  return {
    ru: `**${uni.name.ru}** — ориентировочные проходные баллы на грант:\n\n${rows}\n\nЭто оценка по данным прошлых лет, а не гарантия. Открой **Матчер** (свайп влево), введи свой балл — я посчитаю шанс и соберу 4 комбинации ГОП.`,
    kk: `**${uni.name.kk}** — грантқа болжамды өту балдары:\n\n${rows}\n\nБұл өткен жылдар деректері бойынша бағалау, кепілдік емес. **Матчерді** аш (солға сырғыт), балыңды енгіз — мүмкіндігіңді есептеп, 4 ББТ комбинациясын құрастырамын.`,
en: `**${uni.name.en}** — orientative UNT grant cutoffs:\n\n${rows}\n\nThis is an estimate from previous years, not a guarantee. Open the **Matcher** (swipe left), enter your score and I will calculate your chances and build 4 program choices.`,
  }[lang];
}

// ── Topic answers ────────────────────────────────────────────────────────

interface Topic {
  keys: RegExp;
  answer: (ctx: TutorContext) => Bi;
}

const TOPICS: Topic[] = [
  {
    keys: /(квот|kvot|quota)/,
    answer: () => ({
      ru: `**Квоты при распределении грантов** — это отдельные конкурсы внутри общего числа грантов:\n\n• **Сельская квота** — для выпускников сельских школ на приоритетные для села специальности. Конкурс идёт среди «сельских» абитуриентов, поэтому проходной балл обычно ниже на 5–7 баллов.\n• **Социальные квоты** — для детей из многодетных семей, сирот, лиц с инвалидностью и др. Нужны подтверждающие документы.\n\n**Как использовать:** подавай заявку и на квоту, и в общий конкурс — это два шанса вместо одного. В **Матчере** включи нужные переключатели, и я пересчитаю вероятности.\n\nСостав квот и документы уточняй в правилах МНВО РК текущего года.`,
      kk: `**Гранттарды бөлудегі квоталар** — гранттардың жалпы санының ішіндегі жеке конкурстар:\n\n• **Ауыл квотасы** — ауыл мектептерінің түлектеріне, ауыл үшін басым мамандықтарға. Конкурс тек «ауыл» талапкерлері арасында өтеді, сондықтан өту балы әдетте 5–7 балға төмен.\n• **Әлеуметтік квоталар** — көпбалалы отбасы балаларына, жетімдерге, мүгедектігі бар адамдарға және т.б. Растайтын құжаттар керек.\n\n**Қалай пайдалану керек:** квотаға да, жалпы конкурсқа да қатыс — бір емес, екі мүмкіндік. **Матчерде** қажетті ауыстырғыштарды қос — ықтималдықты қайта есептеймін.\n\nКвоталар мен құжаттар тізімін ҚР ҒЖБМ-нің биылғы ережелерінен нақтыла.`,
en: `**Grant quotas** are separate competitions inside the total number of grants:\n\n• **Rural quota** — for graduates of rural schools applying to programs that are a priority for rural areas. Only “rural” applicants compete, so the cutoff is usually 5–7 points lower.\n• **Social quotas** — for children from large families, orphans, people with disabilities and others. Supporting documents are required.\n\n**How to use it:** apply both under the quota and in the general competition — two chances instead of one. Turn on the switches in the **Matcher** and I will recalculate your odds.\n\nCheck the current quota list and documents in this year's rules of the Ministry of Science and Higher Education.`,
    }),
  },
  {
    keys: /(гоп|ббт|4 комбинац|четыре|комбинац|таңда|выбрать вуз|выбор вуз|4 choices|program choices|pick my)/,
    answer: (ctx) => ({
      ru: `**Стратегия 4 выборов (ГОП + вуз):**\n\n1. **Reach (10–25%)** — вуз мечты, например ${ctx.universityShort}. Рискованно, но попробовать стоит.\n2. **Target ×2 (50–70%)** — твой балл совпадает с проходным прошлых лет. Основа заявки.\n3. **Safety (90%+)** — запасной вариант с запасом 10+ баллов. Защищает от потери гранта.\n\n**Главная ошибка** — поставить все 4 выбора в топ-вузы. Тысячи абитуриентов с хорошим баллом остаются без гранта именно так.\n\nОткрой **Матчер** (свайп влево): введи балл по профилю ${ctx.comboLabel} — я соберу такую комбинацию автоматически.`,
      kk: `**4 таңдау стратегиясы (ББТ + ЖОО):**\n\n1. **Reach (10–25%)** — арман ЖОО, мысалы ${ctx.universityShort}. Тәуекелді, бірақ байқап көруге тұрарлық.\n2. **Target ×2 (50–70%)** — балың өткен жылдардың өту балымен сәйкес. Өтінімнің негізі.\n3. **Safety (90%+)** — 10+ балл қоры бар қосалқы нұсқа. Грантты жоғалтудан қорғайды.\n\n**Басты қате** — 4 таңдаудың бәрін топ-ЖОО-ға қою. Жақсы балы бар мыңдаған талапкер дәл осылай грантсыз қалады.\n\n**Матчерді** аш (солға сырғыт): ${ctx.comboLabel} бейіні бойынша балыңды енгіз — осындай комбинацияны автоматты түрде құрастырамын.`,
en: `**The 4-choice strategy (program + university):**\n\n1. **Reach (10–25%)** — your dream university, e.g. ${ctx.universityShort}. Risky, but worth a try.\n2. **Target ×2 (50–70%)** — your score matches last years' cutoffs. The core of your application.\n3. **Safety (90%+)** — a backup with a 10+ point margin. Protects you from losing the grant.\n\n**The main mistake** is putting all 4 choices into top universities. Thousands of applicants with good scores end up without a grant exactly this way.\n\nOpen the **Matcher** (swipe left): enter your ${ctx.comboLabel} score and I will build this combination automatically.`,
    }),
  },
  {
    keys: /(порог|шекті|минимальн|минимум|threshold|minimum)/,
    answer: () => ({
      ru: `**Пороговые баллы ЕНТ** (ориентир по последним годам):\n\n• Общий порог — **50** баллов\n• Национальные вузы — **65**\n• Медицинские специальности — **70**\n• Педагогические специальности — **75**\n\nКроме общего порога нужно набрать минимум по каждому предмету (обычно 3 балла по обязательным и 5 по профильным). Если хоть один предмет ниже минимума — грант недоступен даже при высоком сумме.\n\nАктуальные цифры публикует НЦТ (testcenter.kz) перед каждой кампанией.`,
      kk: `**ҰБТ шекті балдары** (соңғы жылдар бойынша бағдар):\n\n• Жалпы шекті балл — **50**\n• Ұлттық ЖОО-лар — **65**\n• Медициналық мамандықтар — **70**\n• Педагогикалық мамандықтар — **75**\n\nЖалпы шектен бөлек әр пән бойынша минимумды жинау керек (әдетте міндетті пәндерден 3, бейіндік пәндерден 5 балл). Бір пән минимумнан төмен болса — жалпы балл жоғары болса да грант берілмейді.\n\nӨзекті сандарды ҰТО (testcenter.kz) әр науқан алдында жариялайды.`,
en: `**UNT thresholds** (guide based on recent years):\n\n• General threshold — **50** points\n• National universities — **65**\n• Medical programs — **70**\n• Teaching programs — **75**\n\nBesides the overall threshold you need a minimum in every subject (usually 3 points in compulsory and 5 in profile subjects). If even one subject is below the minimum, no grant is available however high the total.\n\nThe National Testing Center (testcenter.kz) publishes the current numbers before each campaign.`,
    }),
  },
  {
    keys: /(формат|структур|сколько вопрос|неше сұрақ|құрылым|(^|[^а-яё])ент([^а-яё]|$)|ұбт|unt|format)/,
    answer: () => ({
      ru: `**Формат ЕНТ — максимум 140 баллов, 240 минут:**\n\n• История Казахстана — 20 баллов\n• Математическая грамотность — 10 баллов\n• Грамотность чтения — 10 баллов\n• Профильный предмет 1 — 50 баллов\n• Профильный предмет 2 — 50 баллов\n\n**Где 1–3 балла решают всё:** профильные предметы дают 100 из 140, а задания с несколькими правильными ответами оцениваются частично. Каждый день по 5 микро-тестов закрывает пробелы быстрее, чем зубрёжка по выходным.`,
      kk: `**ҰБТ форматы — ең жоғары 140 балл, 240 минут:**\n\n• Қазақстан тарихы — 20 балл\n• Математикалық сауаттылық — 10 балл\n• Оқу сауаттылығы — 10 балл\n• 1-бейіндік пән — 50 балл\n• 2-бейіндік пән — 50 балл\n\n**1–3 балл бәрін шешетін жер:** бейіндік пәндер 140-тың 100-ін береді, ал бірнеше дұрыс жауабы бар тапсырмалар ішінара бағаланады. Күн сайын 5 микро-тест олқылықтарды демалыс күнгі жаттаудан тезірек жабады.`,
en: `**UNT format — maximum 140 points, 240 minutes:**\n\n• History of Kazakhstan — 20 points\n• Mathematical literacy — 10 points\n• Reading literacy — 10 points\n• Profile subject 1 — 50 points\n• Profile subject 2 — 50 points\n\n**Where 1–3 points decide everything:** profile subjects give 100 of 140, and multi-answer tasks are scored partially. 5 micro-tests a day close gaps faster than cramming on weekends.`,
    }),
  },
  {
    keys: /(мотивац|эссе|essay|письм|хат|motivation|personal statement)/,
    answer: (ctx) => ({
      ru: `**Каркас мотивационного письма (250–400 слов):**\n\n1. **Крючок** — конкретный момент, когда ты понял(а), что хочешь в эту сферу.\n2. **Доказательства** — 2–3 факта: олимпиады, проекты, кружки. Цифры и результаты, а не «я ответственный».\n3. **Почему именно ${ctx.universityShort}** — программа, преподаватели, лаборатории. Покажи, что изучил(а) вуз.\n4. **Цель** — что сделаешь после выпуска и как это связано с Казахстаном.\n\nНапиши черновик прямо сюда — я разберу его по структуре и языку.`,
      kk: `**Мотивациялық хаттың қаңқасы (250–400 сөз):**\n\n1. **Ілмек** — осы салаға барғың келетінін түсінген нақты сәт.\n2. **Дәлелдер** — 2–3 факт: олимпиадалар, жобалар, үйірмелер. «Мен жауаптымын» емес, сандар мен нәтижелер.\n3. **Неге дәл ${ctx.universityShort}** — бағдарлама, оқытушылар, зертханалар. ЖОО-ны зерттегеніңді көрсет.\n4. **Мақсат** — бітіргеннен кейін не істейсің және оның Қазақстанға қатысы.\n\nЖобаны осында жаз — құрылымы мен тілі бойынша талдап беремін.`,
en: `**Motivation letter skeleton (250–400 words):**\n\n1. **Hook** — a specific moment when you realised you want this field.\n2. **Evidence** — 2–3 facts: olympiads, projects, clubs. Numbers and results, not “I am responsible”.\n3. **Why ${ctx.universityShort} exactly** — the program, professors, labs. Show you researched the university.\n4. **Goal** — what you will do after graduating and how it connects to your home country.\n\nWrite a draft right here — I will review its structure and language.`,
    }),
  },
  {
    keys: /(стресс|устал|выгора|не могу|шаршадым|қорқ|боюсь|stress|tired|burn|scared|anxious)/,
    answer: (ctx) => ({
      ru: `${ctx.name}, это нормально — подготовка к ЕНТ длинная дистанция.\n\n• **Маленькие шаги:** 5 микро-тестов в день (~10 минут) лучше 5 часов раз в неделю.\n• **Сон 7–8 часов** — память закрепляется именно ночью.\n• **Один слабый предмет за раз.** Скажи, какая тема сейчас тяжелее всего — начнём с неё.`,
      kk: `${ctx.name}, бұл қалыпты жағдай — ҰБТ-ға дайындық ұзақ қашықтық.\n\n• **Кішкентай қадамдар:** күніне 5 микро-тест (~10 минут) аптасына бір рет 5 сағаттан жақсы.\n• **7–8 сағат ұйқы** — жады дәл түнде бекиді.\n• **Бір уақытта бір әлсіз пән.** Қазір қай тақырып ең ауыр екенін айт — содан бастаймыз.`,
en: `${ctx.name}, this is normal — UNT and admission prep is a long run.\n\n• **Small steps:** 5 micro-tests a day (~10 minutes) beat 5 hours once a week.\n• **Sleep 7–8 hours** — memory consolidates at night.\n• **One weak subject at a time.** Tell me which topic is hardest right now — we'll start there.`,
    }),
  },
  {
    keys: /((^|[^a-z])sat([^a-z]|$)|ielts|toefl|болашак|болашақ|daad|за рубеж|заграниц|шетел|nuet|abroad|overseas)/,
    answer: () => ({
      ru: `**Международный трек:**\n\n• **NU** — отбор по NUET и IELTS (обычно от 6.0), грант ЕНТ не нужен.\n• **Зарубежные вузы** — SAT / IELTS / TOEFL + эссе и рекомендации.\n• **Стипендии:** «Болашак» (магистратура и далее), DAAD (Германия), CSC (Китай), GKS (Корея).\n\nЯ знаю ${WORLD_UNIVERSITY_COUNT.toLocaleString('ru-RU')} вузов мира — спроси про любой или «лучшие вузы Германии». Начинать подготовку к IELTS лучше за 6–9 месяцев. Хочешь план по неделям?`,
      kk: `**Халықаралық трек:**\n\n• **NU** — NUET және IELTS (әдетте 6.0-ден) бойынша іріктеу, ҰБТ гранты қажет емес.\n• **Шетелдік ЖОО-лар** — SAT / IELTS / TOEFL + эссе мен ұсыныс хаттар.\n• **Стипендиялар:** «Болашақ» (магистратура және одан әрі), DAAD (Германия), CSC (Қытай), GKS (Корея).\n\nМен әлемнің ${WORLD_UNIVERSITY_COUNT.toLocaleString('ru-RU')} ЖОО-сын білемін — кез келгенін немесе «Германиядағы үздік ЖОО-лар» деп сұра. IELTS-ке 6–9 ай бұрын дайындала бастаған жөн. Апталық жоспар керек пе?`,
en: `**International track:**\n\n• **NU** — selection by NUET and IELTS (usually 6.0+), no UNT grant needed.\n• **Universities abroad** — SAT / IELTS / TOEFL + essays and recommendations.\n• **Scholarships:** Bolashak (master's and above), DAAD (Germany), CSC (China), GKS (Korea).\n\nI know ${WORLD_UNIVERSITY_COUNT.toLocaleString('en-US')} universities worldwide — ask about any of them or “top universities in Germany”. Best to start IELTS prep 6–9 months ahead. Want a week-by-week plan?`,
    }),
  },
];

function fallback(ctx: TutorContext): Bi {
  return {
    ru: `Я могу помочь с этим:\n\n• **Задачи** — пришли уравнение, например «2x + 3 = 11» или «x² − 5x + 6 = 0», и я решу по шагам.\n• **Гранты** — спроси «сколько баллов на KBTU IT» или «как выбрать 4 ГОП».\n• **Вузы мира** — «Гарвард», «лучшие вузы Германии», «дешёвые вузы Кореи».\n• **Квоты, пороги, формат ЕНТ, мотивационное письмо.**\n\nСейчас работает офлайн-режим. После подключения AI-сервера я смогу разбирать любые задачи по ${ctx.comboLabel} и отвечать свободно.`,
    kk: `Мына тақырыптар бойынша көмектесе аламын:\n\n• **Есептер** — теңдеу жібер, мысалы «2x + 3 = 11» немесе «x² − 5x + 6 = 0», қадамдап шешемін.\n• **Гранттар** — «KBTU IT-ге қанша балл» немесе «4 ББТ қалай таңдау» деп сұра.\n• **Әлем ЖОО-лары** — «Harvard», «Германиядағы үздік ЖОО-лар».\n• **Квоталар, шекті балдар, ҰБТ форматы, мотивациялық хат.**\n\nҚазір офлайн-режим жұмыс істеп тұр. AI-сервер қосылған соң ${ctx.comboLabel} бойынша кез келген есепті талдап, еркін жауап бере аламын.`,
en: `I can help with:\n\n• **Problems** — send an equation like “2x + 3 = 11” or “x² − 5x + 6 = 0” and I'll solve it step by step.\n• **Grants** — ask “what score for KBTU IT” or “how to pick 4 choices”.\n• **Universities worldwide** — “Harvard”, “top universities in Germany”, “cheapest universities in Korea”.\n• **Quotas, thresholds, UNT format, motivation letters.**\n\nOffline mode is on. Once the AI server is connected I can break down any ${ctx.comboLabel} problem and answer freely.`,
  };
}

export function mockTutorReply(text: string, ctx: TutorContext): string {
  const lang = ctx.language;
  const q = text.toLowerCase();
  return (
    trySolveEquation(text, lang) ??
    tryArithmetic(text, lang) ??
    tryCutoffLookup(q, lang) ??
    worldUniversityReply(text, lang) ??
    (TOPICS.find((t) => t.keys.test(q))?.answer(ctx) ?? fallback(ctx))[lang]
  );
}
