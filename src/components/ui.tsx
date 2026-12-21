import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { radius, themed, useColors } from '@/theme';
import { Glass, GlassPressable } from './Glass';

export function PrimaryButton({ label, onPress, disabled, tone = 'lime', style }: {
  label: string; onPress: () => void; disabled?: boolean;
  tone?: 'lime' | 'dark' | 'ghost' | 'danger'; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const styles = useStyles();
  return (
    <GlassPressable
      disabled={disabled}
      tone={tone === 'ghost' ? 'plain' : tone === 'danger' ? 'danger' : 'primary'}
      onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onPress(); }}
      style={[styles.button, disabled && { opacity: 0.46 }, style]}
    >
      <Text style={[styles.buttonText, { color: tone === 'ghost' ? c.text : tone === 'danger' ? '#fff' : c.primaryText }]}>{label}</Text>
    </GlassPressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <GlassPressable onPress={() => {void Haptics.selectionAsync(); onPress();}} style={styles.chip}
      tone={active ? 'primary' : 'plain'} accessibilityState={{ selected: active }}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </GlassPressable>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const styles = useStyles();
  return (
    <Glass style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <GlassPressable key={String(o.value)} onPress={() => {void Haptics.selectionAsync(); onChange(o.value);}}
            style={styles.segmentItem} tone={active ? 'primary' : 'plain'} accessibilityRole="tab" accessibilityState={{ selected: active }}>
            <Text numberOfLines={1} style={[styles.segmentText, active && styles.chipTextActive]}>{o.label}</Text>
          </GlassPressable>
        );
      })}
    </Glass>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <Glass style={[styles.card, style]}>{children}</Glass>;
}

export function Label({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.label}>{children}</Text>;
}

const useStyles = themed(c => StyleSheet.create({
  button: { minHeight: 52, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 10 },
  buttonText: { fontSize: 16, fontWeight: '700', textAlign:'center' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill },
  chipText: { color: c.text, fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: c.primaryText },
  segment: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 3 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: radius.pill, alignItems: 'center', paddingHorizontal: 6 },
  segmentText: { color: c.text, fontSize: 13, fontWeight: '700' },
  card: { borderRadius: 24, padding: 16 },
  label: { color: c.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 10 },
}));
