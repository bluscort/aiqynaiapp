import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useT } from '@/i18n';
import { pct, type Tier } from '@/lib/matcher';
import { themed } from '@/theme';
import { Card, Label, PrimaryButton } from './ui';

type Choice = { id: string | number; name: string; tier: Tier; probability: number };

export function ChoicePlan({ choices, hasSafety, message }: {
  choices: Choice[];
  hasSafety: boolean;
  message: string;
}) {
  const t = useT();
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    await Clipboard.setStringAsync(message);
    setCopied(true);
  };

  // Allow the longer confirmation label to fit before switching to two columns.
  const action = [styles.action, { flexBasis: 148 * Math.max(1, fontScale) }];
  return (
    <Card>
      <Label>{t('finalPlan')}</Label>
      {choices.map((choice, index) => (
        <View key={choice.id} style={[styles.row, index > 0 && styles.separator]}>
          <Text style={styles.index}>{index + 1}</Text>
          <View style={styles.details}>
            <Text style={styles.name}>{choice.name}</Text>
            <Text style={styles.tier}>{choice.tier.toUpperCase()}</Text>
          </View>
          <Text style={styles.chance}>{pct(choice.probability)}</Text>
        </View>
      ))}
      {!hasSafety && <Text style={styles.warning}>{t('noSafety')}</Text>}
      <View style={styles.actions}>
        <PrimaryButton label={copied ? t('copied') : t('copy')} onPress={() => void copy()} tone="ghost" style={action} />
        <PrimaryButton label={t('share')} onPress={() => void Share.share({ message })} tone="ghost" style={action} />
      </View>
    </Card>
  );
}

const useStyles = themed((c) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 11 },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  index: { color: c.faint, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  details: { flex: 1, gap: 5 },
  name: { color: c.text, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  tier: { color: c.muted, fontSize: 10, lineHeight: 14, fontWeight: '700', letterSpacing: 0.6 },
  chance: { color: c.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  warning: { color: c.accent, fontSize: 12, lineHeight: 17, marginVertical: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  action: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 10 },
}));
