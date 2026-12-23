import { Control } from '@/components/Control';
import { useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { KeyboardChatScrollView, type KeyboardChatScrollViewRef } from 'react-native-keyboard-controller';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useT } from '@/i18n';
import { isAIConfigured } from '@/lib/ai';
import { radius, themed, useColors } from '@/theme';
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
  bottomInset,
  drafting,
  keyboardOffset,
  onSuggestion,
}: {
  messages: ChatMessage[];
  topInset: number;
  bottomInset: number;
  drafting: boolean;
  /** Same offset the composer uses: keyboard height minus what sits below the list. */
  keyboardOffset: number;
  onSuggestion: (text: string) => void;
}) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const scrollRef = useRef<KeyboardChatScrollViewRef>(null);
  const atEnd = useRef(true);
  const lastCount = useRef(messages.length);

  const trackPosition = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    atEnd.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - AT_END_SLOP;
  };

  const followContent = () => {
    if (!messages.length) return;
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
      keyboardLiftBehavior={messages.length ? 'whenAtEnd' : 'never'}
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingTop: topInset, paddingBottom: bottomInset + 14 }]}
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
          {!drafting && (
            <View style={styles.suggestions}>
              {(['sugg1', 'sugg2', 'sugg3', 'sugg4'] as const).map((key) => (
                <Control
                  key={key}
                  onPress={() => onSuggestion(t(key))}
                  style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
                >
                  <Text style={styles.suggestionText}>{t(key)}</Text>
                </Control>
              ))}
            </View>
          )}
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
              style={[styles.bubble, mine ? styles.mine : styles.theirs, sameAsPrev ? styles.grouped : styles.spaced, m.error && styles.error]}
            >
              {!mine && m.pending && m.text.length === 0 ? (
                <ActivityIndicator size="small" color={c.muted} style={styles.typing} />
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

const useStyles = themed((c) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { paddingHorizontal: 12 },
    intro: { alignItems: 'center', paddingTop: 8, gap: 10, paddingHorizontal: 4 },
    introText: { color: c.text, fontWeight: '700', fontSize: 15, lineHeight: 21, textAlign: 'center', maxWidth: 320 },
    demo: {
      color: c.muted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    suggestions: { width: '100%', gap: 8, marginTop: 6 },
    suggestion: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: radius.lg },
    pressed: { opacity: 0.7 },
    suggestionText: { color: c.text, fontWeight: '500', fontSize: 15 },
    bubble: { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 21 },
    spaced: { marginTop: 12 },
    grouped: { marginTop: 4 },
    mine: { alignSelf: 'flex-end', maxWidth: '82%', backgroundColor: c.outgoing },
    theirs: { alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: c.surface },
    error: { borderColor: c.red, borderWidth: 1 },
    typing: { paddingVertical: 2, paddingHorizontal: 6 },
    mineText: { color: '#FFFFFF', fontSize: 16, lineHeight: 21 },
    theirsText: { color: c.text, fontSize: 16, lineHeight: 22 },
  }),
);
