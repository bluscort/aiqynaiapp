import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { shadow } from './izyumchik/artwork';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Izyumchik } from './izyumchik';
import { useMascot } from '@/hooks/useMascot';
import type { Ragdoll } from '@/hooks/useRagdoll';
import type { Mood } from '@/lib/mascot';
import { useUserStore } from '@/store/userStore';

const moods: (Mood | null)[] = ['happy', 'hungry', 'critical', null];
const shadowXml = `<svg viewBox="0 0 400 400">${shadow}</svg>`;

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
  const { active, x, y, spin, squash, squashVertical, stageH, originY, size, chatProgress } = toy;
  const changeMood = () => {
    const { moodPreview, setMoodPreview } = useUserStore.getState();
    setMoodPreview(moods[(moods.indexOf(moodPreview) + 1) % moods.length] ?? null);
  };
  // The shadow belongs to the scene. It stays on the ground while the toy is carried or reset.
  const ground = useAnimatedStyle(() => ({
    opacity: !stageH.value || active ? 0 :
      0.48 * Math.max(0, 1 - Math.hypot(x.value, y.value) / (size * 0.35)) * (1 - chatProgress.value),
    transform: [{ translateX: -progress.value * width }, { translateY: originY.value }],
  }));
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
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, ground]}>
        <SvgXml xml={shadowXml} width="100%" height="100%" />
      </Animated.View>
      <Animated.View style={pose} {...toy.panHandlers}>
        <Izyumchik
          mood={mascot.mood}
          size={size}
          thinking={thinking}
          tumbling={active}
          joints={toy.joints}
          idlePose={toy.idlePose}
          chatProgress={chatProgress}
          onPress={toy.registerTap}
          onLongPress={__DEV__ && !active ? changeMood : undefined}
        />
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 5 },
});
