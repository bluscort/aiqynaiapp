import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { themed, useColors } from '@/theme';
import { Control } from '@/components/Control';

/** A presented sheet can start below the status bar. Measure its own safe area. */
export function Sheet({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={{ top: 'maximum' }} style={styles.sheet}>
        {children}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export function PrimaryButton({ label, onPress, disabled, tone = 'lime', style }: {
  label: string; onPress: () => void; disabled?: boolean;
  tone?: 'lime' | 'dark' | 'ghost' | 'danger'; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const styles = useStyles();
  return (
    <Control
      disabled={disabled}
      tone={tone === 'ghost' ? 'plain' : tone === 'danger' ? 'danger' : 'primary'}
      onPress={() => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); onPress(); }}
      style={[styles.button, disabled && { opacity: 0.46 }, style]}
    >
      <Text style={[styles.buttonText, { color: tone === 'ghost' ? c.text : tone === 'danger' ? '#FFFFFF' : c.primaryText }]}>{label}</Text>
    </Control>
  );
}

export function Chip({ label, active, onPress, paired }: { label: string; active: boolean; onPress: () => void; paired?: boolean }) {
  const styles = useStyles();
  return (
    <Control onPress={() => {void Haptics.selectionAsync(); onPress();}} style={[styles.chip, paired && styles.pairedChip]}
      tone={active ? 'primary' : 'plain'} accessibilityState={{ selected: active }}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Control>
  );
}

export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  const styles = useStyles();
  const { width, fontScale } = useWindowDimensions();
  const wrap = width / fontScale < 310;
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => {void Haptics.selectionAsync(); onChange(o.value);}}
            style={({ pressed }) => [styles.segmentItem, wrap && (options.length === 4 ? styles.half : styles.full), active && styles.selection, pressed && styles.pressed]}
            accessibilityRole="tab" accessibilityState={{ selected: active }}>
            <Text style={[styles.segmentText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return <Text style={styles.label}>{children}</Text>;
}

const useStyles = themed(c => StyleSheet.create({
  sheet: { flex: 1, backgroundColor: c.bg, paddingTop: 16 },
  button: { minHeight: 52, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 10 },
  buttonText: { fontSize: 16, fontWeight: '700', textAlign:'center' },
  chip: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22 },
  pairedChip: { flexBasis: '45%', flexGrow: 1, minHeight: 44, justifyContent: 'center' },
  chipText: { color: c.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  chipTextActive: { color: c.primaryText, fontWeight: '700' },
  selection: { backgroundColor: c.primary },
  pressed: { opacity: 0.65 },
  segment: { backgroundColor: c.surface, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 24, padding: 4, gap: 5 },
  segmentItem: { flexGrow: 1, flexBasis: 0, paddingVertical: 10, borderRadius: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  half: { flexBasis: '45%' },
  full: { flexBasis: '100%' },
  segmentText: { color: c.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  card: { backgroundColor: c.surface, borderRadius: 24, padding: 16 },
  label: { color: c.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.7, textTransform: 'uppercase', marginBottom: 10 },
}));
