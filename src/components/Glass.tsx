import { Ionicons } from '@expo/vector-icons';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { memo, type ComponentProps } from 'react';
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
import { useColors, type Palette } from '@/theme';

export const LIQUID_GLASS = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
type Tone = keyof Palette['lens'];

type GlassProps = ViewProps & { tone?: Tone; interactive?: boolean };

/** The native lens, tint and edge share one shape. The label and hit area never get blurred. */
const Pane = memo(function Pane({
  radius = 18,
  tone = 'plain',
  interactive = false,
}: {
  radius: ViewStyle['borderRadius'];
  tone?: Tone;
  interactive?: boolean;
}) {
  const c = useColors();
  const shape = { borderRadius: radius };
  const tinted = tone === 'primary';
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, shape]}>
      {LIQUID_GLASS && (
        <GlassView
          glassEffectStyle="clear"
          colorScheme={c.dark ? 'dark' : 'light'}
          isInteractive={interactive}
          style={[StyleSheet.absoluteFill, shape]}
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          shape,
          {
            backgroundColor: !LIQUID_GLASS && (tone === 'plain' || tone === 'floating') ? c.glass : c.lens[tone],
            backgroundImage: tinted ? 'linear-gradient(150deg, #FFFFFF21, #FFFFFF00 56%)' : c.lensSheen,
            borderWidth: 0.8,
            borderColor: c.lensEdge,
            borderTopColor: c.lensGlint,
            borderBottomColor: c.lensReflection,
          },
        ]}
      />
    </View>
  );
});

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
