import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { worldTargetId } from '@/data/target';
import { TARGET_UNIVERSITY_IDS, UNIVERSITIES, getUniversity } from '@/data/universities';
import {
  WORLD_UNIVERSITY_COUNT,
  formatRanks,
  locationLabel,
  normalize,
  searchWorldUniversities,
  topWorldUniversities,
} from '@/data/worldUniversities';
import { useLang, useT } from '@/i18n';
import { LANGS } from '@/i18n/types';
import { SCREENSHOT_MODE } from '@/lib/screenshotMode';
import { useUserStore } from '@/store/userStore';
import { colors, radius } from '@/theme';
import { GlassIconButton } from '@/components/Glass';

type Item =
  | { kind: 'header'; key: string; title: string }
  | { kind: 'uni'; key: string; targetId: string; title: string; subtitle: string; meta: string; badge?: string };

const TOP_COUNT = 30;
const RESULT_LIMIT = 50;

export default function UniversityPicker() {
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const targetUniId = useUserStore((s) => s.targetUniId);
  const updateProfile = useUserStore((s) => s.updateProfile);
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(SCREENSHOT_MODE && q ? q : '');
  const deferred = useDeferredValue(query);

  const items = useMemo<Item[]>(() => {
    const q = normalize(deferred);
    const fee = (from?: number) =>
      from === undefined ? '' : t('uniTuitionFrom', { v: from.toLocaleString('en-US') });

    const localRow = (id: string): Item => {
      const u = getUniversity(id);
      return { kind: 'uni', key: `kz-${id}`, targetId: id, title: u.name[lang], subtitle: u.city[lang], meta: '', badge: t('uniLocalGrants') };
    };

    const localIds = q
      ? UNIVERSITIES.filter((u) =>
          LANGS.some((l) => normalize(`${u.short[l]} ${u.name[l]} ${u.city[l]}`).includes(q)) || normalize(u.id).includes(q),
        ).map((u) => u.id)
      : TARGET_UNIVERSITY_IDS;

    const world = q ? searchWorldUniversities(deferred, RESULT_LIMIT) : topWorldUniversities(TOP_COUNT);
    const worldRows: Item[] = world.map((u) => ({
      kind: 'uni',
      key: `w-${u.id}`,
      targetId: worldTargetId(u),
      title: u.name,
      subtitle: locationLabel(u, lang),
      meta: [formatRanks(u), fee(u.bachelor?.[0])].filter(Boolean).join(' · '),
    }));

    const out: Item[] = [];
    if (localIds.length > 0) {
      out.push({ kind: 'header', key: 'h-kz', title: t('uniKzSection') });
      out.push(...localIds.map(localRow));
    }
    if (worldRows.length > 0) {
      out.push({ kind: 'header', key: 'h-world', title: q ? t('uniResults') : t('uniTopSection') });
      out.push(...worldRows);
    }
    return out;
  }, [deferred, lang, t]);

  const pick = (targetId: string) => {
    void Haptics.selectionAsync();
    updateProfile({ targetUniId: targetId });
    Keyboard.dismiss();
    router.back();
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('uniSearchTitle')}</Text>
        <GlassIconButton icon="close" onPress={() => router.back()} label={t('close')} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.faint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus={!SCREENSHOT_MODE}
          autoCorrect={false}
          autoCapitalize="none"
          placeholder={t('uniSearchPlaceholder')}
          placeholderTextColor={colors.faint}
          selectionColor={colors.lime}
          returnKeyType="search"
          style={styles.searchInput}
          accessibilityLabel={t('uniSearchPlaceholder')}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button">
            <Ionicons name="close-circle" size={18} color={colors.faint} />
          </Pressable>
        )}
      </View>
      <Text style={styles.hint}>
        {t('uniSearchField', { n: WORLD_UNIVERSITY_COUNT.toLocaleString(lang === 'en' ? 'en-US' : 'ru-RU') })} · {t('uniSearchHint')}
      </Text>

      <FlatList
        data={items}
        keyExtractor={(item) => item.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
        initialNumToRender={20}
        ListEmptyComponent={<Text style={styles.empty}>{t('uniNoResults')}</Text>}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <Text style={styles.section}>{item.title}</Text>
          ) : (
            <Pressable
              onPress={() => pick(item.targetId)}
              style={({ pressed }) => [styles.row, item.targetId === targetUniId && styles.rowActive, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityState={{ selected: item.targetId === targetUniId }}
            >
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {!!item.subtitle && <Text style={styles.rowSub}>{item.subtitle}</Text>}
                {!!item.meta && <Text style={styles.rowMeta}>{item.meta}</Text>}
                {!!item.badge && <Text style={styles.badge}>{item.badge}</Text>}
              </View>
              {item.targetId === targetUniId && <Ionicons name="checkmark-circle" size={22} color={colors.lime} />}
            </Pressable>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderBottomWidth: 4,
    borderBottomColor: colors.borderStrong,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  hint: { color: colors.faint, fontSize: 12, marginHorizontal: 18, marginTop: 8, marginBottom: 4 },
  section: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: 16,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    marginBottom: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
  rowActive: { borderColor: colors.lime },
  rowPressed: { opacity: 0.7 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  rowSub: { color: colors.muted, fontSize: 13, marginTop: 2 },
  rowMeta: { color: colors.faint, fontSize: 12, marginTop: 4 },
  badge: { color: colors.lime, fontSize: 12, fontWeight: '700', marginTop: 4 },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 32, paddingHorizontal: 16 },
});
