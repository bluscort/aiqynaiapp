import { Glass, GlassPressable } from '@/components/Glass';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChatInput } from '@/components/ChatInput';
import { ChatThread, type ChatMessage } from '@/components/ChatThread';
import { Izyumchik } from '@/components/izyumchik';
import { QuestButton } from '@/components/story/QuestButton';
import { Landscape } from '@/components/story/Landscape';
import { JourneyMap } from '@/components/story/JourneyMap';
import type { Journey } from '@/lib/progression';
import { Ionicons } from '@expo/vector-icons';
import { getCombo } from '@/data/combos';
import { resolveTarget } from '@/data/target';
import { useMascot } from '@/hooks/useMascot';
import { useRagdoll } from '@/hooks/useRagdoll';
import { useVoiceInput, type VoiceError } from '@/hooks/useVoiceInput';
import { useLang, useT, type StringKey } from '@/i18n';
import { isAIConfigured, isAbortError, streamChat, type ChatTurn } from '@/lib/ai';
import { ensureAIConsent } from '@/lib/consent';
import { todayKey } from '@/lib/date';
import { FREE_DAILY_QUESTIONS, questionsLeft } from '@/lib/subscription';
import { universityFacts } from '@/lib/uniKnowledge';
import type { Mood } from '@/lib/mascot';
import { useUserStore } from '@/store/userStore';
import { themed, useColors } from '@/theme';


/** Vertical centre of the floating mascot head in chat mode. */
const HEAD_CENTER_Y = 30;
const CHAT_TOP_INSET = 64;
/** Space between the top of the keyboard and the message field. */
const KEYBOARD_GAP = 10;
const MOOD_CYCLE: (Mood | null)[] = ['happy', 'hungry', 'critical', null];

let msgSeq = 0;
const newId = () => `m${Date.now().toString(36)}${(msgSeq++).toString(36)}`;

export function HomeScreen({
  journey,
  onSwipeLockChange,
  onGrab,
  autoAsk,
  autoFocus,
}: {
  journey: Journey;
  onSwipeLockChange: (locked: boolean, chat: boolean) => void;
  onGrab: (held: boolean) => void;
  autoAsk?: string;
  /** Screenshot mode: open the keyboard after the auto question. */
  autoFocus?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const mascot = useMascot();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const available = height - insets.top - insets.bottom;
  const compact = available < 700;
  const mascotSize = Math.min(196, Math.round(width * 0.47), Math.max(118, available - 490));
  const colors = useColors();
  const styles = useStyles();
  // While chatting, the only thing below the composer is the home-indicator spacer (see app/index.tsx);
  // the keyboard covers it, so lift the composer by keyboard height minus that spacer, plus a small gap.
  const keyboardOffset = insets.bottom - KEYBOARD_GAP;
  const name = useUserStore((s) => s.name);
  const grade = useUserStore((s) => s.grade);
  const uni = resolveTarget(useUserStore((s) => s.targetUniId), lang);
  const combo = getCombo(useUserStore((s) => s.combo));
  const lastFedDate = useUserStore((s) => s.lastFedDate);
  const moodPreview = useUserStore((s) => s.moodPreview);
  const setMoodPreview = useUserStore((s) => s.setMoodPreview);

  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<TextInputInstance>(null);

  const chatProgress = useSharedValue(0);
  const ragdollProgress = useSharedValue(0);
  const ragdoll = useRagdoll(mascotSize);

  useEffect(() => {
    chatProgress.value = withTiming(chatOpen ? 1 : 0, { duration: 460, easing: Easing.out(Easing.cubic) });
  }, [chatOpen, chatProgress]);

  useEffect(() => {
    ragdollProgress.value = withTiming(ragdoll.active ? 1 : 0, { duration: 300 });
  }, [ragdoll.active, ragdollProgress]);

  // Horizontal swipes must drag the mascot / scroll the chat, not flip pages.
  useEffect(() => onSwipeLockChange(chatOpen || ragdoll.active, chatOpen), [chatOpen, ragdoll.active, onSwipeLockChange]);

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
          onToken: (token) =>
            setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: m.text + token } : m))),
        });
      } catch (e) {
        if (!isAbortError(e)) {
          setMessages((prev) =>
            prev.map((m) => (m.id === botId ? { ...m, text: m.text || t('chatError'), error: !m.text } : m)),
          );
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
      const key: Record<VoiceError, StringKey> = { unavailable: 'voiceUnavailable', denied: 'voiceDenied', failed: 'voiceFailed' };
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

  const cycleMoodPreview = () => {
    const i = MOOD_CYCLE.indexOf(moodPreview);
    setMoodPreview(MOOD_CYCLE[(i + 1) % MOOD_CYCLE.length] ?? null);
  };

  // ── Animations ─────────────────────────────────────────────────────────
  const { x: ragX, y: ragY, spin, squash, squashVertical, stageH } = ragdoll;
  const mascotStyle = useAnimatedStyle(() => {
    // The mascot rests at the stage centre; in chat mode it floats up into a small head.
    const chatScale = interpolate(chatProgress.value, [0, 1], [1, 55 / mascotSize]);
    const s = squash.value;
    const vertical = squashVertical.value === 1;
    return {
      transform: [
        { translateX: ragX.value },
        { translateY: ragY.value + chatProgress.value * (HEAD_CENTER_Y - stageH.value / 2) },
        { scaleX: chatScale * (vertical ? 1 + s * 0.6 : 1 - s) },
        { scaleY: chatScale * (vertical ? 1 - s : 1 + s * 0.6) },
        { rotate: `${spin.value}rad` },
      ],
    };
  });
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
    opacity: interpolate(chatProgress.value, [0.2, 1], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - chatProgress.value) * 60 }],
  }));

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <View style={styles.flex} onLayout={ragdoll.onStageLayout}>
        <Landscape id={journey.current.id} stage={journey.stage} />
        {heroInteractive && (
          <View style={styles.journey} pointerEvents="box-none">
            <JourneyMap journey={journey} />
          </View>
        )}
        <Animated.View style={[StyleSheet.absoluteFill, chatLayer]} pointerEvents={chatOpen ? 'auto' : 'none'}>
          <View style={styles.chatWash} pointerEvents="none" />
          <ChatThread
            messages={messages}
            topInset={CHAT_TOP_INSET}
            keyboardOffset={keyboardOffset}
            onSuggestion={(s) => void send(s)}
          />
          {/* Messages scroll under a solid band, like the header in iOS Messages, so they never collide with the mascot head. */}
          <View style={[styles.chatHeader, { backgroundColor: colors.bg }]} pointerEvents="none" />
          <GlassPressable onPress={closeChat} accessibilityRole="button" accessibilityLabel={t('endDialog')} hitSlop={8} style={styles.closeBtn}>
            <Ionicons name="close" size={23} color={colors.text} />
          </GlassPressable>
        </Animated.View>

        {/* Equal flexible space above and below the mascot slot keeps the mascot exactly centred. */}
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={styles.heroTop} pointerEvents="box-none">
            <Animated.View style={heroFade} pointerEvents={heroInteractive ? 'auto' : 'none'}>
              <Glass style={[styles.bubble, compact && styles.compactBubble]}><Text style={[styles.bubbleText, compact && styles.compactText]}>{bubble}</Text>
              </Glass>
            </Animated.View>
          </View>
          <View style={{ height: mascotSize }} pointerEvents="none" />
          <View style={styles.heroBottom} pointerEvents="box-none">
            <Animated.View style={[styles.below, heroFade]} pointerEvents={heroInteractive ? 'auto' : 'none'}>
              <Glass style={styles.satietyRow}>
                <Ionicons name="heart-outline" color={colors.accent} size={17} />
                <View style={styles.satietyTrack}>
                  {[0, 20, 40, 60, 80].map((start) => (
                    <View key={start} style={styles.segment}>
                      <View style={[styles.satietyFill, {
                        width: `${Math.max(0, Math.min(100, (mascot.satiety - start) * 5))}%`,
                        backgroundColor: colors.accent,
                      }]} />
                    </View>
                  ))}
                </View>
                <Text style={styles.satietyText}>{t('satiety', { n: mascot.satiety })}</Text>
              </Glass>
              <QuestButton label={cta} onPress={() => router.push('/daily-quiz')} />
              {__DEV__ && moodPreview && <Text style={styles.preview}>preview: {moodPreview}</Text>}
            </Animated.View>
          </View>
        </View>

        {/* The mascot lives in its own full-stage layer so it can be thrown anywhere and still receive touches. */}
        <View style={styles.mascotLayer} pointerEvents="box-none">
          <Animated.View
            style={mascotStyle}
            {...(!chatOpen && ragdoll.panHandlers)}
            onTouchStart={() => onGrab(true)}
            onTouchEnd={() => onGrab(false)}
            onTouchCancel={() => onGrab(false)}
          >
            <Izyumchik
              mood={mascot.mood}
              size={mascotSize}
              thinking={streaming}
              tumbling={ragdoll.active}
              joints={ragdoll.joints}
              chatProgress={chatProgress}
              onPress={chatOpen ? undefined : ragdoll.registerTap}
              onLongPress={__DEV__ && heroInteractive ? cycleMoodPreview : undefined}
            />
          </Animated.View>
        </View>

        {ragdoll.active && (
          <Animated.View style={[styles.ragdollBar, ragdollBar]} pointerEvents="box-none">
            <Glass style={styles.hint}><Text style={styles.ragdollHint}>{t('ragdollHint')}</Text></Glass>
            <GlassPressable onPress={ragdoll.reset} tone="primary" style={styles.ragdollReset} hitSlop={8} accessibilityRole="button">
              <Text style={styles.endText}>{t('ragdollReset')}</Text>
            </GlassPressable>
          </Animated.View>
        )}
      </View>

      {/* The composer rides on top of the keyboard (and follows it during interactive dismiss), like iOS Messages. */}
      <KeyboardStickyView offset={{ closed: 0, opened: keyboardOffset }}>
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

const useStyles = themed(colors => StyleSheet.create({
  flex: { flex: 1 },
  journey: { position: 'absolute', top: 0, right: 14, left: 14 },
  heroTop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 24 },
  heroBottom: { flex: 1, justifyContent: 'flex-start', alignItems: 'center', paddingHorizontal: 24 },
  mascotLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ragdollBar: { position: 'absolute', left: 0, right: 0, bottom: 10, alignItems: 'center', gap: 8 },
  hint: {paddingVertical: 7,paddingHorizontal:14,borderRadius:18},
  ragdollHint: { color: colors.text, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  ragdollReset: { paddingHorizontal: 18, paddingVertical: 11, borderRadius: 24 },
  bubble: { borderRadius: 24, paddingHorizontal: 21, paddingVertical: 15, maxWidth: 305, marginBottom: 19 },
  bubbleText: { color: colors.text, fontSize: 16, lineHeight: 22, textAlign: 'center', fontWeight: '600' },
  compactBubble: { paddingVertical: 9, paddingHorizontal: 12, maxWidth: 340, marginBottom: 15 },
  compactText: { fontSize: 14, lineHeight: 18 },
  below: { alignItems: 'center', marginTop: 13, gap: 10, width: '100%' },
  satietyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, paddingVertical: 8, paddingHorizontal: 13 },
  satietyTrack: { flexDirection: 'row', gap: 2 },
  segment: { width: 16, height: 10, overflow: 'hidden', borderRadius: 3, backgroundColor: colors.borderStrong },
  satietyFill: { height: '100%' },
  satietyText: { color: colors.text, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  preview: { color: colors.text, fontSize: 11, fontWeight: '700' },
  chatWash: { ...StyleSheet.absoluteFill, backgroundColor: colors.veil },
  chatHeader: { position: 'absolute', top: 0, left: 0, right: 0, height: CHAT_TOP_INSET - 5, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  closeBtn: { position: 'absolute', right: 14, top: 10, padding: 8, borderRadius: 24 },
  endText: { color: colors.primaryText, fontSize: 14, fontWeight: '800' },
  notice: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 24, paddingTop: 4 },
}));
