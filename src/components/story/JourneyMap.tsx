import { Glass, GlassPressable } from '../Glass';
import { Ionicons } from '@expo/vector-icons';
import { Fragment, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { locations, STAGE_COUNT, type Journey } from '@/lib/progression';
import { themed, useColors } from '@/theme';
import { Landscape } from './Landscape';

function Trail({ journey }: { journey: Journey }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {locations.map(({ level }, i) => {
        const fill = i <= journey.index ? 1 : i === journey.index + 1 ? journey.progress : 0;
        return (
          <Fragment key={level}>
            {i > 0 && (
              <View style={styles.link}>
                <View style={[styles.fill, { width: `${fill * 100}%` }]} />
              </View>
            )}
            <View style={[styles.stop, i < journey.index && styles.visited, i === journey.index && styles.here]}>
              <Text maxFontSizeMultiplier={1.12} style={styles.number}>
                {level}
              </Text>
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

export function JourneyMap({ journey }: { journey: Journey }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const close = () => setOpen(false);
  const title = t(journey.current.id);
  const remaining =
    journey.stage < STAGE_COUNT
      ? t('nextDetail', { xp: journey.stageRemaining })
      : journey.next
        ? t('journeyNext', { level: journey.next.level, xp: journey.remaining.toLocaleString('en-US').replace(/,/g, ' ') })
        : t('journeyComplete');
  return (
    <>
      <GlassPressable
        accessibilityRole="button"
        accessibilityLabel={`${t('journeyTitle')}. ${title}. ${journey.index + 1} / ${locations.length}. ${remaining}`}
        hitSlop={5}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.route, pressed && { opacity: 0.8 }]}
      >
        <Ionicons name="map-outline" color={c.text} size={16} />
        <Text style={styles.name} numberOfLines={1}>
          {title}
        </Text>
        <Trail journey={journey} />
        <Ionicons name="chevron-forward" color={c.muted} size={14} />
      </GlassPressable>

      {open && (
        <Modal transparent onRequestClose={close} animationType={reduceMotion ? 'none' : 'fade'}>
          <View style={styles.shade} accessibilityViewIsModal onAccessibilityEscape={close}>
            <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
            <Glass style={styles.map}>
              <View style={styles.header}>
                <Text style={styles.title} accessibilityRole="header">
                  {t('journeyTitle')}
                </Text>
                <View style={styles.counter}>
                  <Text style={styles.count}>
                    {journey.index + 1} / {locations.length}
                  </Text>
                </View>
                <GlassPressable
                  accessibilityLabel={t('close')}
                  accessibilityRole="button"
                  onPress={close}
                  hitSlop={8}
                  style={styles.close}
                >
                  <Ionicons name="close" size={21} color={c.text} />
                </GlassPressable>
              </View>
              <ScrollView contentContainerStyle={styles.entries}>
                {locations.map(({ id, level }, i) => {
                  const current = journey.index === i;
                  const locked = i > journey.index;
                  return (
                    <View key={id} style={[styles.entry, current && styles.selected]} accessible>
                      <View style={styles.image}>
                        {locked || (current && journey.stage === 0) ? (
                          <Ionicons name={locked ? 'lock-closed-outline' : 'sparkles-outline'} size={25} color={c.faint} />
                        ) : (
                          <Landscape id={id} stage={current ? journey.stage : STAGE_COUNT} preview />
                        )}
                      </View>
                      <View style={styles.description}>
                        <Text style={styles.place}>{t(id)}</Text>
                        <Text style={styles.caption}>
                          {t('levelLabel')} {level}
                        </Text>
                        {current && (
                          <Text style={styles.activeText}>
                            {t('journeyHere')} · {journey.stage}/{STAGE_COUNT}
                          </Text>
                        )}
                      </View>
                      <Ionicons
                        name={current ? 'location' : locked ? 'lock-closed' : 'checkmark-circle'}
                        size={22}
                        color={current ? c.accent : locked ? c.faint : c.accent}
                      />
                    </View>
                  );
                })}
              </ScrollView>
              <View style={styles.footer}>
                <Text style={styles.summary}>
                  {journey.stage < STAGE_COUNT ? t('details') + '  ' + journey.stage + ' / ' + STAGE_COUNT : t('sceneDone')}
                </Text>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(journey.stage < STAGE_COUNT ? journey.stageProgress : 1) * 100}%` }]} />
                </View>
                <Text style={styles.summary}>{remaining}</Text>
              </View>
            </Glass>
          </View>
        </Modal>
      )}
    </>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    route: {
      alignSelf: 'flex-end',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      maxWidth: '100%',
      paddingLeft: 10,
      paddingRight: 6,
      paddingVertical: 6,
      borderRadius: 24,
    },
    name: { fontSize: 12, fontWeight: '600', color: c.text, flexShrink: 1 },
    link: { width: 20, height: 3, overflow: 'hidden', backgroundColor: c.surface2 },
    fill: { height: '100%', backgroundColor: c.accent },
    stop: {
      minWidth: 23,
      height: 23,
      paddingHorizontal: 3,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surface2,
      borderColor: c.border,
      borderWidth: 1.3,
      borderRadius: 16,
    },
    here: { borderColor: c.accent, backgroundColor: c.tint },
    visited: { borderColor: c.accent, backgroundColor: c.tint },
    number: { fontSize: 10.5, fontWeight: '600', color: c.text, fontVariant: ['tabular-nums'] },
    shade: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.overlay, padding: 16 },
    map: {
      width: '100%',
      maxWidth: 406,
      maxHeight: '86%',
      borderRadius: 30,
      backgroundColor: c.glass,
    },
    header: { flexDirection: 'row', padding: 14, alignItems: 'center', gap: 9 },
    title: { fontSize: 19, fontWeight: '700', color: c.text, flexShrink: 1 },
    counter: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, backgroundColor: c.tint },
    count: { color: c.text, fontSize: 13, fontWeight: '600' },
    close: { marginLeft: 'auto', padding: 5, backgroundColor: c.surface2, borderRadius: 20 },
    entries: { gap: 9, paddingHorizontal: 13 },
    entry: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface2,
      borderWidth: 1.8,
      borderColor: c.border,
      padding: 7,
      paddingRight: 12,
      gap: 11,
      borderRadius: 17,
    },
    selected: { backgroundColor: c.tint, borderColor: c.accent },
    image: {
      alignItems: 'center',
      justifyContent: 'center',
      width: '31%',
      aspectRatio: 1.43,
      overflow: 'hidden',
      borderRadius: 10,
      borderWidth: 1.4,
      borderColor: c.borderStrong,
    },
    description: { flex: 1, gap: 2 },
    place: { fontSize: 15, fontWeight: '600', color: c.text },
    caption: { fontSize: 13, fontWeight: '600', color: c.muted },
    activeText: { fontSize: 12, fontWeight: '600', color: c.accent },
    footer: { margin: 17, gap: 8 },
    track: { height: 6, backgroundColor: c.surface2, borderRadius: 5, overflow: 'hidden' },
    summary: { fontSize: 14, fontWeight: '700', color: c.text, textAlign: 'center' },
  }),
);
