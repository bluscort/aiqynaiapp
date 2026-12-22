import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { useT } from '@/i18n';
import { buyStars, loadStarPrices } from '@/lib/subscription';
import { starPacks } from '@/lib/wardrobe';
import { COINS_PER_CORRECT, DUEL_REWARDS, STARTING_STARS } from '@/store/userStore';
import { themed, useColors } from '@/theme';
import { Control } from './Control';
import { RewardCount } from './RewardCount';
import { Card, Label, PrimaryButton } from './ui';

function Bundle({ tier }: { tier: number }) {
  const stars = [
    [14,22,0.61,-19], [38,22,0.61,19], [26,10,0.57,8],
    [9,12,0.39,15], [43,11,0.39,-16], [26,23,1,0],
  ];
  return (
    <Svg width={50} height={40} viewBox="0 0 52 40">
      {stars.map(([x,y,size,angle],i) => (i < tier || i === 5) && (
        <G key={i} transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
          <Path fill="#F4AB31" stroke="#AC6823" strokeWidth={1.4} strokeLinejoin="round"
            d="M0 -15 Q2 -15 5 -6 L14 -4 Q16 -3 9 5 L10 14 Q9 15 0 10 Q-12 17 -10 12 L-9 5 L-15 -3 Q-16 -5 -5 -6Z" />
          <Path fill="#FFDE66" d="M0 -13 L4 -5 L13 -3 L7 2 L0 0 L-9 11 L-7 4 L-13 -3 L-4 -4Z" />
          <Path fill="#FFF4B2" d="M0 -11V0L-11 -3 L-3 -4Z" />
        </G>
      ))}
    </Svg>
  );
}

export function StarShop() {
  const styles = useStyles();
  const t = useT();
  const c = useColors();
  const [prices, setPrices] = useState<Record<string,string> | null>(null);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const load = useCallback(async () => {
    setPrices(null);
    setPrices(await loadStarPrices());
  }, []);
  useEffect(() => { void load(); }, [load]);
  const buy = async (pack: typeof starPacks[number]) => {
    if (busy || !prices?.[pack.id]) return;
    setFeedback('');
    setBusy(pack.id);
    try {
      const outcome = await buyStars(pack.id);
      if (outcome === 'purchased') setFeedback(t('shopSuccess', { n: pack.amount }));
      else if (outcome !== 'cancelled') setFeedback(t(outcome === 'pending' ? 'shopPending' : 'shopError'));
    } catch {
      setFeedback(t('shopError'));
    } finally {
      setBusy('');
    }
  };
  return (
    <View style={styles.container}>
      <Card style={styles.rules}>
        <Text style={styles.heading}>{t('shopHow')}</Text>
        {([
          ['shopStart', STARTING_STARS], ['shopDaily', COINS_PER_CORRECT], ['shopWin', DUEL_REWARDS.win.coins],
        ] as const).map(([key, value]) => (
          <View style={styles.rule} key={key}>
            <Text style={styles.ruleText}>{t(key)}</Text>
            <RewardCount kind="stars" value={value} earned />
          </View>
        ))}
      </Card>
      <Label>{t('shopPacks')}</Label>
      {!!feedback && <Text accessibilityLiveRegion="polite" style={styles.message}>{feedback}</Text>}
      <View style={styles.grid}>
        {starPacks.map((pack, i) => {
          const price = prices?.[pack.id];
          return (
            <Control key={pack.id} disabled={!price || !!busy} onPress={() => void buy(pack)}
              accessibilityLabel={t('shopPrice',{n:pack.amount}) + (price ? ' · ' + price : '')} style={styles.pack}>
              <Bundle tier={i} />
              <Text style={styles.amount}>{pack.amount.toLocaleString('ru-RU')}</Text>
              {busy === pack.id || !prices ? <ActivityIndicator color={c.muted}/> :
                price ? <View style={styles.price}><Text style={styles.priceText}>{price}</Text></View>
                  : <Text style={styles.unavailable}>—</Text>}
            </Control>
          );
        })}
      </View>
      {prices && starPacks.some(p => !prices[p.id]) && (
        <View style={styles.retry}>
          <Text style={styles.message}>{t('shopOffline')}</Text>
          <PrimaryButton tone="ghost" label={t('tryAgain')} onPress={() => void load()} disabled={!!busy} />
        </View>
      )}
      <Text style={styles.footnote}>{t('shopOneTime')}</Text>
    </View>
  );
}

const useStyles = themed(c => StyleSheet.create({
  container: { paddingTop: 10 },
  rules: { marginBottom: 22, gap: 12 },
  heading: { color: c.text, fontSize: 18, fontWeight: '800' },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ruleText: { flex: 1, color: c.muted, fontSize: 14, lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pack: { flexBasis: '30%', flexGrow: 1, minWidth: 85, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, paddingHorizontal: 5 },
  amount: { color: c.text, fontWeight: '800', fontSize: 19 },
  price: { backgroundColor: c.primary, borderRadius: 18, paddingVertical: 7, paddingHorizontal: 8 },
  priceText: { color: c.primaryText, fontWeight: '700', fontSize: 13, textAlign: 'center' },
  unavailable: { color: c.faint },
  message: { color: c.text, fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 10 },
  retry: { marginTop: 16, alignItems: 'center' },
  footnote: { color: c.muted, fontSize: 12, textAlign: 'center', lineHeight: 17, marginTop: 14 },
}));
