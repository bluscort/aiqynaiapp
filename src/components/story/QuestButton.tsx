import { useColors } from '@/theme';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { StyleSheet, Text } from 'react-native';
import { GlassPressable } from '../Glass';

export function QuestButton({ label, onPress, fight = false }: { label: string; onPress: () => void; fight?: boolean }) {
  const c = useColors();
  return (
    <GlassPressable
      tone="primary"
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={styles.button}
    >
      <Ionicons name={fight ? 'flash' : 'book-outline'} size={19} color={c.primaryText} />
      <Text style={[styles.label, { color: c.primaryText }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={17} color={c.primaryText} />
    </GlassPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 20,
    minWidth: 218,
    maxWidth: '100%',
    minHeight: 52,
    paddingVertical: 9,
    borderRadius: 28,
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 17, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
});
