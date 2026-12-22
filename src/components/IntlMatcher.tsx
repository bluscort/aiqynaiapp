import { Control } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ChoicePlan } from '@/components/ChoicePlan';
import { Card, Label, PrimaryButton } from '@/components/ui';
import { resolveTarget } from '@/data/target';
import { formatRanks, locationLabel } from '@/data/worldUniversities';
import { useLang, useT, type StringKey } from '@/i18n';
import {
  EXAM_LABEL,
  EXAM_SCALE,
  buildIntlPlan,
  formatExamScore,
  formatIntlPlan,
  type IntlExam,
  type IntlPlan,
  type ScoredUniversity,
} from '@/lib/intlMatcher';
import { pct, type Tier } from '@/lib/matcher';
import { SCREENSHOT_MODE, onScreenshotCommand } from '@/lib/screenshotMode';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';

const TIERS: { tier: Tier; label: StringKey; icon: keyof typeof Ionicons.glyphMap }[] = [
  { tier: 'reach', label: 'tierReach', icon: 'star-outline' },
  { tier: 'target', label: 'tierTarget', icon: 'checkmark-circle-outline' },
  { tier: 'safety', label: 'tierSafety', icon: 'shield-checkmark-outline' },
];

function UniRow({ item, exam }: { item: ScoredUniversity; exam: IntlExam }) {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const lang = useLang();
  const fee = item.uni.bachelor ? t('uniTuitionFrom', { v: item.uni.bachelor[0].toLocaleString('en-US') }) : '';
  return (
    <Control onPress={() => void Linking.openURL(item.uni.url)} style={styles.row} accessibilityRole="link">
      <View style={styles.rowHeader}>
        <View style={styles.flex}>
          <Text style={styles.rowTitle}>{item.uni.name}</Text>
          <Text style={styles.rowSub}>{locationLabel(item.uni, lang)}</Text>
        </View>
        <Text style={[styles.prob, { color: colors.tiers[item.tier] }]}>{pct(item.probability)}</Text>
      </View>
      <Text style={styles.rowMeta}>
        {[`${EXAM_LABEL[exam]} ${t('needScore', { need: formatExamScore(exam, item.required) })}`, formatRanks(item.uni, 'card'), fee]
          .filter(Boolean)
          .join('\n')}
      </Text>
    </Control>
  );
}

export function IntlMatcher({ exam }: { exam: IntlExam }) {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const lang = useLang();
  const score = useUserStore((s) => s.matcher[exam]);
  const setMatcher = useUserStore((s) => s.setMatcher);
  const targetUniId = useUserStore((s) => s.targetUniId);
  const target = resolveTarget(targetUniId, lang);
  const scale = EXAM_SCALE[exam];
  const [plan, setPlan] = useState<IntlPlan | null>(null);

  // Inputs changed after calculating: results are stale, hide them until recalculated.
  useEffect(() => setPlan(null), [exam, score, targetUniId]);

  const setScore = (v: number) => {
    const snapped = Math.round(v / scale.step) * scale.step;
    setMatcher({ [exam]: Math.max(scale.min, Math.min(scale.max, Number(snapped.toFixed(1)))) });
  };

  const calculate = () => {
    setPlan(buildIntlPlan(exam, score, targetUniId, lang));
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const calculateRef = useRef(calculate);
  calculateRef.current = calculate;
  useEffect(() => {
    if (!SCREENSHOT_MODE) return;
    return onScreenshotCommand((c) => c === 'calc' && calculateRef.current());
  }, []);

  return (
    <>
      <Card style={styles.gap}>
        <Label>{t('examScore', { exam: EXAM_LABEL[exam] })}</Label>
        <View style={styles.scoreRow}>
          <Control onPress={() => setScore(score - scale.step)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="−">
            <Ionicons name="remove" size={20} color={colors.text} />
          </Control>
          <Text style={styles.score} numberOfLines={1} adjustsFontSizeToFit>
            {formatExamScore(exam, score)}
            <Text style={styles.scoreMax}> / {scale.max}</Text>
          </Text>
          <Control onPress={() => setScore(score + scale.step)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="+">
            <Ionicons name="add" size={20} color={colors.text} />
          </Control>
        </View>
        <Slider
          style={styles.slider}
          minimumValue={scale.min}
          maximumValue={scale.max}
          step={scale.step}
          value={score}
          onValueChange={setScore}
          minimumTrackTintColor={colors.accent}
          maximumTrackTintColor={colors.border}
          thumbTintColor={colors.accent}
        />
        {exam !== 'sat' && <Text style={styles.note}>{t('intlLanguageNote', { exam: EXAM_LABEL[exam] })}</Text>}
        {!target.world && <Text style={styles.note}>{t('intlNoTarget')}</Text>}
      </Card>

      <PrimaryButton label={t('calculateIntl')} onPress={calculate} style={styles.gap} />

      {plan && (
        <Animated.View entering={FadeInDown.duration(320)} style={styles.results}>
          {plan.dream && (
            <Card>
              <Label>{t('dreamUni')}</Label>
              <UniRow item={plan.dream} exam={exam} />
            </Card>
          )}

          <Text style={styles.pool}>{t('intlPool', { country: plan.countryName })}</Text>

          {plan.belowRange && (
            <View style={styles.warning}>
              <Text style={styles.warningText}>{t('intlBelowRange', { exam: EXAM_LABEL[exam], country: plan.countryName })}</Text>
            </View>
          )}

          {!plan.belowRange && TIERS.map(({ tier, label, icon }) => (
            <Card key={tier} style={styles.tierCard}>
              <View style={styles.tierHeader}>
                <Ionicons name={icon} size={18} color={colors.tiers[tier]} />
                <Text style={[styles.tierTitle, { color: colors.tiers[tier] }]}>{t(label)}</Text>
              </View>
              {plan[tier].length === 0 ? (
                <Text style={styles.empty}>{t('tierEmpty')}</Text>
              ) : (
                plan[tier].map((item) => <UniRow key={item.uni.id} item={item} exam={exam} />)
              )}
            </Card>
          ))}

          {!plan.belowRange && plan.choices.length > 0 && (
            <ChoicePlan
              choices={plan.choices.map((c) => ({
                id: c.uni.id,
                name: c.uni.name,
                tier: c.tier,
                probability: c.probability,
              }))}
              hasSafety={plan.hasSafety}
              message={formatIntlPlan(plan, lang)}
            />
          )}

          <Text style={styles.disclaimer}>{t('intlDisclaimer')}</Text>
        </Animated.View>
      )}
    </>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  flex: { flex: 1 },
  gap: { marginTop: 16 },
  slider: { width: '100%', minHeight: 40, overflow: 'hidden' },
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
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 8 },
  results: { marginTop: 20, gap: 12 },
  warning: { backgroundColor: colors.wrong.bg, padding: 16, borderRadius: 18 },
  warningText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  pool: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  tierCard: { gap: 10 },
  tierHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tierTitle: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '800' },
  empty: { color: colors.faint, fontSize: 13 },
  row: { paddingHorizontal: 14, paddingVertical: 13, borderRadius: 16, gap: 8 },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  rowSub: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  rowMeta: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  prob: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  disclaimer: { color: colors.faint, fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 8 },
}));
