import { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { KeyboardChatScrollView, type KeyboardChatScrollViewRef } from 'react-native-keyboard-controller';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { isAIConfigured } from '@/lib/ai';
import { colors, radius } from '@/theme';
import { RichText } from './RichText';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  pending?: boolean;
  error?: boolean;
}

/** How close to the bottom (pt) still counts as "reading the latest message". */
const AT_END_SLOP = 80;

/**
 * Conversation in the style of iOS Messages: the list lifts together with the keyboard
 * (react-native-keyboard-controller), the keyboard can be dragged away, and new text keeps
 * the view pinned to the bottom unless the student scrolled up to re-read something.
 */
export function ChatThread({
  messages,
  topInset,
  keyboardOffset,
  onSuggestion,
}: {
  messages: ChatMessage[];
  topInset: number;
  /** Same offset the composer uses: keyboard height minus what sits below the list. */
  keyboardOffset: number;
  onSuggestion: (text: string) => void;
}) {
  const t = useT();
  const scrollRef = useRef<KeyboardChatScrollViewRef>(null);
  const atEnd = useRef(true);
  const lastCount = useRef(messages.length);

  const trackPosition = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    atEnd.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - AT_END_SLOP;
  };

  const followContent = () => {
    const newMessage = messages.length !== lastCount.current;
    lastCount.current = messages.length;
    // A new bubble always scrolls into view; streamed text only if the student is at the bottom.
    // Streaming uses a non-animated jump so each new line simply appears, without a bouncing scroll.
    if (newMessage) {
      atEnd.current = true;
      scrollRef.current?.scrollToEnd({ animated: true });
    } else if (atEnd.current) {
      scrollRef.current?.scrollToEnd({ animated: false });
    }
  };

  return (
    <KeyboardChatScrollView
      ref={scrollRef}
      offset={keyboardOffset}
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingTop: topInset }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      onContentSizeChange={followContent}
      onScrollEndDrag={trackPosition}
      onMomentumScrollEnd={trackPosition}
      showsVerticalScrollIndicator={false}
    >
      {messages.length === 0 ? (
        <View style={styles.intro}>
          <Text style={styles.introText}>{t('chatHello')}</Text>
          {!isAIConfigured && <Text style={styles.demo}>{t('demoMode')}</Text>}
          <View style={styles.suggestions}>
            {(['sugg1', 'sugg2', 'sugg3', 'sugg4'] as const).map((key) => (
              <Pressable key={key} onPress={() => onSuggestion(t(key))} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                <Text style={styles.suggestionText}>{t(key)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        messages.map((m, i) => {
          const mine = m.role === 'user';
          // Consecutive bubbles from the same side sit closer together, as in Messages.
          const sameAsPrev = i > 0 && messages[i - 1]!.role === m.role;
          return (
            <Animated.View
              key={m.id}
              entering={FadeIn.duration(180)}
              style={[
                styles.bubble,
                mine ? styles.mine : styles.theirs,
                sameAsPrev ? styles.grouped : styles.spaced,
                m.error && styles.error,
              ]}
            >
              {!mine && m.pending && m.text.length === 0 ? (
                <ActivityIndicator size="small" color={colors.muted} style={styles.typing} />
              ) : mine ? (
                <Text style={styles.mineText} selectable>
                  {m.text}
                </Text>
              ) : (
                <RichText text={m.text} style={styles.theirsText} />
              )}
            </Animated.View>
          );
        })
      )}
    </KeyboardChatScrollView>
  );
}

const BUBBLE_GRAY = '#E9E9EB';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 12, paddingBottom: 10 },
  intro: { alignItems: 'center', paddingTop: 8, gap: 10, paddingHorizontal: 4 },
  introText: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
  demo: {
    color: colors.amber,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  suggestions: { width: '100%', gap: 8, marginTop: 6 },
  suggestion: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.6 },
  suggestionText: { color: colors.text, fontSize: 15 },
  bubble: { maxWidth: '80%', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 19 },
  spaced: { marginTop: 10 },
  grouped: { marginTop: 3 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.cyan, borderBottomRightRadius: 6 },
  theirs: { alignSelf: 'flex-start', backgroundColor: BUBBLE_GRAY, borderBottomLeftRadius: 6, maxWidth: '86%' },
  error: { backgroundColor: '#FDECEC' },
  typing: { paddingVertical: 2, paddingHorizontal: 6 },
  mineText: { color: '#FFFFFF', fontSize: 16, lineHeight: 21 },
  theirsText: { color: colors.text, fontSize: 16, lineHeight: 22 },
});
