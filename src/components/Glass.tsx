import { Ionicons } from '@expo/vector-icons';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { ComponentProps } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useColors } from '@/theme';

export const LIQUID_GLASS = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
type Tone = 'plain' | 'primary' | 'selected' | 'danger';

type GlassProps = ViewProps & { tone?: Tone; interactive?: boolean };

/** Glass is a separate layer so labels, hit targets and spring animations keep the same layout on every platform. */
function Pane({
  radius,
  tone = 'plain',
  interactive = false,
}: {
  radius: ViewStyle['borderRadius'];
  tone?: Tone;
  interactive?: boolean;
}) {
  const c = useColors();
  const tint = tone === 'primary' ? c.primary : tone === 'danger' ? '#AA4556' : tone === 'selected' ? c.tint : undefined;
  const shape = { borderRadius: radius ?? 18 };
  if (LIQUID_GLASS) {
    return (
      <GlassView
        pointerEvents="none"
        glassEffectStyle="regular"
        isInteractive={interactive}
        colorScheme={c.dark ? 'dark' : 'light'}
        tintColor={tint}
        style={[StyleSheet.absoluteFill, shape]}
      />
    );
  }
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        shape,
        {
          backgroundColor: tone === 'selected' ? c.surface2 : (tint ?? c.glass),
          borderColor: c.borderStrong,
          borderWidth: 1,
          borderTopColor: c.glint,
          boxShadow: [
            { offsetX: 0, offsetY: 4, blurRadius: 14, color: '#15130F12' },
            { inset: true, offsetX: 0, offsetY: 1, blurRadius: 3, color: c.glint },
          ],
        },
      ]}
    />
  );
}

export function Glass({ children, style, interactive, tone, ...rest }: GlassProps) {
  return (
    <View {...rest} style={style}>
      <Pane radius={StyleSheet.flatten(style)?.borderRadius} interactive={interactive} tone={tone} />
      {children}
    </View>
  );
}

export function GlassPressable({ children, style, tone, ...props }: PressableProps & { tone?: Tone }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={(state) => [typeof style === 'function' ? style(state) : style, state.pressed && styles.pressed]}
    >
      {(state) => (
        <>
          <Pane
            radius={StyleSheet.flatten(typeof style === 'function' ? style(state) : style)?.borderRadius}
            interactive
            tone={tone}
          />
          {typeof children === 'function' ? children(state) : children}
        </>
      )}
    </Pressable>
  );
}

export function GlassIconButton({
  icon,
  onPress,
  label,
  size = 36,
  style,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  label: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <GlassPressable
      onPress={onPress}
      hitSlop={8}
      style={[styles.icon, { width: size, height: size, borderRadius: size / 2 }, style]}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={Math.round(size * 0.56)} color={c.text} />
    </GlassPressable>
  );
}

const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.974 }], opacity: 0.84 },
});
