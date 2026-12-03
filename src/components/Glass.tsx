import { Ionicons } from '@expo/vector-icons';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import type React from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/theme';

/**
 * Floating chrome (top bar pills, tab bar, message field, round buttons) in Apple's Liquid Glass
 * on iOS 26+, via the system UIGlassEffect. Everywhere else it falls back to the app's original
 * look — a white surface with a light outline — so the design stays the same on older devices.
 */

export const LIQUID_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();

export function Glass({
  children,
  style,
  interactive = false,
  fallbackStyle,
}: {
  children?: ReactNode;
  /** Shape and layout (size, radius, padding, flex…). */
  style?: StyleProp<ViewStyle>;
  /** Buttons: the glass reacts to touches (iOS 26 shimmer / press). */
  interactive?: boolean;
  /** Extra styling only for the non-glass fallback (e.g. the chunky bottom outline). */
  fallbackStyle?: StyleProp<ViewStyle>;
}) {
  if (LIQUID_GLASS) {
    return (
      <GlassView glassEffectStyle="regular" isInteractive={interactive} colorScheme="light" style={[styles.glass, style]}>
        {children}
      </GlassView>
    );
  }
  return <View style={[styles.fallback, style, fallbackStyle]}>{children}</View>;
}

const styles = StyleSheet.create({
  glass: { overflow: 'hidden' },
  fallback: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
  },
});

/** Round glass button with an icon — the ✕ in the chat, profile, search and paywall. */
export function GlassIconButton({
  icon,
  onPress,
  label,
  size = 36,
  style,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  label: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={style} accessibilityRole="button" accessibilityLabel={label}>
      <Glass interactive style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={Math.round(size * 0.56)} color={colors.text} />
      </Glass>
    </Pressable>
  );
}
