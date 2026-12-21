import { GlassPressable } from '@/components/Glass';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Linking, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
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
import { themed, useColors, radius } from '@/theme';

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
    <GlassPressable onPress={() => void Linking.openURL(item.uni.url)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={styles.rowTitle} numberOfLines={2}>
          {item.uni.name}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {locationLabel(item.uni, lang)}
        </Text>
        <Text style={styles.rowMeta}>
          {[`${EXAM_LABEL[exam]} ${t('needScore', { need: formatExamScore(exam, item.required) })}`, formatRanks(item.uni), fee]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <Text style={[styles.prob, { color: colors.tiers[item.tier] }]}>{pct(item.probability)}</Text>
    </GlassPressable>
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
  const [copied, setCopied] = useState(false);

  // Inputs changed after calculating: results are stale, hide them until recalculated.
  useEffect(() => setPlan(null), [exam, score, targetUniId]);

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(id);
  }, [copied]);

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

  const copy = async () => {
    if (!plan) return;
    await Clipboard.setStringAsync(formatIntlPlan(plan, lang));
    setCopied(true);
  };

  return (
    <>
      <Card style={styles.gap}>
        <Label>{t('examScore', { exam: EXAM_LABEL[exam] })}</Label>
        <View style={styles.scoreRow}>
          <GlassPressable onPress={() => setScore(score - scale.step)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="−">
            <Ionicons name="remove" size={20} color={colors.text} />
          </GlassPressable>
          <Text style={styles.score}>
            {formatExamScore(exam, score)}
            <Text style={styles.scoreMax}> / {scale.max}</Text>
          </Text>
          <GlassPressable onPress={() => setScore(score + scale.step)} style={styles.stepBtn} hitSlop={6} accessibilityRole="button" accessibilityLabel="+">
            <Ionicons name="add" size={20} color={colors.text} />
          </GlassPressable>
        </View>
        <Slider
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
            <Card style={[styles.tierCard, { borderColor: colors.tiers[plan.dream.tier] }]}>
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
            <Card key={tier} style={[styles.tierCard, { borderColor: colors.tiers[tier] }]}>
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
            <Card style={styles.tierCard}>
              <Label>{t('finalPlan')}</Label>
              {plan.choices.map((c, i) => (
                <View key={c.uni.id} style={styles.choiceRow}>
                  <Text style={styles.choiceIndex}>{i + 1}</Text>
                  <View style={[styles.tierBadge, { backgroundColor: `${colors.tiers[c.tier]}26` }]}>
                    <Text style={[styles.tierBadgeText, { color: colors.tiers[c.tier] }]}>{c.tier.toUpperCase()}</Text>
                  </View>
                  <Text style={styles.choiceText} numberOfLines={2}>
                    {c.uni.name}
                  </Text>
                  <Text style={styles.choiceProb}>{pct(c.probability)}</Text>
                </View>
              ))}
              {!plan.hasSafety && <Text style={styles.warnInline}>{t('noSafety')}</Text>}
              <View style={styles.exportRow}>
                <PrimaryButton label={copied ? t('copied') : t('copy')} onPress={() => void copy()} tone="ghost" style={styles.flex} />
                <PrimaryButton label={t('share')} onPress={() => void Share.share({ message: formatIntlPlan(plan, lang) })} tone="ghost" style={styles.flex} />
              </View>
            </Card>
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
  pressed: { opacity: 0.6 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  stepBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { color: colors.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  scoreMax: { color: colors.faint, fontSize: 18, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 8 },
  results: { marginTop: 20, gap: 12 },
  warning: { padding: 14, borderRadius: 16, backgroundColor: colors.wrong.bg, borderWidth: 2, borderColor: colors.red },
  warningText: { color: colors.text, fontSize: 14, lineHeight: 20 },
  pool: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  tierCard: { gap: 10 },
  tierHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tierTitle: { fontSize: 14, fontWeight: '800' },
  empty: { color: colors.faint, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  rowSub: { color: colors.muted, fontSize: 13, marginTop: 1 },
  rowMeta: { color: colors.faint, fontSize: 12, marginTop: 2 },
  prob: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  choiceIndex: { color: colors.faint, fontSize: 14, fontWeight: '800', width: 14 },
  tierBadge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, minWidth: 62, alignItems: 'center' },
  tierBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  choiceText: { color: colors.text, fontSize: 13, flex: 1 },
  choiceProb: { color: colors.muted, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  warnInline: { color: colors.accent, fontSize: 12, lineHeight: 17 },
  exportRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  disclaimer: { color: colors.faint, fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 8 },
}));
