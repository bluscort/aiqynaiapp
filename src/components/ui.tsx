import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius } from '@/theme';

const LIP = 4;

/** Tactile "bottom-lip" button: a darker 4px lower edge that collapses by 2px when pressed, like a mechanical key. */
export function PrimaryButton({
  label,
  onPress,
  disabled,
  tone = 'lime',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'lime' | 'dark' | 'ghost' | 'danger';
  style?: StyleProp<ViewStyle>;
}) {
  const look = TONES[tone];
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: look.bg,
          borderColor: look.edge,
          borderBottomColor: look.lip,
          opacity: disabled ? 0.4 : 1,
        },
        pressed && styles.buttonPressed,
        style,
      ]}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonText, { color: look.fg }]}>{label}</Text>
    </Pressable>
  );
}

const TONES: Record<'lime' | 'dark' | 'ghost' | 'danger', { bg: string; fg: string; edge: string; lip: string }> = {
  lime: { bg: colors.lime, fg: colors.limeInk, edge: colors.lime, lip: '#14532D' },
  dark: { bg: colors.text, fg: '#FFFFFF', edge: colors.text, lip: '#000000' },
  ghost: { bg: colors.surface, fg: colors.text, edge: colors.border, lip: colors.borderStrong },
  danger: { bg: colors.red, fg: '#FFFFFF', edge: colors.red, lip: '#991B1B' },
};

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(o.value);
            }}
            style={[styles.segmentItem, active && styles.segmentItemActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
          >
            <Text numberOfLines={1} style={[styles.segmentText, active && styles.segmentTextActive]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** White card with a crisp 2px outline and a slightly heavier bottom edge for a tactile, printed feel. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = StyleSheet.create({
  button: {
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderWidth: 2,
    borderBottomWidth: LIP,
  },
  // Sink by 2px and shorten the lip by the same amount so the top face moves while the footprint stays put.
  buttonPressed: { transform: [{ translateY: 2 }], borderBottomWidth: LIP - 2, marginBottom: 2 },
  buttonText: { fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.text, borderColor: colors.text },
  chipText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  chipTextActive: { color: '#FFFFFF' },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface2,
    borderRadius: radius.pill,
    padding: 4,
    borderWidth: 2,
    borderColor: colors.border,
  },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center', paddingHorizontal: 6 },
  segmentItemActive: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.borderStrong, paddingVertical: 6 },
  segmentText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  segmentTextActive: { color: colors.text },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#E5E4DF',
    borderBottomWidth: 4,
    borderBottomColor: '#DCD9D0',
    padding: 16,
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
});
