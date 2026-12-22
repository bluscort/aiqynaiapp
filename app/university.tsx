import { Control, IconButton } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { featuredTargets, worldTargetId } from '@/data/target';
import { UNIVERSITIES, getUniversity } from '@/data/universities';
import {
  WORLD_UNIVERSITY_COUNT,
  formatRanks,
  getWorldUniversity,
  locationLabel,
  normalize,
  searchWorldUniversities,
  topWorldUniversities,
} from '@/data/worldUniversities';
import { useLang, useT } from '@/i18n';
import { LANGS } from '@/i18n/types';
import { SCREENSHOT_MODE } from '@/lib/screenshotMode';
import { useUserStore } from '@/store/userStore';
import { themed, useColors, radius } from '@/theme';
import { Sheet } from '@/components/ui';

type Item =
  | { kind: 'header'; key: string; title: string }
  | { kind: 'uni'; key: string; targetId: string; title: string; subtitle: string; meta: string; badge?: string };

const TOP_COUNT = 30;
const RESULT_LIMIT = 50;

export default function UniversityPicker() {
  const colors = useColors();
  const styles = useStyles();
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
      : [];

    const world = q ? searchWorldUniversities(deferred, RESULT_LIMIT) : topWorldUniversities(TOP_COUNT);
    const worldRow = (u: (typeof world)[number]): Item => ({
      kind: 'uni',
      key: `w-${u.id}`,
      targetId: worldTargetId(u),
      title: u.name,
      subtitle: locationLabel(u, lang),
      meta: [formatRanks(u, 'card'), fee(u.bachelor?.[0])].filter(Boolean).join('\n'),
    });

    const out: Item[] = [];
    if (!q) {
      for (const { id } of featuredTargets) {
        if (!id.startsWith('w:')) out.push(localRow(id));
        else {
          const uni = getWorldUniversity(id.slice(2));
          if (uni) out.push(worldRow(uni));
        }
      }
    }
    const worldRows = world.filter(u => q || !featuredTargets.some(t => t.id === worldTargetId(u))).map(worldRow);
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
    <Sheet>
      <View style={styles.header}>
        <Text style={styles.title}>{t('uniSearchTitle')}</Text>
        <IconButton icon="close" onPress={() => router.back()} label={t('close')} />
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
          selectionColor={colors.accent}
          returnKeyType="search"
          style={styles.searchInput}
          accessibilityLabel={t('uniSearchPlaceholder')}
        />
        {query.length > 0 && (
          <Control onPress={() => setQuery('')} style={styles.clear} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('clearSearch')}>
            <Ionicons name="close-circle" size={18} color={colors.faint} />
          </Control>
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
            <Control
              onPress={() => pick(item.targetId)}
              style={styles.row}
              tone={item.targetId === targetUniId ? 'highlight' : 'plain'}
              accessibilityRole="button"
              accessibilityState={{ selected: item.targetId === targetUniId }}
            >
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>
                  {item.title}
                </Text>
                {!!item.subtitle && <Text style={styles.rowSub}>{item.subtitle}</Text>}
                {!!item.meta && <Text style={styles.rowMeta}>{item.meta}</Text>}
                {!!item.badge && <Text style={styles.badge}>{item.badge}</Text>}
              </View>
              {item.targetId === targetUniId && <Ionicons name="checkmark-circle" size={22} color={colors.accent} />}
            </Control>
          )
        }
      />
    </Sheet>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12 },
  title: { flex: 1, marginRight: 12, color: colors.text, fontSize: 24, fontWeight: '800' },
  clear: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  searchBox: {
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    borderRadius: radius.md,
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
  },
  rowTitle: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  rowSub: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  rowMeta: { color: colors.faint, fontSize: 12, lineHeight: 17, marginTop: 4 },
  badge: { color: colors.accent, fontSize: 12, fontWeight: '700', marginTop: 4 },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 32, paddingHorizontal: 16 },
}));
