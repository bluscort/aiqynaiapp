import { Control, IconButton } from '@/components/Control';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatInput } from '@/components/ChatInput';
import { EdgeShade, useTabInset } from '@/components/PagerIndicator';
import { ChatThread, type ChatMessage } from '@/components/ChatThread';
import { QuestButton } from '@/components/story/QuestButton';
import { Landscape } from '@/components/story/Landscape';
import { JourneyMap } from '@/components/story/JourneyMap';
import type { Journey } from '@/lib/progression';
import { Ionicons } from '@expo/vector-icons';
import { getCombo } from '@/data/combos';
import { resolveTarget } from '@/data/target';
import { useMascot } from '@/hooks/useMascot';
import type { Ragdoll } from '@/hooks/useRagdoll';
import { useVoiceInput, type VoiceError } from '@/hooks/useVoiceInput';
import { useLang, useT, type StringKey } from '@/i18n';
import { isAIConfigured, isAbortError, streamChat, type ChatTurn } from '@/lib/ai';
import { ensureAIConsent } from '@/lib/consent';
import { flipMultiplier } from '@/lib/catchGame';
import { todayKey } from '@/lib/date';
import { FREE_DAILY_QUESTIONS, questionsLeft } from '@/lib/subscription';
import { universityFacts } from '@/lib/uniKnowledge';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';

/** Space between the top of the keyboard and the message field. */
const KEYBOARD_GAP = 10;
const CHAT_HEADER = 60;

let msgSeq = 0;
const newId = () => `m${Date.now().toString(36)}${(msgSeq++).toString(36)}`;

export function HomeScreen({
  journey,
  ragdoll,
  onChatChange,
  onThinkingChange,
  autoAsk,
  autoFocus,
}: {
  journey: Journey;
  ragdoll: Ragdoll;
  onChatChange: (open: boolean) => void;
  onThinkingChange: (thinking: boolean) => void;
  autoAsk?: string;
  /** Screenshot mode: open the keyboard after the auto question. */
  autoFocus?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const mascot = useMascot();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const available = height - insets.top - insets.bottom;
  const compact = available < 700;
  const { size: mascotSize, chatProgress, round, best } = ragdoll;
  const colors = useColors();
  const styles = useStyles();
  const tabInset = useTabInset();
  const [composerHeight, setComposerHeight] = useState(56);
  const name = useUserStore((s) => s.name);
  const grade = useUserStore((s) => s.grade);
  const uni = resolveTarget(
    useUserStore((s) => s.targetUniId),
    lang,
  );
  const combo = getCombo(useUserStore((s) => s.combo));
  const lastFedDate = useUserStore((s) => s.lastFedDate);
  const moodPreview = useUserStore((s) => s.moodPreview);

  const [chatOpen, setChatOpen] = useState(false);
  const composerBottom = chatOpen ? Math.max(insets.bottom, 12) : tabInset;
  const keyboardOffset = composerBottom - KEYBOARD_GAP;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const ragdollProgress = useSharedValue(0);

  useEffect(() => {
    chatProgress.value = withTiming(chatOpen ? 1 : 0, { duration: 460, easing: Easing.out(Easing.cubic) });
  }, [chatOpen, chatProgress]);

  useEffect(() => {
    ragdollProgress.value = withTiming(ragdoll.active ? 1 : 0, { duration: 300 });
  }, [ragdoll.active, ragdollProgress]);

  useEffect(() => onChatChange(chatOpen), [chatOpen, onChatChange]);
  useEffect(() => onThinkingChange(streaming), [streaming, onThinkingChange]);

  const { active: ragdollActive, reset: resetRagdoll } = ragdoll;
  const openChat = useCallback(() => {
    if (ragdollActive) resetRagdoll();
    setChatOpen(true);
  }, [ragdollActive, resetRagdoll]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(id);
  }, [notice]);

  // ── Chat ───────────────────────────────────────────────────────────────
  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || streaming) return;
      // Without consent the on-device tutor answers instead (nothing leaves the phone).
      const allowed = await ensureAIConsent(lang);
      openChat();
      setInput('');

      // Free plan: FREE_DAILY_QUESTIONS AI answers a day. Offline tutor answers (no consent) are free.
      const remote = allowed && isAIConfigured;
      if (remote) {
        const left = questionsLeft(todayKey());
        if (left <= 0) {
          setMessages((prev) => [
            ...prev,
            { id: newId(), role: 'user', text },
            { id: newId(), role: 'assistant', text: t('limitReached', { free: FREE_DAILY_QUESTIONS }), error: true },
          ]);
          router.push('/paywall');
          return;
        }
        useUserStore.getState().recordAIQuestion();
        if (left - 1 <= 3 && left - 1 > 0) setNotice(t('questionsLeftNotice', { n: left - 1 }));
      }

      const botId = newId();
      const history: ChatTurn[] = [
        ...messages.filter((m) => !m.error && m.text).map((m) => ({ role: m.role, content: m.text })),
        { role: 'user', content: text },
      ];
      setMessages((prev) => [
        ...prev,
        { id: newId(), role: 'user', text },
        { id: botId, role: 'assistant', text: '', pending: true },
      ]);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        await streamChat({
          messages: history,
          context: {
            language: lang,
            name,
            universityShort: uni.short,
            comboLabel: combo.short[lang],
            grade,
            universityFacts: universityFacts(text, uni.world),
          },
          signal: controller.signal,
          offline: !allowed,
          onToken: (token) => setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: m.text + token } : m))),
        });
      } catch (e) {
        if (!isAbortError(e)) {
          setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: m.text || t('chatError'), error: !m.text } : m)));
        }
      } finally {
        setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, pending: false } : m)));
        if (abortRef.current === controller) abortRef.current = null;
        setStreaming(false);
      }
    },
    [streaming, messages, lang, name, uni, combo, grade, t, openChat],
  );

  // Screenshot mode: a deep link asks the mentor a question.
  const askedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!autoAsk || askedRef.current === autoAsk) return;
    askedRef.current = autoAsk;
    void send(autoAsk).then(() => {
      if (autoFocus) setTimeout(() => inputRef.current?.focus(), 400);
    });
  }, [autoAsk, autoFocus, send]);

  const closeChat = () => {
    abortRef.current?.abort();
    Keyboard.dismiss();
    setChatOpen(false);
    setMessages([]);
    setInput('');
  };

  // ── Voice ──────────────────────────────────────────────────────────────
  const onVoiceText = useCallback((text: string) => void send(text), [send]);
  const onVoiceError = useCallback(
    (e: VoiceError) => {
      const key: Record<VoiceError, StringKey> = {
        unavailable: 'voiceUnavailable',
        denied: 'voiceDenied',
        failed: 'voiceFailed',
      };
      setNotice(t(key[e]));
    },
    [t],
  );
  const voice = useVoiceInput(lang, onVoiceText, onVoiceError);

  // ── Mascot copy ────────────────────────────────────────────────────────
  let bubble: string;
  let cta: string;
  if (mascot.ghost) {
    bubble = t('bubbleGhost');
    cta = t('ctaRevive');
  } else if (mascot.mood === 'critical') {
    bubble = t('bubbleCritical', { days: Math.max(mascot.missedDays, 2) });
    cta = t('ctaReady');
  } else if (mascot.satiety >= 100) {
    bubble = t('bubbleFull');
    cta = t('ctaMore');
  } else if (!lastFedDate) {
    bubble = t('bubbleNew', { name });
    cta = t('ctaReady');
  } else if (mascot.mood === 'hungry') {
    bubble = t('bubbleHungry');
    cta = t('ctaReady');
  } else {
    bubble = t('bubbleHappy');
    cta = t('ctaReady');
  }

  const heroFade = useAnimatedStyle(() => {
    const hidden = Math.max(chatProgress.value, ragdollProgress.value);
    return {
      opacity: interpolate(hidden, [0, 0.5], [1, 0], 'clamp'),
      transform: [{ translateY: hidden * 16 }],
    };
  });
  const ragdollBar = useAnimatedStyle(() => ({
    opacity: ragdollProgress.value,
    transform: [{ translateY: (1 - ragdollProgress.value) * 20 }],
  }));
  const heroInteractive = !chatOpen && !ragdoll.active;
  const chatLayer = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - chatProgress.value) * 60 }],
  }));

  return (
    <View style={styles.flex}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Landscape id={journey.current.id} stage={journey.stage} bottomInset={tabInset + 40} />
        {chatOpen && <View style={styles.chatWash} />}
      </View>
      <View style={styles.flex} onLayout={(e) => ragdoll.layout('home', e)}>
        {heroInteractive && (
          <View style={styles.journey} pointerEvents="box-none">
            <View style={styles.flex} pointerEvents="box-none">
              <JourneyMap journey={journey} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('catchGame')} onPress={ragdoll.startGame}
              style={({ pressed }) => [styles.gamepad, pressed && { opacity: 0.65 }]}>
              <Ionicons name="game-controller-outline" size={25} color={colors.text} />
            </Pressable>
          </View>
        )}
        {chatOpen && (
          <Animated.View style={[StyleSheet.absoluteFill, { bottom: -composerHeight }, chatLayer]}>
            <ChatThread
              messages={messages}
              topInset={CHAT_HEADER}
              bottomInset={composerHeight}
              drafting={!!input}
              keyboardOffset={keyboardOffset}
              onSuggestion={(s) => void send(s)}
            />
            <View style={styles.chatHeader} pointerEvents="box-none">
              <EdgeShade edge="header" depth={CHAT_HEADER} />
              <IconButton icon="close" label={t('endDialog')} size={40} onPress={closeChat} />
            </View>
          </Animated.View>
        )}

        {/* Equal flexible space above and below the mascot slot keeps the mascot exactly centred. */}
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={styles.heroTop} pointerEvents="box-none">
            <Animated.View style={heroFade} pointerEvents={heroInteractive ? 'auto' : 'none'}>
              <View style={[styles.bubble, compact && styles.compactBubble]}>
                <Text style={[styles.bubbleText, compact && styles.compactText]}>{bubble}</Text>
              </View>
            </Animated.View>
          </View>
          <View style={{ height: mascotSize }} pointerEvents="none" />
          <View style={styles.heroBottom} pointerEvents="box-none">
            <Animated.View style={[styles.below, heroFade]} pointerEvents={heroInteractive ? 'auto' : 'none'}>
              <View style={styles.satietyRow}>
                <Ionicons name="heart-outline" color={colors.accent} size={17} />
                <View style={styles.satietyTrack}>
                  {[0, 20, 40, 60, 80].map((start) => (
                    <View key={start} style={styles.segment}>
                      <View
                        style={[
                          styles.satietyFill,
                          {
                            width: `${Math.max(0, Math.min(100, (mascot.satiety - start) * 5))}%`,
                            backgroundColor: colors.accent,
                          },
                        ]}
                      />
                    </View>
                  ))}
                </View>
                <Text style={styles.satietyText}>{t('satiety', { n: mascot.satiety })}</Text>
              </View>
              <QuestButton label={cta} onPress={() => router.push('/daily-quiz')} />
              {__DEV__ && moodPreview && <Text style={styles.preview}>preview: {moodPreview}</Text>}
            </Animated.View>
          </View>
        </View>

        {ragdoll.active && (
          <Animated.View style={[styles.ragdollBar, ragdollBar]} pointerEvents="box-none">
            <View style={styles.hint} pointerEvents="none">
              <Text style={styles.ragdollHint} accessibilityLiveRegion="polite">
                {round.miss
                  ? t(round.miss === 'wall' ? 'catchWall' : 'catchFloor')
                  : round.phase === 'ready'
                    ? t('catchGame')
                    : round.phase === 'held'
                      ? t('catchThrow')
                      : t('catchNow')}
              </Text>
              {round.phase === 'ready' && <Text style={styles.record}>{t('catchRules')}</Text>}
              <View style={styles.scoreRow}>
                <Text style={styles.record}>{t('catchScore', { n: round.score, best })}</Text>
                {round.flips > 0 && (
                  <Animated.View key={round.flips} entering={ZoomIn.duration(150)} style={styles.combo}>
                    <Ionicons name="refresh" color={colors.primaryText} size={15} style={{ transform: [{ scaleX: round.direction }] }} />
                    <Text style={styles.multiplier}>{t('catchFlip')} ×{flipMultiplier(round.flips)}</Text>
                  </Animated.View>
                )}
              </View>
            </View>
            <Control
              onPress={ragdoll.reset}
              style={styles.ragdollReset}
              hitSlop={7}
              accessibilityLabel={t('ragdollReset')}
            >
              <Ionicons name="close" size={21} color={colors.text} />
            </Control>
          </Animated.View>
        )}
      </View>

      {/* The composer rides on top of the keyboard (and follows it during interactive dismiss), like iOS Messages. */}
      <KeyboardStickyView
        style={{ marginBottom: composerBottom }}
        onLayout={e => setComposerHeight(e.nativeEvent.layout.height)}
        offset={{ closed: 0, opened: keyboardOffset }}
      >
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: -composerBottom }]}>
          <EdgeShade depth={composerBottom + composerHeight} edge="composer" />
        </View>
        {(notice || voice.state !== 'idle') && (
          <Text style={styles.notice}>
            {voice.state === 'recording' ? t('listening') : voice.state === 'transcribing' ? t('transcribing') : notice}
          </Text>
        )}
        <ChatInput
          ref={inputRef}
          value={input}
          onChangeText={setInput}
          onFocus={openChat}
          onInsert={(question) => {
            openChat();
            setInput(draft => (draft ? draft + '\n' + question : question).slice(0, 1500));
            inputRef.current?.focus();
          }}
          onSend={() => void send(input)}
          onMic={async () => {
            if (voice.state === 'idle' && !(await ensureAIConsent(lang))) return;
            // A voice question becomes a chat question, so it needs a free question (or Premium) left.
            if (voice.state === 'idle' && questionsLeft(todayKey()) <= 0) {
              router.push('/paywall');
              return;
            }
            openChat();
            voice.toggle();
          }}
          voiceState={voice.state}
          busy={streaming}
        />
      </KeyboardStickyView>
    </View>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    journey: { position: 'absolute', top: 0, right: 14, left: 14, flexDirection: 'row', gap: 10, alignItems: 'center' },
    gamepad: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    heroTop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 24 },
    heroBottom: { flex: 1, justifyContent: 'flex-start', alignItems: 'center', paddingHorizontal: 24 },
    ragdollBar: { position: 'absolute', flexDirection: 'row', left: 14, right: 14, top: 2, alignItems: 'center', gap: 10 },
    hint: { flex: 1, backgroundColor: colors.surface, paddingVertical: 9, paddingHorizontal: 11, borderRadius: 24 },
    ragdollHint: { color: colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' },
    scoreRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 8 },
    combo: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: colors.primary },
    multiplier: { color: colors.primaryText, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
    record: { color: colors.muted, fontSize: 12, marginTop: 3, textAlign: 'center', fontVariant: ['tabular-nums'] },
    ragdollReset: { width: 42, height: 42, justifyContent: 'center', alignItems: 'center', borderRadius: 22 },
    bubble: { backgroundColor: colors.surface, borderRadius: 24, paddingHorizontal: 21, paddingVertical: 15, maxWidth: 305, marginBottom: 19 },
    bubbleText: { color: colors.text, fontSize: 16, lineHeight: 22, textAlign: 'center', fontWeight: '600' },
    compactBubble: { paddingVertical: 9, paddingHorizontal: 12, maxWidth: 340, marginBottom: 15 },
    compactText: { fontSize: 14, lineHeight: 18 },
    below: { alignItems: 'center', marginTop: 13, gap: 10, width: '100%' },
    satietyRow: {
      backgroundColor: colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderRadius: 22,
      paddingVertical: 8,
      paddingHorizontal: 13,
    },
    satietyTrack: { flexDirection: 'row', gap: 2 },
    segment: { width: 16, height: 10, overflow: 'hidden', borderRadius: 3, backgroundColor: colors.borderStrong },
    satietyFill: { height: '100%' },
    satietyText: { color: colors.text, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
    preview: { color: colors.text, fontSize: 11, fontWeight: '700' },
    chatWash: { ...StyleSheet.absoluteFill, backgroundColor: colors.veil },
    chatHeader: { position: 'absolute', top: 0, left: 0, right: 0, height: CHAT_HEADER, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 16 },
    notice: { color: colors.text, fontSize: 12, textAlign: 'center', paddingHorizontal: 24, paddingTop: 4 },
  }),
);
