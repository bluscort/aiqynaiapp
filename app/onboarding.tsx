import { Control } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Izyumchik } from '@/components/izyumchik';
import { Chip, PrimaryButton } from '@/components/ui';
import { COMBOS, type ComboId } from '@/data/combos';
import { resolveTarget, worldTargetId } from '@/data/target';
import { UNIVERSITIES } from '@/data/universities';
import { WORLD_UNIVERSITY_COUNT, locationLabel, normalize, searchWorldUniversities } from '@/data/worldUniversities';
import { translate, type Lang } from '@/i18n';
import { LANGS } from '@/i18n/types';
import { EXAM_LABEL, EXAM_SCALE, formatExamScore, recommendedExam, type ExamId, type IntlExam } from '@/lib/intlMatcher';
import { PRIVACY_POLICY_URL } from '@/config';
import { isAIConfigured } from '@/lib/ai';
import { SCREENSHOT_MODE } from '@/lib/screenshotMode';
import { FREE_DAILY_QUESTIONS } from '@/lib/subscription';
import { useUserStore } from '@/store/userStore';
import { themed, useColors, radius } from '@/theme';

/**
 * First-launch dialog with the mascot. It asks for language, name, dream university,
 * grade and the score that matters for that university, then configures the app:
 * target university, Matcher exam (UNT / SAT / IELTS / TOEFL), profile subjects, scores.
 */

type Step = 'lang' | 'name' | 'uni' | 'grade' | 'combo' | 'score' | 'consent' | 'done';

interface Msg {
  id: number;
  from: 'bot' | 'me';
  text: string;
}

interface Suggestion {
  targetId: string;
  title: string;
  subtitle: string;
}

const LANG_LABEL: Record<Lang, string> = { ru: 'Русский', kk: 'Қазақша', en: 'English' };
const TYPING_MS = 650;
const DEFAULT_TARGET = 'satbayev';

let seq = 0;

export default function Onboarding() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [lang, setLang] = useState<Lang>(useUserStore.getState().language);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [step, setStep] = useState<Step | null>(null);
  const [typing, setTyping] = useState(true);
  const [input, setInput] = useState('');

  // Answers collected along the way.
  const answers = useRef<{ name: string; targetId: string; grade: 10 | 11; combo?: ComboId; score?: number }>({
    name: '',
    targetId: DEFAULT_TARGET,
    grade: 11,
  });
  const exam = useRef<ExamId>('unt');

  /** The mascot "types" each line in turn; the answer controls appear after the last one. */
  const say = (lines: string | string[], next: Step, delay = TYPING_MS) => {
    const queue = Array.isArray(lines) ? lines : [lines];
    setTyping(true);
    setStep(null);
    queue.forEach((text, i) => {
      setTimeout(() => {
        setMessages((m) => [...m, { id: seq++, from: 'bot', text }]);
        if (i === queue.length - 1) {
          setTyping(false);
          setStep(next);
        }
      }, delay + i * TYPING_MS);
    });
  };
  const reply = (text: string) => {
    void Haptics.selectionAsync();
    setMessages((m) => [...m, { id: seq++, from: 'me', text }]);
    setInput('');
  };

  // Screenshot mode only: jump straight to the AI-consent step.
  const { step: jump } = useLocalSearchParams<{ step?: string }>();

  // The mascot pops in first, then starts talking.
  useEffect(() => {
    if (SCREENSHOT_MODE && jump === 'consent') {
      answers.current.name = 'Alex';
      say(translate(lang, 'obConsentIntro'), 'consent', 800);
      return;
    }
    say(translate(lang, 'obHello'), 'lang', 1100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const id = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [messages.length, typing, step]);

  // ── Steps ──────────────────────────────────────────────────────────

  const pickLang = (l: Lang) => {
    setLang(l);
    useUserStore.getState().setLanguage(l);
    reply(LANG_LABEL[l]);
    say(translate(l, 'obAskName'), 'name');
  };

  const submitName = () => {
    const name = input.trim().slice(0, 32);
    if (!name) return;
    answers.current.name = name;
    reply(name);
    say(t('obAskUni', { name, n: WORLD_UNIVERSITY_COUNT.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU') }), 'uni');
  };

  const query = step === 'uni' ? input : '';
  const suggestions = useMemo<Suggestion[]>(() => {
    const q = normalize(query);
    if (q.length < 2) return [];
    const local: Suggestion[] = UNIVERSITIES.filter((u) =>
      LANGS.some((l) => normalize(`${u.short[l]} ${u.name[l]}`).includes(q)) || normalize(u.id).includes(q),
    )
      .slice(0, 3)
      .map((u) => ({ targetId: u.id, title: u.name[lang], subtitle: `${u.city[lang]} · ${translate(lang, 'uniLocalGrants')}` }));
    const world: Suggestion[] = searchWorldUniversities(query, 6).map((u) => ({
      targetId: worldTargetId(u),
      title: u.name,
      subtitle: locationLabel(u, lang),
    }));
    // A Kazakh university with UNT grant data beats its own UniPage entry.
    const localNames = new Set(local.map((s) => normalize(s.title)));
    return [...local, ...world.filter((w) => !localNames.has(normalize(w.title)))].slice(0, 5);
  }, [query, lang]);

  const pickUni = (s: Suggestion) => {
    answers.current.targetId = s.targetId;
    exam.current = recommendedExam(s.targetId);
    reply(s.title);
    const target = resolveTarget(s.targetId, lang);
    say([t('obUniPicked', { uni: target.name, place: target.location }), t('obAskGrade')], 'grade');
  };

  const submitUni = () => {
    if (suggestions[0]) pickUni(suggestions[0]);
    else if (input.trim()) say(t('obUniNoMatch'), 'uni', 300);
  };

  const unknownUni = () => {
    answers.current.targetId = DEFAULT_TARGET;
    exam.current = 'unt';
    reply(t('obUniUnknown'));
    say([t('obUniUnknownReply'), t('obAskGrade')], 'grade');
  };

  const pickGrade = (grade: 10 | 11, label: string) => {
    answers.current.grade = grade;
    reply(label);
    if (exam.current === 'unt') say(t('obAskCombo'), 'combo');
    else askScore();
  };

  const pickCombo = (combo: ComboId, label: string) => {
    answers.current.combo = combo;
    reply(label);
    askScore();
  };

  const scale = exam.current === 'unt' ? { min: 0, max: 140, step: 1 } : EXAM_SCALE[exam.current as IntlExam];

  const askScore = () => {
    if (exam.current === 'unt') say(t('obAskUntScore'), 'score');
    else {
      const target = resolveTarget(answers.current.targetId, lang);
      say(t('obAskExamScore', { uni: target.name, exam: EXAM_LABEL[exam.current as IntlExam], min: scale.min, max: scale.max }), 'score');
    }
  };

  const submitScore = () => {
    const value = Number(input.replace(',', '.').trim());
    if (!input.trim() || !Number.isFinite(value) || value < scale.min || value > scale.max) {
      say(t('obScoreInvalid', { min: scale.min, max: scale.max }), 'score', 300);
      return;
    }
    const snapped = Math.round(value / scale.step) * scale.step;
    answers.current.score = snapped;
    reply(exam.current === 'unt' ? String(Math.round(snapped)) : formatExamScore(exam.current as IntlExam, snapped));
    askConsent();
  };

  const skipScore = () => {
    answers.current.score = undefined;
    reply(t('obNotYet'));
    askConsent();
  };

  /**
   * App Review 5.1.1(i)/5.1.2(i): before any personal data goes to the third-party AI, say what is
   * sent, to whom (Google LLC, Gemini API) and why, and ask. The answer is stored as aiConsent.
   */
  const askConsent = () => {
    if (!isAIConfigured) return finish();
    say(t('obConsentIntro'), 'consent');
  };

  const answerConsent = (allowed: boolean) => {
    useUserStore.getState().setAIConsent(allowed);
    reply(allowed ? t('obConsentAllowed') : t('obConsentDeclined'));
    finish();
  };

  const finish = () => {
    const target = resolveTarget(answers.current.targetId, lang);
    const examLabel = exam.current === 'unt' ? t('examUnt') : EXAM_LABEL[exam.current as IntlExam];
    say(t('obDone', { name: answers.current.name, uni: target.name, exam: examLabel, free: FREE_DAILY_QUESTIONS }), 'done');
  };

  const start = () => {
    const a = answers.current;
    const score = a.score;
    const matcherScore =
      score === undefined
        ? {}
        : exam.current === 'unt'
          ? { score: Math.round(score) }
          : { [exam.current]: score };
    useUserStore.getState().completeOnboarding({
      language: lang,
      name: a.name || useUserStore.getState().name,
      grade: a.grade,
      targetUniId: a.targetId,
      ...(a.combo ? { combo: a.combo } : {}),
      matcher: matcherScore,
    });
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/');
  };

  // ── UI ─────────────────────────────────────────────────────────────

  const textStep = step === 'name' || step === 'uni' || step === 'score';
  const onSubmit = step === 'name' ? submitName : step === 'uni' ? submitUni : submitScore;

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Animated.View entering={ZoomIn.springify().damping(11).mass(0.8)}>
          <Izyumchik mood="happy" size={step === null && messages.length === 0 ? 150 : 96} thinking={typing} />
        </Animated.View>
      </View>

      <ScrollView ref={scrollRef} style={styles.flex} contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled">
        {messages.map((m) => (
          <Animated.View
            key={m.id}
            entering={(m.from === 'bot' ? FadeInUp : FadeInDown).duration(280)}
            style={[styles.bubble, m.from === 'bot' ? styles.botBubble : styles.meBubble]}
          >
            <Text style={[styles.bubbleText, m.from === 'me' && styles.meText]}>{m.text}</Text>
          </Animated.View>
        ))}
        {typing && (
          <Animated.Text entering={FadeIn.duration(200)} style={styles.typing}>
            {t('obTyping')}
          </Animated.Text>
        )}
      </ScrollView>

      <View style={[styles.composer, step === 'consent' && styles.consentComposer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {step === 'lang' && (
          <View style={styles.chips}>
            {(['ru', 'kk', 'en'] as Lang[]).map((l) => (
              <Chip key={l} label={LANG_LABEL[l]} active={false} onPress={() => pickLang(l)} />
            ))}
          </View>
        )}

        {step === 'uni' && (
          <View style={styles.suggestions}>
            {suggestions.map((s) => (
              <Control key={s.targetId} onPress={() => pickUni(s)} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                <Text style={styles.suggestionTitle} numberOfLines={1}>
                  {s.title}
                </Text>
                <Text style={styles.suggestionSub} numberOfLines={1}>
                  {s.subtitle}
                </Text>
              </Control>
            ))}
            {suggestions.length === 0 && (
              <View style={styles.chips}>
                <Chip label={t('obUniUnknown')} active={false} onPress={unknownUni} />
              </View>
            )}
          </View>
        )}

        {step === 'grade' && (
          <View style={styles.chips}>
            <Chip label={t('gradeN', { n: 10 })} active={false} onPress={() => pickGrade(10, t('gradeN', { n: 10 }))} />
            <Chip label={t('gradeN', { n: 11 })} active={false} onPress={() => pickGrade(11, t('gradeN', { n: 11 }))} />
            <Chip label={t('obGraduated')} active={false} onPress={() => pickGrade(11, t('obGraduated'))} />
          </View>
        )}

        {step === 'combo' && (
          <View style={styles.chips}>
            {COMBOS.map((c) => (
              <Chip paired key={c.id} label={c.short[lang]} active={false} onPress={() => pickCombo(c.id, c.short[lang])} />
            ))}
          </View>
        )}

        {step === 'score' && (
          <View style={styles.chips}>
            <Chip label={t('obNotYet')} active={false} onPress={skipScore} />
          </View>
        )}

        {textStep && (
          <View style={styles.inputRow}>
            <TextInput
              value={input}
              onChangeText={setInput}
              onSubmitEditing={onSubmit}
              autoFocus
              autoCorrect={step !== 'uni'}
              autoCapitalize={step === 'name' ? 'words' : 'none'}
              keyboardType={step === 'score' ? 'decimal-pad' : 'default'}
              returnKeyType="send"
              placeholder={step === 'name' ? t('obNamePlaceholder') : step === 'uni' ? t('obUniPlaceholder') : t('obScorePlaceholder')}
              placeholderTextColor={colors.faint}
              selectionColor={colors.accent}
              style={styles.input}
              maxLength={step === 'score' ? 6 : 60}
            />
            <Control
              tone="primary" onPress={onSubmit}
              disabled={!input.trim()}
              style={[styles.send, !input.trim() && styles.sendDisabled]}
              accessibilityRole="button"
              accessibilityLabel={t('sendMessage')}
            >
              <Ionicons name="arrow-up" size={20} color={colors.primaryText} />
            </Control>
          </View>
        )}

        {step === 'consent' && (
          <ScrollView style={styles.consentScroll} keyboardShouldPersistTaps="handled">
            <Animated.View entering={FadeInUp.duration(300)}>
              <View style={styles.consent}>
                {(
                  [
                    ['obConsentWhat', 'obConsentWhatText', 'chatbubbles-outline'],
                    ['obConsentWho', 'obConsentWhoText', 'business-outline'],
                    ['obConsentWhy', 'obConsentWhyText', 'shield-checkmark-outline'],
                  ] as const
                ).map(([title, text, icon]) => (
                  <View key={title} style={styles.consentRow}>
                    <Ionicons name={icon} size={18} color={colors.accent} style={styles.consentIcon} />
                    <View style={styles.flex}>
                      <Text style={styles.consentTitle}>{t(title)}</Text>
                      <Text style={styles.consentText}>{t(text)}</Text>
                    </View>
                  </View>
                ))}
                <Text style={styles.consentAsk}>{t('obConsentAsk')}</Text>
                <Text style={styles.consentNote}>{t('obConsentChange')}</Text>
                {!!PRIVACY_POLICY_URL && (
                  <Control onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)} accessibilityRole="link" style={styles.consentLater}>
                    <Text style={styles.consentLink}>{t('privacyPolicy')}</Text>
                  </Control>
                )}
                <PrimaryButton label={t('obConsentAllow')} onPress={() => answerConsent(true)} />
                <Control onPress={() => answerConsent(false)} style={styles.consentLater} accessibilityRole="button">
                  <Text style={styles.consentLaterText}>{t('obConsentLater')}</Text>
                </Control>
              </View>
            </Animated.View>
          </ScrollView>
        )}

        {step === 'done' && (
          <Animated.View entering={FadeInUp.duration(300)}>
            <PrimaryButton label={t('obStart')} onPress={start} />
          </Animated.View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { alignItems: 'center', paddingBottom: 8 },
  thread: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 10 },
  bubble: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 19 },
  botBubble: { backgroundColor: colors.surface, alignSelf: 'flex-start', maxWidth: '84%' },
  meBubble: { backgroundColor: colors.outgoing, alignSelf: 'flex-end', maxWidth: '84%' },
  bubbleText: { color: colors.text, fontSize: 16, lineHeight: 21 },
  meText: { color: colors.actionText },
  typing: { color: colors.faint, fontSize: 13, marginLeft: 4 },
  composer: { paddingHorizontal: 16, paddingTop: 10, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestions: { gap: 6 },
  suggestion: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.6 },
  suggestionTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  suggestionSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  consentComposer: { flexShrink: 1 },
  consentScroll: { flexGrow: 0 },
  consent: {
    backgroundColor: colors.surface,
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
  },
  consentRow: { flexDirection: 'row', gap: 10 },
  consentIcon: { marginTop: 2 },
  consentTitle: { color: colors.text, fontSize: 14, fontWeight: '800' },
  consentText: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 1 },
  consentAsk: { color: colors.text, fontSize: 14, lineHeight: 20, fontWeight: '600', marginTop: 2 },
  consentNote: { color: colors.faint, fontSize: 12, lineHeight: 16 },
  consentLink: { color: colors.accent, fontSize: 13, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
  consentLater: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', paddingVertical: 10, borderRadius: radius.md },
  consentLaterText: { color: colors.muted, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
}));
