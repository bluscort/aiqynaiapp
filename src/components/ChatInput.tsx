import { Glass } from '@/components/Glass';
import { IconButton } from '@/components/Control';
import { Ionicons } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { VoiceState } from '@/hooks/useVoiceInput';
import { useT } from '@/i18n';
import { isAIConfigured } from '@/lib/ai';
import { themed, useColors } from '@/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onFocus: () => void;
  onInsert: (text: string) => void;
  onSend: () => void;
  onMic: () => void;
  voiceState: VoiceState;
  busy: boolean;
}

export const ChatInput = forwardRef<TextInputInstance, Props>(function ChatInput(
  { value, onChangeText, onFocus, onInsert, onSend, onMic, voiceState, busy },
  ref,
) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [showQuestions, setShowQuestions] = useState(false);
  const recording = voiceState === 'recording';
  const waiting = busy || voiceState === 'transcribing';
  const hasText = !!value.trim();
  const voiceAction = recording || (isAIConfigured && !hasText);

  return (
    <View style={styles.wrap}>
      <Glass tone="floating" style={[styles.bar, !value && styles.centered]}>
        <Pressable
          accessibilityLabel={t('questionIdeas')}
          accessibilityRole="button"
          disabled={recording || waiting}
          style={({ pressed }) => [styles.action, (pressed || recording || waiting) && styles.dim]}
          onPress={() => {
            Keyboard.dismiss();
            setShowQuestions(true);
          }}
        >
          <Ionicons name="add" size={28} color={c.text} />
        </Pressable>
        <View style={styles.field}>
          <TextInput
            ref={ref}
            value={value}
            onChangeText={onChangeText}
            onFocus={onFocus}
            accessibilityLabel={t('inputPlaceholder')}
            style={styles.input}
            multiline
            maxLength={1500}
            selectionColor={c.accent}
            editable={voiceState === 'idle'}
          />
          {!value && (
            <View style={styles.placeholder} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text style={styles.hint} numberOfLines={1} adjustsFontSizeToFit>{t('inputPlaceholder')}</Text>
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(recording ? 'stopRecording' : voiceAction ? 'recordQuestion' : 'sendMessage')}
          onPress={voiceAction ? onMic : onSend}
          disabled={waiting || (!voiceAction && !hasText)}
          style={({ pressed }) => [styles.action, (pressed || (!voiceAction && !hasText)) && styles.dim]}
        >
          {waiting ? (
            <ActivityIndicator size="small" color={c.text} />
          ) : voiceAction ? (
            <Ionicons name={recording ? 'stop-circle' : 'mic-outline'} size={recording ? 30 : 24} color={recording ? c.red : c.text} />
          ) : (
            <Glass tone="primary" style={styles.send}>
              <Ionicons name="arrow-up" size={20} color={c.actionText} />
            </Glass>
          )}
        </Pressable>
      </Glass>
      <Modal transparent visible={showQuestions} animationType="fade" onRequestClose={() => setShowQuestions(false)}>
        <View style={[styles.overlay, { paddingBottom: Math.max(16, insets.bottom) }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowQuestions(false)} accessible={false} />
          <View style={styles.menu}>
            <View style={styles.menuHeader}>
              <Text style={styles.title}>{t('questionIdeas')}</Text>
              <IconButton icon="close" label={t('close')} onPress={() => setShowQuestions(false)} />
            </View>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled">
              {(['sugg1', 'sugg2', 'sugg3', 'sugg4'] as const).map(key => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.option, pressed && styles.dim]}
                  onPress={() => {
                    setShowQuestions(false);
                    onInsert(t(key));
                  }}
                >
                  <Text style={styles.question}>{t(key)}</Text>
                  <Ionicons name="return-up-forward-outline" size={18} color={c.muted} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
});

const useStyles = themed((c) => StyleSheet.create({
  wrap: { paddingHorizontal: '5.5%', paddingTop: 8 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', borderRadius: 25, paddingHorizontal: 2, paddingVertical: 2 },
  centered: { alignItems: 'center' },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
  field: { flex: 1 },
  input: {
    color: c.text, fontSize: 17, lineHeight: 22,
    minHeight: 44, maxHeight: 130, paddingVertical: 11, paddingHorizontal: 4,
  },
  placeholder: { ...StyleSheet.absoluteFill, paddingHorizontal: 9, justifyContent: 'center' },
  hint: { fontSize: 17, color: c.faint, textAlign: 'center' },
  send: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 14, backgroundColor: c.overlay },
  menu: { backgroundColor: c.surface, maxHeight: '80%', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 30 },
  menuHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, paddingTop: 4 },
  title: { flex: 1, fontWeight: '700', color: c.text, fontSize: 18 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  question: { color: c.text, flex: 1, fontSize: 16, lineHeight: 22 },
}));
