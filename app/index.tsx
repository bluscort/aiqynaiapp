import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { journeyFromXp } from '@/lib/progression';
import { HUD } from '@/components/HUD';
import { PagerIndicator } from '@/components/PagerIndicator';
import { useT } from '@/i18n';
import { ArenaScreen } from '@/screens/ArenaScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { SCREENSHOT_MODE, emitScreenshotCommand } from '@/lib/screenshotMode';
import { MatcherScreen } from '@/screens/MatcherScreen';
import { useUserStore } from '@/store/userStore';
import { useColors } from '@/theme';

/** Gesture-first shell: HUD on top, three swipeable pages, translucent indicator at the bottom. */
export default function Main() {
  const colors = useColors();
  const t = useT();
  const insets = useSafeAreaInsets();
  const pagerRef = useRef<PagerView>(null);
  const progress = useSharedValue(0);
  const [homeLocked, setHomeLocked] = useState(false);
  const [page, setPage] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [battleActive, setBattleActive] = useState(false);
  const journey = journeyFromXp(useUserStore((s) => s.xp));
  const locked = (page === 0 && homeLocked) || battleActive;

  const onHomeLockChange = useCallback((locked: boolean, chat: boolean) => {
    setHomeLocked(locked);
    setChatOpen(chat);
  }, []);
  // A swipe that starts on a paw belongs to the toy, even on the first drag.
  const onGrab = useCallback((held: boolean) => {
    pagerRef.current?.setScrollEnabled(!held && !locked);
  }, [locked]);
  const onBattleChange = useCallback((playing: boolean) => setBattleActive(playing), []);

  // App Store screenshot mode only (see lib/screenshotMode) — inert in store builds.
  const params = useLocalSearchParams<{ page?: string; ask?: string; target?: string; calc?: string; focus?: string; seg?: string }>();
  useEffect(() => {
    if (!SCREENSHOT_MODE) return;
    if (params.target) useUserStore.getState().updateProfile({ targetUniId: params.target });
    if (params.page) pagerRef.current?.setPageWithoutAnimation(Number(params.page));
    if (params.calc) {
      const id = setTimeout(() => emitScreenshotCommand('calc'), 500);
      return () => clearTimeout(id);
    }
  }, [params.page, params.target, params.calc]);

  // First launch: the mascot dialog configures the app before anything else.
  const onboarded = useUserStore((s) => s.onboarded);
  if (!onboarded && !SCREENSHOT_MODE) return <Redirect href="/onboarding" />;

  return (
    <View style={[styles.flex, {backgroundColor: colors.bg}]}>
      <HUD />
      <PagerView
        ref={pagerRef}
        style={styles.flex}
        initialPage={0}
        onPageSelected={(e) => setPage(e.nativeEvent.position)}
        scrollEnabled={!locked}
        overdrag
        onPageScroll={(e) => {
          progress.value = e.nativeEvent.position + e.nativeEvent.offset;
        }}
      >
        <View key="home" style={styles.flex}>
          <HomeScreen journey={journey} onGrab={onGrab} onSwipeLockChange={onHomeLockChange} autoAsk={SCREENSHOT_MODE ? params.ask : undefined} autoFocus={SCREENSHOT_MODE && !!params.focus} />
        </View>
        <View key="matcher" style={styles.flex}>
          <MatcherScreen />
        </View>
        <View key="arena" style={styles.flex}>
          <ArenaScreen onBattleChange={onBattleChange} initialSegment={SCREENSHOT_MODE && params.seg === 'league' ? 'league' : undefined} />
        </View>
      </PagerView>
      {chatOpen || battleActive ? (
        <View style={{ height: insets.bottom, backgroundColor: colors.bg }} />
      ) : (
        <PagerIndicator
          progress={progress}
          labels={[t('pageHome'), t('pageMatcher'), t('pageArena')]}
          onSelect={(i) => pagerRef.current?.setPage(i)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
