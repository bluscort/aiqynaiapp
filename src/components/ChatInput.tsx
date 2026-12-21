import { Glass, GlassPressable } from '@/components/Glass';
import { Ionicons } from '@expo/vector-icons';
import { forwardRef } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import type { VoiceState } from '@/hooks/useVoiceInput';
import { useT } from '@/i18n';
import { isAIConfigured } from '@/lib/ai';
import { themed, useColors } from '@/theme';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onFocus: () => void;
  onSend: () => void;
  onMic: () => void;
  voiceState: VoiceState;
  busy: boolean;
}

export const ChatInput = forwardRef<TextInputInstance, Props>(function ChatInput(
  { value, onChangeText, onFocus, onSend, onMic, voiceState, busy },
  ref,
) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const canSend = value.trim().length > 0 && !busy;

  return (
    <View style={styles.wrap}>
      <Glass style={styles.bar}>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          placeholder={t('inputPlaceholder')}
          placeholderTextColor={c.faint}
          style={styles.input}
          multiline
          maxLength={1500}
          selectionColor={c.accent}
        />
        {/* Voice input needs the transcription endpoint; hide the mic entirely in demo mode. */}
        {isAIConfigured && (
          <GlassPressable
            onPress={onMic}
            hitSlop={8}
            disabled={voiceState === 'transcribing' || busy}
            style={[styles.iconBtn, voiceState === 'recording' && styles.recording]}
            accessibilityRole="button"
            accessibilityLabel="Voice input"
          >
            {voiceState === 'transcribing' ? (
              <ActivityIndicator size="small" color={c.text} />
            ) : (
              <Ionicons name={voiceState === 'recording' ? 'stop' : 'mic-outline'} size={20} color={c.text} />
            )}
          </GlassPressable>
        )}
        <GlassPressable
          tone="primary"
          onPress={onSend}
          disabled={!canSend}
          style={[styles.send, !canSend && styles.sendDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Send"
        >
          {busy ? (
            <ActivityIndicator size="small" color={c.primaryText} />
          ) : (
            <Ionicons name="arrow-up" size={19} color={c.primaryText} />
          )}
        </GlassPressable>
      </Glass>
    </View>
  );
});

const useStyles = themed((c) =>
  StyleSheet.create({
    wrap: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 6 },
    bar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 6,
      borderRadius: 26,
      paddingLeft: 18,
      paddingRight: 7,
      paddingVertical: 7,
    },
    input: {
      flex: 1,
      color: c.text,
      fontSize: 16,
      lineHeight: 21,
      minHeight: 36,
      maxHeight: 130,
      paddingTop: 8,
      paddingBottom: 8,
    },
    iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    recording: { backgroundColor: c.wrong.bg, borderWidth: 2, borderColor: c.red },
    send: {
      width: 32,
      height: 32,
      borderRadius: 16,
      marginBottom: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendDisabled: { opacity: 0.65 },
  }),
);
