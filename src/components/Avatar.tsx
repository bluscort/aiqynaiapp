import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { avatarUri } from '@/lib/avatar';
import { initials } from '@/lib/format';
import { useUserStore } from '@/store/userStore';
import { themed } from '@/theme';

/** The student's profile photo, or their initials on a dark circle when there is none. */
export function Avatar({ size }: { size: number }) {
  const styles = useStyles();
  const name = useUserStore((s) => s.name);
  const file = useUserStore((s) => s.avatarFile);
  const [broken, setBroken] = useState<string | null>(null);
  const uri = file && broken !== file ? avatarUri(file) : null;
  const round = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return <Image source={{ uri }} style={[styles.photo, round]} onError={() => setBroken(file)} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[styles.initials, round]}>
      <Text style={[styles.text, { fontSize: Math.round(size * 0.38) }]}>{initials(name)}</Text>
    </View>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  photo: { backgroundColor: colors.surface2 },
  initials: { backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.primaryText, fontWeight: '800' },
}));
