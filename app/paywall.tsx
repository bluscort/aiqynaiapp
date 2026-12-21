import { Glass, GlassPressable } from '@/components/Glass';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Izyumchik } from '@/components/izyumchik';
import { PrimaryButton } from '@/components/ui';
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
import { GlassIconButton } from '@/components/Glass';

/** AiqynAI Premium paywall (App Store guideline 3.1.2: price, period, auto-renew terms, restore, legal links). */
export default function Paywall() {
  const colors = useColors();
  const styles = useStyles();
  const t = useT();
  const insets = useSafeAreaInsets();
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
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.header}>
        <GlassIconButton icon="close" onPress={() => router.back()} label={t('close')} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.mascot}>
          <Izyumchik mood="happy" size={120} />
        </Animated.View>
        <Text style={styles.title}>{t('premiumTitle')}</Text>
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
          <Glass style={styles.card}>
            <Text style={styles.active}>{t('premiumActive')}</Text>
            <PrimaryButton label={t('premiumManage')} tone="ghost" onPress={() => void manageSubscription()} />
          </Glass>
        ) : (
          <Glass style={styles.card}>
            {product === 'loading' ? (
              <View style={styles.priceRow}>
                <ActivityIndicator color={colors.muted} />
                <Text style={styles.muted}>{t('premiumLoading')}</Text>
              </View>
            ) : product ? (
              <>
                <Text style={styles.productName}>{product.title}</Text>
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
          </Glass>
        )}

        {!!message && <Text style={styles.message}>{message}</Text>}

        <GlassPressable onPress={() => void restore()} disabled={busy !== null} style={styles.restore} accessibilityRole="button">
          <Text style={styles.link}>{busy === 'restore' ? '…' : t('premiumRestore')}</Text>
        </GlassPressable>

        <Text style={styles.legal}>{t('premiumLegal')}</Text>
        <View style={styles.legalLinks}>
          <GlassPressable onPress={() => void Linking.openURL(TERMS_OF_USE_URL)} hitSlop={8} accessibilityRole="link">
            <Text style={styles.legalLink}>{t('termsOfUse')}</Text>
          </GlassPressable>
          {!!PRIVACY_POLICY_URL && (
            <GlassPressable onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)} hitSlop={8} accessibilityRole="link">
              <Text style={styles.legalLink}>{t('privacyPolicy')}</Text>
            </GlassPressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = themed(colors => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16 },
  content: { paddingHorizontal: 20, alignItems: 'stretch' },
  mascot: { alignItems: 'center', marginTop: 4 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center', marginTop: 16 },
  sub: { color: colors.muted, fontSize: 15, textAlign: 'center', marginTop: 6 },
  perks: { gap: 12, marginTop: 24 },
  perk: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  perkText: { color: colors.text, fontSize: 16, lineHeight: 22, flex: 1 },
  card: {
    marginTop: 24,
    padding: 16,
    gap: 12,
    borderRadius: radius.md,
    },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  productName: { color: colors.muted, fontSize: 14, fontWeight: '700' },
  price: { color: colors.text, fontSize: 24, fontWeight: '900' },
  active: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  message: { color: colors.text, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 12 },
  restore: { paddingHorizontal: 12, alignSelf: 'center', paddingVertical: 12, marginTop: 4 },
  link: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  legal: { color: colors.faint, fontSize: 11, lineHeight: 16, textAlign: 'center' },
  // One link per line: side by side they overflow narrow screens ("Условия использования" got cut off).
  legalLinks: { alignItems: 'center', gap: 10, marginTop: 12 },
  legalLink: { color: colors.accent, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline', textAlign: 'center' },
}));
