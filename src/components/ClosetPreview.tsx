import { router } from 'expo-router';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useT } from '@/i18n';
import type { Outfit } from '@/lib/wardrobe';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';
import { Izyumchik } from './izyumchik';
import { Control } from './Control';
import { RewardCount } from './RewardCount';

export function FittingRoom({ outfit, size, armed }: { outfit?: Outfit; size: number; armed?: boolean }) {
  const c = useColors();
  return (
    <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg style={StyleSheet.absoluteFill} width={size} height={size} viewBox="0 0 200 200">
        <Path d="M36 99 Q36 112 27 113 Q36 114 36 125 Q38 114 45 113 Q38 112 36 99Z M155 39 Q156 49 164 50 Q155 51 155 61 Q154 51 146 50 Q155 49 155 39Z"
          fill="#F4BF54" stroke={c.dark ? '#FFDB8A' : '#9B672B'} strokeWidth={1.2} />
        <Path d="M48 42L41 35 M54 37L50 28 M40 49L33 46 M156 146L162 140 M161 151L168 149 M170 69V78 M166 73L174 73 M43 155L49 162 M42 162L49 155"
          stroke={c.muted} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      </Svg>
      <Izyumchik size={size} mood="happy" outfit={outfit} fighter={armed ? 'user' : undefined} />
    </View>
  );
}

export function ClosetPreview() {
  const styles = useStyles();
  const c = useColors();
  const t = useT();
  const { width } = useWindowDimensions();
  const balance = useUserStore(s => s.coins);
  const open = (tab: 'shop' | 'closet' | 'stars') => router.push({ pathname: '/shop', params: { tab } });
  return (
    <View style={styles.row}>
      <View style={styles.toy}>
        <FittingRoom size={Math.min(172, Math.round((width - 70) * 0.47))} />
      </View>
      <View style={styles.actions}>
        <Control accessibilityLabel={t('shopPacks')} onPress={() => open('stars')} style={styles.balance}>
          <RewardCount kind="stars" value={balance} size={16} />
          <Ionicons name="add-circle" size={19} color={c.muted} />
        </Control>
        <Control tone="primary" onPress={() => open('closet')} style={styles.button}>
          <Ionicons name="shirt-outline" size={18} color={c.primaryText} />
          <Text style={[styles.text, { color: c.primaryText }]}>{t('dressUp')}</Text>
        </Control>
        <Control onPress={() => open('shop')} style={styles.button}>
          <Ionicons name="bag-handle-outline" size={18} color={c.text} />
          <Text style={styles.text}>{t('shop')}</Text>
        </Control>
      </View>
    </View>
  );
}

const useStyles = themed(c => StyleSheet.create({
  row: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 24, backgroundColor: c.surface, padding: 12 },
  toy: { flex: 1, alignItems: 'center' },
  actions: { flex: 1.1, gap: 8 },
  balance: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, borderWidth: 0, minHeight: 38, paddingHorizontal: 5 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 24, minHeight: 44, paddingHorizontal: 8, paddingVertical: 9 },
  text: { color: c.text, fontWeight: '700', fontSize: 15, textAlign: 'center', flexShrink: 1 },
}));
