import type { Lang } from '@/i18n/types';
import type { Subject } from './combos';

export interface QuestionText {
  q: string;
  options: string[];
  explain?: string;
}

export interface Question {
  id: string;
  subject: Subject;
  hard?: boolean;
  answer: number;
  ru: QuestionText;
  kk: QuestionText;
  en: QuestionText;
}

export const questionText = (q: Question, lang: Lang): QuestionText => q[lang];

/** Hand-written questions. Math and physics are mostly produced by the generator in lib/questionGen. */
export const STATIC_QUESTIONS: Question[] = [
  // ── История Казахстана ─────────────────────────────────────────────
  {
    id: 'h1', subject: 'history', answer: 0,
    ru: { q: 'В каком году было образовано Казахское ханство?', options: ['1465', '1511', '1718', '1731'], explain: 'Керей и Жанибек основали Казахское ханство в 1465 году (по сведениям Мухаммеда Хайдара Дулати).' },
    kk: { q: 'Қазақ хандығы қай жылы құрылды?', options: ['1465', '1511', '1718', '1731'], explain: 'Керей мен Жәнібек Қазақ хандығын 1465 жылы құрды (М. Х. Дулати деректері бойынша).' },
    en: { q: "In which year was the Kazakh Khanate founded?", options: ["1465", "1511", "1718", "1731"], explain: "Kerey and Zhanibek founded the Kazakh Khanate in 1465 (according to Muhammad Haidar Dulati)." },
  },
  {
    id: 'h2', subject: 'history', answer: 1,
    ru: { q: 'Когда был принят Конституционный закон «О государственной независимости Республики Казахстан»?', options: ['25 октября 1990', '16 декабря 1991', '30 августа 1995', '10 декабря 1997'] },
    kk: { q: '«Қазақстан Республикасының мемлекеттік тәуелсіздігі туралы» Конституциялық заң қашан қабылданды?', options: ['1990 ж. 25 қазан', '1991 ж. 16 желтоқсан', '1995 ж. 30 тамыз', '1997 ж. 10 желтоқсан'] },
    en: { q: "When was the Constitutional Law “On the State Independence of the Republic of Kazakhstan” adopted?", options: ["25 October 1990", "16 December 1991", "30 August 1995", "10 December 1997"] },
  },
  {
    id: 'h3', subject: 'history', answer: 2,
    ru: { q: 'Действующая Конституция РК принята на референдуме:', options: ['16 декабря 1991', '28 января 1993', '30 августа 1995', '6 июля 1998'] },
    kk: { q: 'ҚР қолданыстағы Конституциясы референдумда қабылданған күн:', options: ['1991 ж. 16 желтоқсан', '1993 ж. 28 қаңтар', '1995 ж. 30 тамыз', '1998 ж. 6 шілде'] },
    en: { q: "The current Constitution of Kazakhstan was adopted by referendum on:", options: ["16 December 1991", "28 January 1993", "30 August 1995", "6 July 1998"] },
  },
  {
    id: 'h4', subject: 'history', answer: 0,
    ru: { q: 'Свод законов «Жеті жарғы» связан с именем хана:', options: ['Тауке', 'Абылай', 'Касым', 'Есим'] },
    kk: { q: '«Жеті жарғы» заңдар жинағы қай ханның есімімен байланысты?', options: ['Тәуке', 'Абылай', 'Қасым', 'Есім'] },
    en: { q: "The “Zheti Zhargy” code of laws is associated with which khan?", options: ["Tauke", "Ablai", "Kasym", "Esim"] },
  },
  {
    id: 'h5', subject: 'history', answer: 0,
    ru: { q: 'Первые казахские ханы:', options: ['Керей и Жанибек', 'Касым и Хакназар', 'Абулхаир и Барак', 'Тауке и Есим'] },
    kk: { q: 'Алғашқы қазақ хандары:', options: ['Керей мен Жәнібек', 'Қасым мен Хақназар', 'Әбілқайыр мен Барақ', 'Тәуке мен Есім'] },
    en: { q: "The first Kazakh khans were:", options: ["Kerey and Zhanibek", "Kasym and Khaknazar", "Abulkhair and Barak", "Tauke and Esim"] },
  },
  {
    id: 'h6', subject: 'history', answer: 1,
    ru: { q: 'В каком году столица была перенесена из Алматы в Акмолу?', options: ['1994', '1997', '1998', '2001'] },
    kk: { q: 'Елорда Алматыдан Ақмолаға қай жылы көшірілді?', options: ['1994', '1997', '1998', '2001'] },
    en: { q: "In which year was the capital moved from Almaty to Akmola?", options: ["1994", "1997", "1998", "2001"] },
  },
  {
    id: 'h7', subject: 'history', answer: 1, hard: true,
    ru: { q: 'Желтоқсанские события в Алма-Ате произошли в:', options: ['1979', '1986', '1989', '1991'] },
    kk: { q: 'Алматыдағы Желтоқсан оқиғасы қай жылы болды?', options: ['1979', '1986', '1989', '1991'] },
    en: { q: "The Zheltoqsan (December) events in Alma-Ata took place in:", options: ["1979", "1986", "1989", "1991"] },
  },

  // ── Грамотность чтения / логика ─────────────────────────────────────
  {
    id: 'r1', subject: 'reading', answer: 0,
    ru: { q: 'Все студенты группы сдали экзамен. Асан — студент этой группы. Какой вывод верен?', options: ['Асан сдал экзамен', 'Асан не сдавал экзамен', 'Асан — лучший студент', 'Вывод сделать нельзя'] },
    kk: { q: 'Топтағы барлық студент емтихан тапсырды. Асан — осы топтың студенті. Қай тұжырым дұрыс?', options: ['Асан емтихан тапсырды', 'Асан емтихан тапсырмады', 'Асан — ең үздік студент', 'Қорытынды жасауға болмайды'] },
    en: { q: "All students in the group passed the exam. Asan is a student of this group. Which conclusion is correct?", options: ["Asan passed the exam", "Asan did not take the exam", "Asan is the best student", "No conclusion can be drawn"] },
  },
  {
    id: 'r2', subject: 'reading', answer: 1,
    ru: { q: 'В тексте: «За ночь температура воздуха снизилась на 10 °C, и утром было −4 °C». Какой была температура вечером?', options: ['−14 °C', '6 °C', '4 °C', '−6 °C'], explain: '−4 + 10 = 6 °C.' },
    kk: { q: 'Мәтінде: «Түнде ауа температурасы 10 °C-қа төмендеп, таңертең −4 °C болды». Кешке температура қандай болды?', options: ['−14 °C', '6 °C', '4 °C', '−6 °C'], explain: '−4 + 10 = 6 °C.' },
    en: { q: "The text says: “Overnight the air temperature dropped by 10 °C, and in the morning it was −4 °C.” What was the temperature in the evening?", options: ["−14 °C", "6 °C", "4 °C", "−6 °C"], explain: "−4 + 10 = 6 °C." },
  },
  {
    id: 'r3', subject: 'reading', answer: 0,
    ru: { q: 'Какой заголовок лучше всего подходит к тексту о том, как сон влияет на память школьников?', options: ['Сон и память: скрытая связь', 'История изобретения будильника', 'Как выбрать подушку', 'Режим питания спортсмена'] },
    kk: { q: 'Ұйқының оқушылардың есте сақтау қабілетіне әсері туралы мәтінге қай тақырып ең лайық?', options: ['Ұйқы мен жады: жасырын байланыс', 'Оятқыштың пайда болу тарихы', 'Жастықты қалай таңдау керек', 'Спортшының тамақтану режимі'] },
    en: { q: "Which title best fits a text about how sleep affects students' memory?", options: ["Sleep and memory: a hidden link", "The history of the alarm clock", "How to choose a pillow", "An athlete’s diet"] },
  },
  {
    id: 'r4', subject: 'reading', answer: 1, hard: true,
    ru: { q: 'Утверждение «Некоторые абитуриенты выбирают IT» истинно. Что обязательно истинно?', options: ['Все абитуриенты выбирают IT', 'Хотя бы один абитуриент выбирает IT', 'Никто не выбирает медицину', 'Большинство выбирает IT'] },
    kk: { q: '«Кейбір талапкерлер IT таңдайды» деген тұжырым ақиқат. Қайсысы міндетті түрде ақиқат?', options: ['Барлық талапкерлер IT таңдайды', 'Кемінде бір талапкер IT таңдайды', 'Ешкім медицинаны таңдамайды', 'Көпшілігі IT таңдайды'] },
    en: { q: "The statement “Some applicants choose IT” is true. What is necessarily true?", options: ["All applicants choose IT", "At least one applicant chooses IT", "Nobody chooses medicine", "Most choose IT"] },
  },

  // ── Физика ──────────────────────────────────────────────────────────
  {
    id: 'p1', subject: 'physics', answer: 1,
    ru: { q: 'Единица измерения силы в СИ:', options: ['Джоуль', 'Ньютон', 'Ватт', 'Паскаль'] },
    kk: { q: 'ХБЖ-дағы күштің өлшем бірлігі:', options: ['Джоуль', 'Ньютон', 'Ватт', 'Паскаль'] },
    en: { q: "The SI unit of force is:", options: ["Joule", "Newton", "Watt", "Pascal"] },
  },
  {
    id: 'p2', subject: 'physics', answer: 1,
    ru: { q: 'Скорость света в вакууме примерно равна:', options: ['3·10⁵ м/с', '3·10⁸ м/с', '3·10¹⁰ м/с', '340 м/с'] },
    kk: { q: 'Вакуумдағы жарық жылдамдығы шамамен:', options: ['3·10⁵ м/с', '3·10⁸ м/с', '3·10¹⁰ м/с', '340 м/с'] },
    en: { q: "The speed of light in a vacuum is approximately:", options: ["3·10⁵ m/s", "3·10⁸ m/s", "3·10¹⁰ m/s", "340 m/s"] },
  },
  {
    id: 'p3', subject: 'physics', answer: 1, hard: true,
    ru: { q: 'Как изменится период колебаний математического маятника, если длину нити увеличить в 4 раза?', options: ['Увеличится в 4 раза', 'Увеличится в 2 раза', 'Уменьшится в 2 раза', 'Не изменится'], explain: 'T = 2π√(l/g). При l × 4 период растёт в √4 = 2 раза.' },
    kk: { q: 'Жіп ұзындығын 4 есе арттырса, математикалық маятниктің тербеліс периоды қалай өзгереді?', options: ['4 есе артады', '2 есе артады', '2 есе кемиді', 'Өзгермейді'], explain: 'T = 2π√(l/g). l × 4 болса, период √4 = 2 есе артады.' },
    en: { q: "How does the period of a simple pendulum change if the string length is increased 4 times?", options: ["Increases 4 times", "Increases 2 times", "Decreases 2 times", "Does not change"], explain: "T = 2π√(l/g). With l × 4 the period grows √4 = 2 times." },
  },

  // ── Информатика ─────────────────────────────────────────────────────
  {
    id: 'i1', subject: 'informatics', answer: 1,
    ru: { q: 'Сколько бит в одном байте?', options: ['4', '8', '16', '1024'] },
    kk: { q: 'Бір байтта неше бит бар?', options: ['4', '8', '16', '1024'] },
    en: { q: "How many bits are in one byte?", options: ["4", "8", "16", "1024"] },
  },
  {
    id: 'i2', subject: 'informatics', answer: 1,
    ru: { q: 'Двоичное число 1010₂ в десятичной системе равно:', options: ['8', '10', '12', '5'], explain: '1·8 + 0·4 + 1·2 + 0·1 = 10.' },
    kk: { q: '1010₂ екілік санының ондық жүйедегі мәні:', options: ['8', '10', '12', '5'], explain: '1·8 + 0·4 + 1·2 + 0·1 = 10.' },
    en: { q: "The binary number 1010₂ in decimal is:", options: ["8", "10", "12", "5"], explain: "1·8 + 0·4 + 1·2 + 0·1 = 10." },
  },
  {
    id: 'i3', subject: 'informatics', answer: 1,
    ru: { q: 'Какая память теряет данные при отключении питания?', options: ['ПЗУ (ROM)', 'ОЗУ (RAM)', 'SSD', 'Флеш-накопитель'] },
    kk: { q: 'Қуат өшкенде деректерін жоғалтатын жад:', options: ['ТСҚ (ROM)', 'ЖЖҚ (RAM)', 'SSD', 'Флеш-жинақтауыш'] },
    en: { q: "Which memory loses its data when the power is turned off?", options: ["ROM", "RAM", "SSD", "Flash drive"] },
  },
  {
    id: 'i4', subject: 'informatics', answer: 0, hard: true,
    ru: { q: 'Значение выражения 17 mod 5 + 17 div 5:', options: ['5', '6', '7', '3'], explain: '17 mod 5 = 2, 17 div 5 = 3, сумма 5.' },
    kk: { q: '17 mod 5 + 17 div 5 өрнегінің мәні:', options: ['5', '6', '7', '3'], explain: '17 mod 5 = 2, 17 div 5 = 3, қосындысы 5.' },
    en: { q: "The value of 17 mod 5 + 17 div 5 is:", options: ["5", "6", "7", "3"], explain: "17 mod 5 = 2, 17 div 5 = 3, the sum is 5." },
  },

  // ── Химия ───────────────────────────────────────────────────────────
  {
    id: 'c1', subject: 'chemistry', answer: 1,
    ru: { q: 'Порядковый номер углерода в периодической таблице:', options: ['4', '6', '8', '12'] },
    kk: { q: 'Периодтық кестедегі көміртектің реттік нөмірі:', options: ['4', '6', '8', '12'] },
    en: { q: "The atomic number of carbon in the periodic table:", options: ["4", "6", "8", "12"] },
  },
  {
    id: 'c2', subject: 'chemistry', answer: 2,
    ru: { q: 'pH нейтрального водного раствора при 25 °C:', options: ['0', '5', '7', '14'] },
    kk: { q: '25 °C-тағы бейтарап сулы ерітіндінің pH мәні:', options: ['0', '5', '7', '14'] },
    en: { q: "The pH of a neutral aqueous solution at 25 °C:", options: ["0", "5", "7", "14"] },
  },
  {
    id: 'c3', subject: 'chemistry', answer: 1,
    ru: { q: 'Формула поваренной соли:', options: ['KCl', 'NaCl', 'CaCO₃', 'NaOH'] },
    kk: { q: 'Ас тұзының формуласы:', options: ['KCl', 'NaCl', 'CaCO₃', 'NaOH'] },
    en: { q: "The formula of table salt:", options: ["KCl", "NaCl", "CaCO₃", "NaOH"] },
  },
  {
    id: 'c4', subject: 'chemistry', answer: 1, hard: true,
    ru: { q: 'Молярная масса H₂SO₄ (г/моль):', options: ['96', '98', '100', '49'], explain: '2·1 + 32 + 4·16 = 98 г/моль.' },
    kk: { q: 'H₂SO₄ молярлық массасы (г/моль):', options: ['96', '98', '100', '49'], explain: '2·1 + 32 + 4·16 = 98 г/моль.' },
    en: { q: "The molar mass of H₂SO₄ (g/mol):", options: ["96", "98", "100", "49"], explain: "2·1 + 32 + 4·16 = 98 g/mol." },
  },

  // ── Биология ────────────────────────────────────────────────────────
  {
    id: 'b1', subject: 'biology', answer: 1,
    ru: { q: 'Органоид, в котором синтезируется основная часть АТФ:', options: ['Рибосома', 'Митохондрия', 'Лизосома', 'Ядро'] },
    kk: { q: 'АТФ-тың негізгі бөлігі синтезделетін органоид:', options: ['Рибосома', 'Митохондрия', 'Лизосома', 'Ядро'] },
    en: { q: "The organelle where most ATP is synthesised:", options: ["Ribosome", "Mitochondrion", "Lysosome", "Nucleus"] },
  },
  {
    id: 'b2', subject: 'biology', answer: 2,
    ru: { q: 'Сколько хромосом в соматической клетке человека?', options: ['23', '44', '46', '48'] },
    kk: { q: 'Адамның соматикалық жасушасында неше хромосома бар?', options: ['23', '44', '46', '48'] },
    en: { q: "How many chromosomes are in a human somatic cell?", options: ["23", "44", "46", "48"] },
  },
  {
    id: 'b3', subject: 'biology', answer: 2,
    ru: { q: 'Азотистое основание, которое есть в РНК, но отсутствует в ДНК:', options: ['Аденин', 'Тимин', 'Урацил', 'Гуанин'] },
    kk: { q: 'РНҚ-да бар, бірақ ДНҚ-да жоқ азоттық негіз:', options: ['Аденин', 'Тимин', 'Урацил', 'Гуанин'] },
    en: { q: "The nitrogenous base found in RNA but not in DNA:", options: ["Adenine", "Thymine", "Uracil", "Guanine"] },
  },
  {
    id: 'b4', subject: 'biology', answer: 1, hard: true,
    ru: { q: 'При скрещивании Aa × Aa доля потомков с рецессивным фенотипом:', options: ['0%', '25%', '50%', '75%'], explain: 'Расщепление 1AA : 2Aa : 1aa — рецессивный фенотип у aa, то есть 1/4.' },
    kk: { q: 'Aa × Aa будандастыруда рецессивті фенотипті ұрпақтың үлесі:', options: ['0%', '25%', '50%', '75%'], explain: '1AA : 2Aa : 1aa ажырауы — рецессивті фенотип тек aa-да, яғни 1/4.' },
    en: { q: "In the cross Aa × Aa, the share of offspring with the recessive phenotype is:", options: ["0%", "25%", "50%", "75%"], explain: "Segregation 1AA : 2Aa : 1aa — the recessive phenotype is only aa, i.e. 1/4." },
  },

  // ── География ───────────────────────────────────────────────────────
  {
    id: 'g1', subject: 'geography', answer: 1,
    ru: { q: 'Высочайшая точка Казахстана:', options: ['Белуха', 'Хан-Тенгри', 'Пик Талгар', 'Пик Абая'] },
    kk: { q: 'Қазақстанның ең биік нүктесі:', options: ['Мұзтау (Белуха)', 'Хан Тәңірі', 'Талғар шыңы', 'Абай шыңы'] },
    en: { q: "The highest point of Kazakhstan:", options: ["Belukha", "Khan Tengri", "Talgar Peak", "Abai Peak"] },
  },
  {
    id: 'g2', subject: 'geography', answer: 1,
    ru: { q: 'Озеро, одна часть которого пресная, а другая — солоноватая:', options: ['Зайсан', 'Балхаш', 'Алаколь', 'Боровое'] },
    kk: { q: 'Бір бөлігі тұщы, екінші бөлігі тұздылау келген көл:', options: ['Зайсан', 'Балқаш', 'Алакөл', 'Бурабай'] },
    en: { q: "The lake that is fresh in one part and brackish in the other:", options: ["Zaysan", "Balkhash", "Alakol", "Burabay"] },
  },
  {
    id: 'g3', subject: 'geography', answer: 2,
    ru: { q: 'Государство, с которым у Казахстана самая протяжённая граница:', options: ['Китай', 'Узбекистан', 'Россия', 'Кыргызстан'] },
    kk: { q: 'Қазақстанның ең ұзын шекарасы қай мемлекетпен?', options: ['Қытай', 'Өзбекстан', 'Ресей', 'Қырғызстан'] },
    en: { q: "The country with which Kazakhstan shares its longest border:", options: ["China", "Uzbekistan", "Russia", "Kyrgyzstan"] },
  },
  {
    id: 'g4', subject: 'geography', answer: 1, hard: true,
    ru: { q: 'Масштаб карты 1:50 000, расстояние на карте 3 см. Расстояние на местности:', options: ['150 м', '1,5 км', '15 км', '500 м'], explain: '3 см × 50 000 = 150 000 см = 1,5 км.' },
    kk: { q: 'Карта масштабы 1:50 000, картадағы қашықтық 3 см. Жердегі қашықтық:', options: ['150 м', '1,5 км', '15 км', '500 м'], explain: '3 см × 50 000 = 150 000 см = 1,5 км.' },
    en: { q: "Map scale 1:50,000, distance on the map 3 cm. The distance on the ground is:", options: ["150 m", "1.5 km", "15 km", "500 m"], explain: "3 cm × 50,000 = 150,000 cm = 1.5 km." },
  },

  // ── Математика ──────────────────────────────────────────────────────
  {
    id: 'm1', subject: 'math', answer: 0, hard: true,
    ru: { q: 'Найдите сумму корней уравнения x² − 7x + 10 = 0.', options: ['7', '−7', '10', '3'], explain: 'По теореме Виета x₁ + x₂ = −b/a = 7.' },
    kk: { q: 'x² − 7x + 10 = 0 теңдеуі түбірлерінің қосындысын табыңыз.', options: ['7', '−7', '10', '3'], explain: 'Виет теоремасы бойынша x₁ + x₂ = −b/a = 7.' },
    en: { q: "Find the sum of the roots of x² − 7x + 10 = 0.", options: ["7", "−7", "10", "3"], explain: "By Vieta's theorem x₁ + x₂ = −b/a = 7." },
  },
];
