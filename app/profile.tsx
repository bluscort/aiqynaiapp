import { Control, IconButton } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Linking, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/Avatar';
import { RewardCount } from '@/components/RewardCount';
import { RadarChart } from '@/components/RadarChart';
import { PRIVACY_POLICY_URL, SUPPORT_EMAIL } from '@/config';
import { Card, Chip, Label, Segmented, Sheet } from '@/components/ui';
import { COMBOS, SUBJECTS, SUBJECT_LABELS, SUBJECT_SHORT } from '@/data/combos';
import { resolveTarget } from '@/data/target';
import { TARGET_UNIVERSITY_IDS, getUniversity } from '@/data/universities';
import { WORLD_UNIVERSITY_COUNT } from '@/data/worldUniversities';
import { useMascot } from '@/hooks/useMascot';
import { useLang, useT, type Lang } from '@/i18n';
import { todayKey } from '@/lib/date';
import { pickPhotoFromLibrary, removePhoto, takePhoto, type PhotoResult } from '@/lib/avatar';
import { levelFromXp } from '@/lib/format';
import { FREE_DAILY_QUESTIONS, manageSubscription, questionsLeft } from '@/lib/subscription';
import { cancelReminders, scheduleDailyReminder } from '@/lib/notifications';
import { useUserStore } from '@/store/userStore';
import { themed, useColors, radius } from '@/theme';

const REMINDER_HOURS = [8, 16, 19, 21];
const DEFAULT_NAME = 'Абитуриент';

export default function Profile() {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const store = useUserStore();
  const { streak } = useMascot();
  const [name, setName] = useState(store.name);
  const [reminderError, setReminderError] = useState(false);

  const commitName = () => {
    const trimmed = name.trim() || DEFAULT_NAME;
    setName(trimmed);
    store.updateProfile({ name: trimmed });
  };

  const setLanguage = (next: Lang) => {
    store.setLanguage(next);
    if (store.reminders.enabled) void scheduleDailyReminder(store.reminders.hour, store.reminders.minute, next);
  };

  const toggleReminders = async (enabled: boolean) => {
    setReminderError(false);
    if (!enabled) {
      await cancelReminders();
      store.setReminders({ enabled: false });
      return;
    }
    const ok = await scheduleDailyReminder(store.reminders.hour, store.reminders.minute, lang);
    if (!ok) return setReminderError(true);
    store.setReminders({ enabled: true });
  };

  const setReminderHour = async (hour: number) => {
    store.setReminders({ hour, minute: 0 });
    if (store.reminders.enabled) await scheduleDailyReminder(hour, 0, lang);
  };

  const target = resolveTarget(store.targetUniId, lang);

  const afterPhoto = (result: PhotoResult) => {
    if (result === 'denied') Alert.alert(t('photoTitle'), t('photoDenied'));
    else if (result === 'failed') Alert.alert(t('photoTitle'), t('photoFailed'));
  };
  const editPhoto = () => {
    const actions: { label: string; run: () => void; destructive?: boolean }[] = [
      { label: t('photoLibrary'), run: () => void pickPhotoFromLibrary().then(afterPhoto) },
      { label: t('photoCamera'), run: () => void takePhoto().then(afterPhoto) },
      ...(store.avatarFile ? [{ label: t('photoRemove'), run: removePhoto, destructive: true }] : []),
    ];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: t('photoTitle'),
          options: [...actions.map((a) => a.label), t('cancel')],
          cancelButtonIndex: actions.length,
          destructiveButtonIndex: actions.findIndex((a) => a.destructive),
        },
        (i) => actions[i]?.run(),
      );
    } else {
      Alert.alert(t('photoTitle'), undefined, [
        ...actions.map((a) => ({ text: a.label, onPress: a.run, style: a.destructive ? ('destructive' as const) : ('default' as const) })),
        { text: t('cancel'), style: 'cancel' as const },
      ]);
    }
  };
  const hasStats = SUBJECTS.some((s) => (store.subjectXp[s] ?? 0) > 0);
  const battles = store.arena.wins + store.arena.losses + store.arena.draws;

  return (
    <Sheet>
      <View style={styles.header}>
        <Text style={styles.title}>{t('profileTitle')}</Text>
        <IconButton icon="close" onPress={() => router.back()} label={t('close')} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={styles.identity}>
          <Control onPress={editPhoto} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel={t('photoTitle')}>
            <Avatar size={64} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={13} color={colors.primaryText} />
            </View>
          </Control>
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {store.name}
            </Text>
            <Text style={styles.sub}>
              Lvl {levelFromXp(store.xp)} · {t('gradeN', { n: store.grade })}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          {[
            { label: t('levelLabel'), value: levelFromXp(store.xp) },
            { label: t('totalXp'), value: store.xp },
            { label: t('streakLabel'), value: <RewardCount kind="streak" value={streak} size={16} /> },
            { label: t('battles'), value: battles },
          ].map((s) => (
            <View key={s.label} style={[styles.statBox, width / fontScale < 350 && styles.statHalf]}>
              {typeof s.value === 'number' ? <Text style={styles.statValue}>{s.value}</Text> : s.value}
              <Text style={styles.statLabel}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>

        <Card style={styles.section}>
          <Label>{t('premiumSection')}</Label>
          {store.premium ? (
            <>
              <Text style={styles.premiumOn}>{t('premiumActive')}</Text>
              <Control onPress={() => void manageSubscription()} style={styles.linkRow} accessibilityRole="button">
                <Ionicons name="settings-outline" size={18} color={colors.accent} />
                <Text style={styles.link}>{t('premiumManage')}</Text>
              </Control>
            </>
          ) : (
            <>
              <Text style={styles.muted}>{t('questionsLeft', { n: questionsLeft(todayKey()), free: FREE_DAILY_QUESTIONS })}</Text>
              <Control tone="primary" onPress={() => router.push('/paywall')} style={styles.premiumButton} accessibilityRole="button">
                <Ionicons name="sparkles" size={18} color={colors.primaryText} />
                <Text style={styles.premiumButtonText}>{t('premiumTitle')}</Text>
              </Control>
            </>
          )}
        </Card>

        <Card style={styles.section}>
          <Label>{t('language')}</Label>
          <Segmented
            value={lang}
            onChange={setLanguage}
            options={[
              { value: 'ru', label: 'Русский' },
              { value: 'kk', label: 'Қазақша' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Card>

        <Card style={styles.section}>
          <Label>{t('displayName')}</Label>
          <View style={styles.field}>
            <TextInput
              value={name}
              onChangeText={setName}
              onEndEditing={commitName}
              onBlur={commitName}
              maxLength={32}
              style={styles.input}
              placeholderTextColor={colors.faint}
              selectionColor={colors.accent}
              returnKeyType="done"
            />
          </View>

          <View style={styles.divider} />
          <Label>{t('targetUni')}</Label>
          <Control
            onPress={() => router.push('/university')}
            style={({ pressed }) => [styles.uniField, pressed && styles.pressed]}
            accessibilityRole="search"
            accessibilityLabel={t('uniSearchField', { n: WORLD_UNIVERSITY_COUNT })}
          >
            <Ionicons name="search" size={18} color={colors.faint} />
            <View style={styles.flex}>
              <Text style={styles.uniName}>
                {target.name}
              </Text>
              <Text style={styles.uniPlace}>
                {target.location}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.faint} />
          </Control>
          <Text style={styles.uniHint}>{t('uniSearchField', { n: WORLD_UNIVERSITY_COUNT.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU') })}</Text>
          <View style={styles.chips}>
            {TARGET_UNIVERSITY_IDS.map((id) => (
              <Chip
                key={id}
                label={getUniversity(id).short[lang]}
                active={store.targetUniId === id}
                onPress={() => store.updateProfile({ targetUniId: id })}
              />
            ))}
          </View>

          <View style={styles.divider} />
          <Label>{t('profileSubjects')}</Label>
          <View style={styles.chips}>
            {COMBOS.map((c) => (
              <Chip paired key={c.id} label={c.short[lang]} active={store.combo === c.id} onPress={() => store.updateProfile({ combo: c.id })} />
            ))}
          </View>

          <View style={styles.divider} />
          <Label>{t('grade')}</Label>
          <Segmented
            value={store.grade}
            onChange={(grade) => store.updateProfile({ grade })}
            options={[
              { value: 10 as const, label: t('gradeN', { n: 10 }) },
              { value: 11 as const, label: t('gradeN', { n: 11 }) },
            ]}
          />
        </Card>

        <Card style={styles.section}>
          <Label>{t('stats')}</Label>
          {hasStats ? (
            <View style={styles.radar}>
              <RadarChart axes={SUBJECTS.map((s) => ({ label: SUBJECT_SHORT[s][lang], value: store.subjectXp[s] ?? 0 }))} />
              <View style={styles.legend}>
                {SUBJECTS.filter((s) => (store.subjectXp[s] ?? 0) > 0).map((s) => (
                  <Text key={s} style={styles.legendItem}>
                    {SUBJECT_LABELS[s][lang]} · {store.subjectXp[s]} XP
                  </Text>
                ))}
              </View>
            </View>
          ) : (
            <Text style={styles.muted}>{t('statsEmpty')}</Text>
          )}
        </Card>

        <Card style={styles.section}>
          <Label>{t('reminders')}</Label>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{t('remindersToggle')}</Text>
            <Switch
              value={store.reminders.enabled}
              onValueChange={(v) => void toggleReminders(v)}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor="#fff"
            />
          </View>
          {reminderError && <Text style={styles.error}>{t('remindersDenied')}</Text>}
          <Text style={[styles.muted, styles.timeLabel]}>{t('reminderTime')}</Text>
          <Segmented
            value={store.reminders.hour}
            onChange={(hour) => void setReminderHour(hour)}
            options={REMINDER_HOURS.map((h) => ({ value: h, label: `${String(h).padStart(2, '0')}:00` }))}
          />
        </Card>

        <Card style={styles.section}>
          <Label>{t('privacySection')}</Label>
          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>{t('aiConsentToggle')}</Text>
            <Switch
              value={store.aiConsent}
              onValueChange={store.setAIConsent}
              trackColor={{ true: colors.accent, false: colors.borderStrong }}
              thumbColor="#fff"
            />
          </View>
          <Text style={styles.description}>{t('aiConsentHint')}</Text>
          {!!PRIVACY_POLICY_URL && (
            <Control onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)} style={styles.linkRow} accessibilityRole="link">
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.accent} />
              <Text style={styles.link}>{t('privacyPolicy')}</Text>
            </Control>
          )}
          {!!SUPPORT_EMAIL && (
            <Control onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} style={styles.linkRow} accessibilityRole="link">
              <Ionicons name="mail-outline" size={18} color={colors.accent} />
              <View style={styles.flex}>
                <Text style={styles.link}>{t('support')}</Text>
                <Text style={styles.email}>{SUPPORT_EMAIL}</Text>
              </View>
            </Control>
          )}
        </Card>
      </ScrollView>
    </Sheet>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 8 },
  title: { flex: 1, marginRight: 12, color: colors.text, fontSize: 24, fontWeight: '800' },
  content: { paddingHorizontal: 16, paddingTop: 8 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarWrap: { width: 64, height: 64, borderRadius: 32 },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: 20, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  statBox: {
    backgroundColor: colors.surface,
    flexGrow: 1,
    flexBasis: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  statHalf: { flexBasis: '45%' },
  statValue: { color: colors.text, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.faint, fontSize: 11, textAlign: 'center', marginTop: 3 },
  section: { marginTop: 14 },
  field: { backgroundColor: colors.bg, borderRadius: radius.md },
  input: {
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  divider: { height: 2, backgroundColor: colors.border, marginVertical: 14 },
  uniField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.7 },
  uniName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  uniPlace: { color: colors.muted, fontSize: 13, marginTop: 1 },
  uniHint: { color: colors.faint, fontSize: 12, marginTop: 6, marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  radar: { alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 8, marginTop: 10 },
  legendItem: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  toggleLabel: { flex: 1, color: colors.text, fontSize: 15, lineHeight: 21 },
  error: { color: colors.red, fontSize: 12, marginTop: 6 },
  premiumOn: { color: colors.accent, fontSize: 15, fontWeight: '800' },
  premiumButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  premiumButtonText: { flexShrink: 1, textAlign: 'center', color: colors.primaryText, fontSize: 16, fontWeight: '800' },
  description: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 12, marginBottom: 4 },
  linkRow: {
    marginTop: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 12,
    borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  link: { flexShrink: 1, color: colors.accent, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  email: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 3 },
  timeLabel: { marginTop: 14, marginBottom: 10, fontSize: 13 },
}));
