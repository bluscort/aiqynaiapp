import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Izyumchik } from './izyumchik';
import { useMascot } from '@/hooks/useMascot';
import type { Ragdoll } from '@/hooks/useRagdoll';
import type { Mood } from '@/lib/mascot';
import { useUserStore } from '@/store/userStore';

const moods: (Mood | null)[] = ['happy', 'hungry', 'critical', null];

/** Sibling of the pager so the same grab target can fly across the HUD, input and tabs. */
export function FloatingToy({
  toy,
  page,
  progress,
  width,
  chat,
  thinking,
}: {
  toy: Ragdoll;
  page: number;
  progress: SharedValue<number>;
  width: number;
  chat: boolean;
  thinking: boolean;
}) {
  const mascot = useMascot();
  const { x, y, spin, squash, squashVertical, stageH, originY, size, chatProgress } = toy;
  const changeMood = () => {
    const { moodPreview, setMoodPreview } = useUserStore.getState();
    setMoodPreview(moods[(moods.indexOf(moodPreview) + 1) % moods.length] ?? null);
  };
  const pose = useAnimatedStyle(() => {
    const chatScale = interpolate(chatProgress.value, [0, 1], [1, 55 / size]);
    const s = squash.value;
    const vertical = squashVertical.value === 1;
    return {
      opacity: stageH.value > 0 && progress.value < 1 ? 1 : 0,
      transform: [
        { translateX: x.value - progress.value * width },
        { translateY: originY.value + y.value + chatProgress.value * (30 - stageH.value / 2) },
        { scaleX: chatScale * (vertical ? 1 + s * 0.6 : 1 - s) },
        { scaleY: chatScale * (vertical ? 1 - s : 1 + s * 0.6) },
        { rotate: `${spin.value}rad` },
      ],
    };
  });

  return (
    <View style={styles.overlay} pointerEvents={page === 0 && !chat ? 'box-none' : 'none'}>
      <Animated.View style={pose} {...toy.panHandlers}>
        <Izyumchik
          mood={mascot.mood}
          size={size}
          thinking={thinking}
          tumbling={toy.active}
          joints={toy.joints}
          chatProgress={chatProgress}
          onPress={toy.registerTap}
          onLongPress={__DEV__ && !toy.active ? changeMood : undefined}
        />
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
});
