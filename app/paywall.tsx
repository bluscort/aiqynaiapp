import { Control, IconButton } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Izyumchik } from '@/components/izyumchik';
import { PrimaryButton, Sheet } from '@/components/ui';
import { PRIVACY_POLICY_URL } from '@/config';
import { useT } from '@/i18n';
import {
  FREE_DAILY_QUESTIONS,
  TERMS_OF_USE_URL,
  buyPremium,
  lastStoreError,
  loadPremiumProduct,
  manageSubscription,
  restorePremium,
  type PremiumProduct,
} from '@/lib/subscription';
import { useUserStore } from '@/store/userStore';
import { themed, useColors, radius } from '@/theme';

/** AiqynAI Premium paywall (App Store guideline 3.1.2: price, period, auto-renew terms, restore, legal links). */
export default function Paywall() {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const compactHeader = height < 760 || fontScale > 1.2;
  const premium = useUserStore((s) => s.premium);
  const [product, setProduct] = useState<PremiumProduct | null | 'loading'>('loading');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadPremiumProduct().then((p) => alive && setProduct(p));
    return () => {
      alive = false;
    };
  }, []);

  const buy = async () => {
    setBusy('buy');
    setMessage(null);
    // The price may not have loaded (slow network, store hiccup): try again right before buying.
    if (!product || product === 'loading') setProduct(await loadPremiumProduct());
    const outcome = await buyPremium();
    setBusy(null);
    if (outcome === 'purchased') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } else if (outcome === 'pending') setMessage(t('premiumPending'));
    else if (outcome === 'failed') setMessage(`${t('premiumFailed')}${lastStoreError ? ` (${lastStoreError})` : ''}`);
    else if (outcome === 'unavailable') setMessage(`${t('premiumUnavailable')}${lastStoreError ? ` (${lastStoreError})` : ''}`);
  };

  const restore = async () => {
    setBusy('restore');
    setMessage(null);
    const active = await restorePremium();
    setBusy(null);
    setMessage(active ? t('premiumRestored') : t('premiumNothingToRestore'));
  };

  const perks = [t('premiumPerk1', { free: FREE_DAILY_QUESTIONS }), t('premiumPerk2'), t('premiumPerk3')];

  return (
    <Sheet>
      <View style={[styles.header, compactHeader && styles.compactHeader]}>
        <Animated.View entering={ZoomIn.springify().damping(12)}>
          <Izyumchik mood="happy" size={compactHeader ? 100 : 112} />
        </Animated.View>
        <Text style={[styles.title, compactHeader && styles.compactTitle]}>{t('premiumTitle')}</Text>
        <IconButton style={compactHeader ? styles.compactClose : styles.close} icon="close" onPress={() => router.back()} label={t('close')} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Text style={styles.sub}>{t('premiumSub')}</Text>

        <View style={styles.perks}>
          {perks.map((p, i) => (
            <Animated.View key={p} entering={FadeInDown.delay(80 * i).duration(260)} style={styles.perk}>
              <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
              <Text style={styles.perkText}>{p}</Text>
            </Animated.View>
          ))}
        </View>

        {premium ? (
          <View style={styles.card}>
            <Text style={styles.active}>{t('premiumActive')}</Text>
            <PrimaryButton label={t('premiumManage')} tone="ghost" onPress={() => void manageSubscription()} />
          </View>
        ) : (
          <View style={styles.card}>
            {product === 'loading' ? (
              <View style={styles.priceRow}>
                <ActivityIndicator color={colors.muted} />
                <Text style={styles.muted}>{t('premiumLoading')}</Text>
              </View>
            ) : product ? (
              <>
                {product.title !== t('premiumTitle') && <Text style={styles.productName}>{product.title}</Text>}
                <Text style={styles.price}>{t('premiumPerMonth', { price: product.price })}</Text>
              </>
            ) : (
              <Text style={styles.muted}>{t('premiumRetryHint')}</Text>
            )}
            <PrimaryButton
              label={busy === 'buy' ? '…' : t('premiumSubscribe')}
              onPress={() => void buy()}
              disabled={busy !== null}
            />
          </View>
        )}

        {!!message && <Text style={styles.message}>{message}</Text>}

        <Control onPress={() => void restore()} disabled={busy !== null} style={styles.restore} accessibilityRole="button">
          <Text style={styles.link}>{busy === 'restore' ? '…' : t('premiumRestore')}</Text>
        </Control>

        <Text style={styles.legal}>{t('premiumLegal')}</Text>
        <View style={styles.legalLinks}>
          <Control onPress={() => void Linking.openURL(TERMS_OF_USE_URL)} style={styles.legalButton} accessibilityRole="link">
            <Text style={styles.legalLink}>{t('termsOfUse')}</Text>
          </Control>
          {!!PRIVACY_POLICY_URL && (
            <Control onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)} style={styles.legalButton} accessibilityRole="link">
              <Text style={styles.legalLink}>{t('privacyPolicy')}</Text>
            </Control>
          )}
        </View>
      </ScrollView>
    </Sheet>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  header: { alignItems: 'center', paddingHorizontal: 20, paddingTop: 4, gap: 6, paddingBottom: 6 },
  compactHeader: { flexDirection: 'row', paddingTop: 0, paddingHorizontal: 16, gap: 10, paddingBottom: 10 },
  compactTitle: { flex: 1, textAlign: 'left', fontSize: 21 },
  compactClose: { alignSelf: 'flex-start' },
  close: { position: 'absolute', right: 16, top: 0 },
  content: { paddingHorizontal: 20, alignItems: 'stretch' },
  title: { color: colors.text, fontSize: 27, fontWeight: '900', textAlign: 'center' },
  sub: { color: colors.muted, fontSize: 15, textAlign: 'center' },
  perks: { gap: 12, marginTop: 16 },
  perk: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  perkText: { color: colors.text, fontSize: 16, lineHeight: 22, flex: 1 },
  card: {
    backgroundColor: colors.surface,
    marginTop: 16,
    padding: 16,
    gap: 12,
    borderRadius: radius.md,
  },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  productName: { color: colors.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  price: { color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  active: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  muted: { flexShrink: 1, color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  message: { color: colors.text, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12 },
  restore: { paddingHorizontal: 20, minHeight: 46, justifyContent: 'center', paddingVertical: 12, marginTop: 12, borderRadius: radius.md },
  link: { color: colors.accent, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  legal: { color: colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 16 },
  // One link per line: side by side they overflow narrow screens ("Условия использования" got cut off).
  legalLinks: { gap: 10, marginTop: 16 },
  legalButton: { paddingHorizontal: 16, paddingVertical: 12, minHeight: 44, borderRadius: radius.md, justifyContent: 'center' },
  legalLink: { color: colors.accent, fontSize: 14, lineHeight: 19, fontWeight: '600', textAlign: 'center' },
}));
