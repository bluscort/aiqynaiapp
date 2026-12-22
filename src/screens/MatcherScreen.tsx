import { Control } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { IntlMatcher } from '@/components/IntlMatcher';
import { ChoicePlan } from '@/components/ChoicePlan';
import { Card, Chip, Label, PrimaryButton, Segmented } from '@/components/ui';
import { COMBOS } from '@/data/combos';
import { resolveTarget } from '@/data/target';
import { useLang, useT, type StringKey } from '@/i18n';
import { EXAM_LABEL, EXAMS, recommendedExam, type ExamId } from '@/lib/intlMatcher';
import { SCREENSHOT_MODE, onScreenshotCommand } from '@/lib/screenshotMode';
import { buildPlan, formatPlan, pct, type MatchPlan, type ScoredProgram, type Tier } from '@/lib/matcher';
import { useUserStore } from '@/store/userStore';
import { themed, useColors, radius } from '@/theme';

const MAX_SCORE = 140;
const TIERS: { tier: Tier; label: StringKey; icon: keyof typeof Ionicons.glyphMap }[] = [
  { tier: 'reach', label: 'tierReach', icon: 'star-outline' },
  { tier: 'target', label: 'tierTarget', icon: 'checkmark-circle-outline' },
  { tier: 'safety', label: 'tierSafety', icon: 'shield-checkmark-outline' },
];

function ProgramRow({ item }: { item: ScoredProgram }) {
  const colors = useColors();
  const styles = useStyles();
  const lang = useLang();
  const t = useT();
  return (
    <View style={styles.programRow}>
      <View style={styles.flex}>
        <Text style={styles.programUni}>
          {item.university.short[lang]} · {item.program.gop}
        </Text>
        <Text style={styles.programName}>
          {item.program.name[lang]}
        </Text>
        <Text style={styles.programMeta}>
          ~{item.effectiveCutoff} · {t('grants', { n: item.program.grants })}
        </Text>
        {item.program.note && <Text style={styles.note}>{item.program.note[lang]}</Text>}
      </View>
      <Text style={[styles.prob, { color: colors.tiers[item.tier] }]}>{pct(item.probability)}</Text>
    </View>
  );
}

export function MatcherScreen({ bottomInset }: { bottomInset: number }) {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const lang = useLang();
  const input = useUserStore((s) => s.matcher);
  const setMatcher = useUserStore((s) => s.setMatcher);
  const targetUniId = useUserStore((s) => s.targetUniId);
  const [plan, setPlan] = useState<MatchPlan | null>(null);

  // Inputs changed after calculating: results are stale, hide them until recalculated.
  useEffect(() => setPlan(null), [input.score, input.combo, input.rural, input.social]);

  const calculate = () => {
    setPlan(buildPlan(input, targetUniId));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const setScore = (score: number) => setMatcher({ score: Math.max(0, Math.min(MAX_SCORE, Math.round(score))) });

  // The mode follows the target university (KZ → UNT, USA → SAT, …) unless the student picked one by hand.
  const autoExam = recommendedExam(targetUniId);
  const exam: ExamId = input.exam ?? autoExam;
  const calculateRef = useRef(calculate);
  calculateRef.current = calculate;
  useEffect(() => {
    if (!SCREENSHOT_MODE || exam !== 'unt') return;
    return onScreenshotCommand((c) => c === 'calc' && calculateRef.current());
  }, [exam]);
  const pickExam = (next: ExamId) => setMatcher({ exam: next === autoExam ? null : next });
  const targetShort = resolveTarget(targetUniId, lang).short;

  return (
    <ScrollView style={styles.flex} contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 20 }]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>{t('matcherTitle')}</Text>
      <Text style={styles.subtitle}>
        {exam === 'unt' ? t('matcherSub') : t('matcherSubIntl', { exam: EXAM_LABEL[exam] })}
      </Text>

      <View style={styles.gap}>
        <Segmented
          value={exam}
          onChange={pickExam}
          options={EXAMS.map((e) => ({ value: e, label: e === 'unt' ? t('examUnt') : e === 'toefl' ? 'TOEFL' : EXAM_LABEL[e] }))}
        />
        {input.exam === null ? (
          <Text style={styles.examHint}>
            {t('matcherAutoHint', { uni: targetShort })}
          </Text>
        ) : (
          <View style={styles.examHintRow}>
            <Text style={styles.manualHint}>{t('matcherManualHint')}</Text>
            <Control onPress={() => setMatcher({ exam: null })} style={styles.resetButton} hitSlop={4}>
              <Text style={styles.examReset}>{t('matcherResetAuto')}</Text>
            </Control>
          </View>
        )}
      </View>

      {exam !== 'unt' ? (
        <IntlMatcher exam={exam} />
      ) : (
        <>
          <Card style={styles.gap}>
            <Label>{t('untScore')}</Label>
            <View style={styles.scoreRow}>
              <Control onPress={() => setScore(input.score - 1)} style={styles.stepBtn} hitSlop={6}>
                <Ionicons name="remove" size={20} color={colors.text} />
              </Control>
              <Text style={styles.score} numberOfLines={1} adjustsFontSizeToFit>
                {input.score}
                <Text style={styles.scoreMax}> / {MAX_SCORE}</Text>
              </Text>
              <Control onPress={() => setScore(input.score + 1)} style={styles.stepBtn} hitSlop={6}>
                <Ionicons name="add" size={20} color={colors.text} />
              </Control>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={MAX_SCORE}
              step={1}
              value={input.score}
              onValueChange={setScore}
              minimumTrackTintColor={colors.accent}
              maximumTrackTintColor={colors.border}
              thumbTintColor={colors.accent}
            />

            <View style={styles.divider} />
            <Label>{t('profileSubjects')}</Label>
            <View style={styles.chips}>
              {COMBOS.map((c) => (
                <Chip paired key={c.id} label={c.short[lang]} active={input.combo === c.id} onPress={() => setMatcher({ combo: c.id })} />
              ))}
            </View>

            <View style={styles.divider} />
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{t('ruralQuota')}</Text>
              <Switch value={input.rural} onValueChange={(rural) => setMatcher({ rural })} trackColor={{ true: colors.accent, false: colors.borderStrong }} thumbColor="#fff" />
            </View>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{t('socialQuota')}</Text>
              <Switch value={input.social} onValueChange={(social) => setMatcher({ social })} trackColor={{ true: colors.accent, false: colors.borderStrong }} thumbColor="#fff" />
            </View>
          </Card>

          <PrimaryButton label={t('calculate')} onPress={calculate} style={styles.gap} />

          {plan && (
            <Animated.View entering={FadeInDown.duration(320)} style={styles.results}>
              {plan.belowThreshold && (
                <View style={styles.warning}>
                  <Text style={styles.warningText}>{t('belowThreshold', { min: plan.minThreshold })}</Text>
                </View>
              )}

              {!plan.belowThreshold &&
                TIERS.map(({ tier, label, icon }) => {
                  const items = plan[tier];
                  return (
                    <Card key={tier} style={styles.tierCard}>
                      <View style={styles.tierHeader}>
                        <Ionicons name={icon} size={18} color={colors.tiers[tier]} />
                        <Text style={[styles.tierTitle, { color: colors.tiers[tier] }]}>{t(label)}</Text>
                      </View>
                      {items.length === 0 ? (
                        <Text style={styles.empty}>{t('tierEmpty')}</Text>
                      ) : (
                        items.map((item) => <ProgramRow key={item.program.id} item={item} />)
                      )}
                    </Card>
                  );
                })}

              {plan.choices.length > 0 && (
                <ChoicePlan
                  choices={plan.choices.map((c) => ({
                    id: c.program.id,
                    name: `${c.university.short[lang]} — ${c.program.gop} ${c.program.name[lang]}`,
                    tier: c.tier,
                    probability: c.probability,
                  }))}
                  hasSafety={plan.hasSafety}
                  message={formatPlan(plan, input, lang)}
                />
              )}

              <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
            </Animated.View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4 },
  gap: { marginTop: 16 },
  slider: { width: '100%', minHeight: 40, overflow: 'hidden' },
  examHintRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  examHint: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 10, paddingHorizontal: 4 },
  manualHint: { color: colors.muted, fontSize: 12, lineHeight: 17, paddingLeft: 4 },
  resetButton: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.md },
  examReset: { fontSize: 12, lineHeight: 17, color: colors.accent, fontWeight: '700', textAlign: 'center' },
  scoreRow: { gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { flexShrink: 1, textAlign: 'center', color: colors.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scoreMax: { color: colors.faint, fontSize: 18, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  toggleLabel: { color: colors.text, fontSize: 15, flex: 1, paddingRight: 12 },
  results: { marginTop: 20, gap: 12 },
  warning: { backgroundColor: colors.wrong.bg, padding: 16, borderRadius: 18 },
  warningText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  tierCard: { gap: 10 },
  tierHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tierTitle: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '800' },
  empty: { color: colors.faint, fontSize: 13 },
  programRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 5 },
  programUni: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  programName: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  programMeta: { color: colors.faint, fontSize: 12, lineHeight: 17, marginTop: 4 },
  note: { color: colors.accent, fontSize: 11, marginTop: 3 },
  prob: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  disclaimer: { color: colors.faint, fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 8 },
}));
