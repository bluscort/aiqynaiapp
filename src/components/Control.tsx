import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { themed, useColors } from '@/theme';

type Tone = 'plain' | 'primary' | 'highlight' | 'danger' | 'correct' | 'wrong';

/** Solid controls for screen content. Keep the same outline width when an answer is revealed. */
export function Control({ style, tone = 'plain', ...props }: PressableProps & { tone?: Tone }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={(state) => [
        styles.base,
        styles[tone],
        typeof style === 'function' ? style(state) : style,
        state.pressed && styles.pressed,
      ]}
    />
  );
}

export function IconButton({ icon, onPress, label, size = 36, style }: {
  icon: ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  label: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const styles = useStyles();
  return (
    <Control
      onPress={onPress}
      hitSlop={8}
      style={[styles.icon, { width: size, height: size, borderRadius: size / 2 }, style]}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={Math.round(size * 0.56)} color={c.text} />
    </Control>
  );
}

const useStyles = themed(c => StyleSheet.create({
  base: { borderWidth: 1, borderColor: 'transparent', borderRadius: 18 },
  plain: { backgroundColor: c.surface, borderColor: c.border },
  primary: { backgroundColor: c.primary },
  highlight: { backgroundColor: c.surface2, borderColor: c.accent },
  danger: { backgroundColor: '#A12E42' },
  correct: { backgroundColor: c.correct.bg, borderColor: c.correct.border },
  wrong: { backgroundColor: c.wrong.bg, borderColor: c.wrong.border },
  pressed: { opacity: 0.76 },
  icon: { alignItems: 'center', justifyContent: 'center' },
}));
