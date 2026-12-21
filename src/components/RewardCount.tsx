import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useT } from '@/i18n';
import { starColor, streakColor } from '@/lib/rewardColors';
import { useColors } from '@/theme';

type Props = { kind: 'streak' | 'stars'; value: number; size?: number; earned?: boolean };

export function RewardCount({ kind, value, size = 14, earned = false }: Props) {
  const { dark } = useColors();
  const t = useT();
  const star = kind === 'stars';
  const color = star ? starColor : streakColor(value);
  const number = earned ? `+${value}` : String(value);
  const label = star ? t('starsLabel') : t('streakLabel');
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label} ${number}`}>
      <Svg width={size + 6} height={size + 6} viewBox="0 0 24 24" accessible={false}>
        <Defs>
          <LinearGradient id="shine" x1="0%" y1="0%" x2="25%" y2="100%">
            <Stop offset="0%" stopColor={color.top} />
            <Stop offset="100%" stopColor={color.base} />
          </LinearGradient>
        </Defs>
        {star ? (
          <>
            <Path
              d="M10.7 2.6Q12 .1 13.3 2.6L16 8l5.6.8q2.8.4.7 2.5l-4 3.9 1 5.6q.4 2.4-1.9 1.2L12 19.3 6.6 22q-2.3 1.2-1.9-1.2l1-5.6-4-3.9Q-.4 9.2 2.4 8.8L8 8Z"
              fill="url(#shine)" stroke={dark ? '#FFE690' : '#CC7D00'} strokeWidth={0.9}
            />
            <Path d="M12 4.6V12l-8-1.5 5.3-.9Z" fill="#FFF9BF" opacity={0.8} />
          </>
        ) : (
          <>
            <Path
              d="M10 1C11 7 4 8.4 4 15a8 8 0 0 0 16 0c0-3.6-1.6-6.3-3.5-8 .2 2-.4 3.2-1.4 4C15.8 6.6 13.6 2.6 10 1Z"
              fill="url(#shine)" stroke={color.base} strokeWidth={0.9} strokeLinejoin="round"
            />
            <Path d="M12.1 12.3c.3 2.1-3.5 3.9-3.5 6a3.4 3.4 0 0 0 6.8 0c0-2-1.4-4.5-3.3-6Z" fill="#FFF8E9" opacity={0.92} />
          </>
        )}
      </Svg>
      <Text style={[styles.number, { fontSize: size, color: dark ? color.dark : color.light }]}>{number}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  number: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
