import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { FittingRoom } from '@/components/ClosetPreview';
import { Control, IconButton } from '@/components/Control';
import { RewardCount } from '@/components/RewardCount';
import { StarShop } from '@/components/StarShop';
import { thumbnail } from '@/components/izyumchik/wardrobeArt';
import { PrimaryButton, Segmented, Sheet } from '@/components/ui';
import { useLang, useT } from '@/i18n';
import { collection, defaultWeapon, ownsItem, slots, weaponFor, type Piece, type Slot } from '@/lib/wardrobe';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';

type Tab = 'shop' | 'closet' | 'stars';
const pictures = new Map(collection.map(p => [p.id, thumbnail(p.id)]));

export default function Shop() {
  const { tab: initial, slot: initialSlot } = useLocalSearchParams<{ tab?: string; slot?: string }>();
  const [tab, setTab] = useState<Tab>(initial === 'closet' || initial === 'stars' ? initial : 'shop');
  const [slot, setSlot] = useState<Slot>(initialSlot === 'weapons' ? 'weapons' : 'tops');
  const styles = useStyles();
  const c = useColors();
  const t = useT();
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const compact = height < 750;
  const wideCards = width / fontScale < 320;
  const balance = useUserStore(s => s.coins);
  const owned = useUserStore(s => s.owned);
  const outfit = useUserStore(s => s.outfit);
  const dress = useUserStore(s => s.dress);
  const initialItem = (key: Slot) => collection.find(item =>
    key === 'weapons' ? item.id === weaponFor(outfit.weapons) : item.slot === key)!;
  const [selection, select] = useState<Piece | null>(() => initialItem(slot));
  const shopping = tab === 'shop';
  const chosen = shopping ? selection : null;
  const armed = slot === 'weapons';
  const equipped = armed ? weaponFor(outfit.weapons) : outfit[slot];
  const equippedLabel = t(armed ? 'equippedWeapon' : 'wornItem');
  const preview = chosen ? { ...outfit, [slot]: chosen.id } : outfit;
  const items = collection.filter(i => i.slot === slot && (shopping || ownsItem(owned, i.id)));
  const has = chosen && ownsItem(owned, chosen.id);
  const missing = chosen && !has ? Math.max(0, chosen.cost - balance) : 0;
  const worn = chosen?.id === equipped;
  const switchTab = (value: Tab) => {
    if (value === 'closet' && !armed && !owned.some(id => collection.some(p => p.id === id && p.slot === slot))) {
      const available = collection.find(p => owned.includes(p.id));
      if (available) chooseSlot(available.slot);
    }
    setTab(value);
  };
  const chooseSlot = (value: Slot) => {
    setSlot(value);
    select(initialItem(value));
  };
  const tryOn = (item: Piece) => {
    void Haptics.selectionAsync();
    if (shopping) select(item);
    else if (!armed || equipped !== item.id) dress(item.id, equipped === item.id ? 'remove' : 'wear');
  };
  const apply = () => {
    if (!chosen) return;
    if (missing) return setTab('stars');
    if (dress(chosen.id, has ? 'wear' : 'buy')) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };
  const resetSlot = () => {
    if (equipped) dress(equipped, 'remove');
    select(null);
  };

  return (
    <Sheet>
      <View style={styles.header}>
        <Text style={styles.heading}>{t('toyName')}</Text>
        <Control onPress={() => setTab('stars')} style={styles.wallet} accessibilityLabel={t('shopPacks') + ' · ' + balance}>
          <RewardCount kind="stars" value={balance} size={15} />
          {tab !== 'stars' && <Ionicons name="add" size={17} color={c.muted} />}
        </Control>
        <IconButton icon="close" label={t('close')} onPress={() => router.back()} size={40} />
      </View>
      <View style={styles.tabs}>
        <Segmented value={tab} onChange={switchTab} options={[
          { value: 'shop', label: t('shop') }, { value: 'closet', label: t('closet') }, { value: 'stars', label: t('starsLabel') },
        ]}/>
      </View>
      <ScrollView key={tab} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scroll, { paddingBottom: tab === 'stars' ? insets.bottom + 20 : 12 }]}>
        {tab === 'stars' ? <StarShop /> : <>
          <View style={[styles.stage, armed && compact && styles.compactStage]}>
            <FittingRoom outfit={preview} armed={armed}
              size={Math.min(width * 0.64, armed ? height * 0.19 : compact ? 144 : height * 0.235, 227)} />
            {!shopping && Object.values(outfit).some(Boolean) && (
              <Control accessibilityLabel={t('shopRemoveAll')} style={styles.clearAll} onPress={() => {
                for (const id of Object.values(outfit)) if (id) dress(id,'remove');
              }}>
                <Ionicons name="refresh-outline" size={20} color={c.text} />
              </Control>
            )}
          </View>
          <View style={[styles.categories, armed && compact && styles.compactCategories]}>
            {slots.map(key => (
              <Control key={key} accessibilityRole="tab" accessibilityState={{ selected: slot === key }}
                onPress={() => chooseSlot(key)} style={[styles.category, slot === key && styles.selectedCategory]}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: slot === key ? c.text : c.muted }]}>{t(key)}</Text>
              </Control>
            ))}
          </View>
          {items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="shirt-outline" size={30} color={c.muted} />
              <Text style={styles.emptyTitle}>{t('shopEmpty')}</Text>
              <Text style={styles.caption}>{t('shopEmptyDetail')}</Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {items.map(item => {
                const wearing = equipped === item.id;
                const picked = shopping ? chosen?.id === item.id : wearing;
                const mine = ownsItem(owned, item.id);
                const starter = item.id === defaultWeapon;
                const status = wearing ? equippedLabel : t(starter ? 'starterWeapon' : 'ownedItem');
                return (
                  <Control key={item.id} style={[styles.card, wideCards && styles.wide, armed && styles.weaponCard,
                    starter && styles.starter, picked && styles.picked]}
                    accessibilityLabel={shopping && !armed ? t('shopTryOn', {item:item[lang]}) : item[lang]}
                    accessibilityHint={mine ? status : t('shopPrice', { n: item.cost })}
                    accessibilityState={{ selected: picked }} onPress={() => tryOn(item)}>
                    <SvgXml xml={pictures.get(item.id)!} width={starter ? 46 : '94%'} height={starter ? 36 : compact ? (armed ? 38 : 44) : 59} />
                    <Text style={[styles.label, starter && styles.starterName]}>{item[lang]}</Text>
                    {mine ? <Text style={styles.owned}>{wearing ? '✓ ' : ''}{status}</Text>
                      : <RewardCount value={item.cost} kind="stars" size={13} />}
                  </Control>
                );
              })}
              {shopping && !armed && (
                <Control style={[styles.card, styles.clear, wideCards && styles.wide]}
                  disabled={!equipped && !chosen} onPress={resetSlot}>
                  <Ionicons name="remove-circle-outline" color={c.muted} size={28} />
                  <Text style={styles.caption}>{t('takeOff')}</Text>
                </Control>
              )}
            </View>
          )}
        </>}
      </ScrollView>
      {tab !== 'stars' && (
        <View style={[styles.bottom, { paddingBottom: Math.max(14, insets.bottom) }]}>
          {!shopping ? <PrimaryButton label={t('shopMore')} onPress={() => setTab('shop')} /> :
            !chosen ? <Text style={styles.hint}>{t('shopTry')}</Text> :
              missing > 0 ? (
                <View style={styles.shortfall}>
                  <Text style={[styles.label, styles.flex]}>{t('shopNeed', { n: missing })}</Text>
                  <PrimaryButton label={t('shopTopUp')} onPress={apply} />
                </View>
              ) : (
                <PrimaryButton label={worn ? '✓ ' + equippedLabel : has ? t(armed ? 'equipWeapon' : 'wearItem')
                  : t(armed ? 'buyWeapon' : 'shopBuy') + '  ·  ' + chosen.cost + ' ★'}
                  disabled={worn} onPress={apply} />
              )}
        </View>
      )}
    </Sheet>
  );
}

const useStyles = themed(c => StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginBottom: 13 },
  heading: { flex: 1, fontSize: 24, fontWeight: '800', color: c.text },
  wallet: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, borderRadius: 24, paddingHorizontal: 12 },
  tabs: { paddingHorizontal: 16, paddingBottom: 5 },
  scroll: { paddingHorizontal: 16, flexGrow: 1 },
  stage: { alignItems: 'center', justifyContent: 'center', paddingTop: 10, paddingBottom: 2 },
  compactStage: { paddingTop: 0, paddingBottom: 0 },
  clearAll: { position: 'absolute', bottom: 12, right: 5, width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center' },
  categories: { flexDirection: 'row', gap: 5, marginBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.borderStrong },
  compactCategories: { marginBottom: 6 },
  category: { backgroundColor: 'transparent', flex: 1, borderRadius: 0, borderWidth: 0, borderBottomWidth: 2, borderColor: 'transparent', paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  selectedCategory: { borderBottomColor: c.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  card: { width: '31.5%', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 4, gap: 5, borderWidth: 1.5, borderColor: c.border },
  wide: { width: '48%' },
  weaponCard: { paddingVertical: 6, gap: 3 },
  starter: { width: '100%', flexDirection: 'row', paddingVertical: 4, paddingLeft: 7, paddingRight: 15, gap: 8 },
  starterName: { flex: 1, textAlign: 'left' },
  picked: { borderColor: c.accent, backgroundColor: c.surface2 },
  label: { fontSize: 13, fontWeight: '700', color: c.text, textAlign: 'center' },
  owned: { fontSize: 12, lineHeight: 19, color: c.muted, fontWeight: '600', textAlign: 'center' },
  clear: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: c.borderStrong, gap: 8 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 25, flex: 1 },
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center', color: c.text },
  caption: { fontSize: 14, color: c.muted, textAlign: 'center' },
  bottom: { paddingHorizontal: 16, paddingTop: 8 },
  hint: { fontSize: 15, textAlign: 'center', color: c.muted, paddingVertical: 16 },
  shortfall: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
}));
