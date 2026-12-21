import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/Avatar';
import { Ring } from '@/components/story/Ring';
import { QuestButton } from '@/components/story/QuestButton';
import { BATTLE_MS, planRound, startDuel, stepDuel, type Duel } from '@/lib/duel';
import { Card, PrimaryButton, Segmented } from '@/components/ui';
import type { Question } from '@/data/questions';
import { useLang, useT, type StringKey } from '@/i18n';
import { initials } from '@/lib/format';
import { fetchBoard, isBoardAvailable, leaveBoard, reportRow, syncBoard, type Board, type BoardRow } from '@/lib/leaderboard';
import { buildBattleQuiz } from '@/lib/quiz';
import { useUserStore, type DuelOutcome } from '@/store/userStore';
import { radius, themed, useColors } from '@/theme';

function Battle({ onPlayingChange }: { onPlayingChange: (playing: boolean) => void }) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const lang = useLang();
  const combo = useUserStore((s) => s.combo);
  const arena = useUserStore((s) => s.arena);
  const recordDuel = useUserStore((s) => s.recordDuel);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [duel, setDuel] = useState<Duel | null>(null);
  const recorded = useRef(false);
  const playing = !!duel && !duel.finished;

  useEffect(() => onPlayingChange(playing), [playing, onPlayingChange]);
  useEffect(() => {
    if (!playing) return;
    const clock = setInterval(() => {
      const now = Date.now();
      setDuel((current) => current && stepDuel(current, now));
    }, 60);
    return () => clearInterval(clock);
  }, [playing]);

  const outcome: DuelOutcome | null = !duel?.finished ? null
    : duel.scores.user > duel.scores.bot ? 'win' : duel.scores.user < duel.scores.bot ? 'lose' : 'draw';
  useEffect(() => {
    if (!duel || !outcome || recorded.current) return;
    recorded.current = true;
    recordDuel(outcome, duel.userWins.map((i) => questions[i]!.subject));
    void Haptics.notificationAsync(outcome === 'win' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  }, [duel, outcome, questions, recordDuel]);

  const winner = duel?.round.winner;
  useEffect(() => {
    if (!winner) return;
    const id = setTimeout(() => {
      void Haptics.impactAsync(winner === 'user' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    }, 265);
    return () => clearTimeout(id);
  }, [winner]);

  const start = () => {
    const qs = buildBattleQuiz(combo);
    recorded.current = false;
    setQuestions(qs);
    setDuel(startDuel(qs.map((q) => planRound(q.answer, q[lang].options.length, q[lang].q.length)), Date.now()));
  };

  if (!duel || outcome) {
    const title: Record<DuelOutcome, StringKey> = { win: 'win', lose: 'lose', draw: 'draw' };
    const reward: Record<DuelOutcome, StringKey> = { win: 'winSub', lose: 'loseSub', draw: 'drawSub' };
    return (
      <ScrollView contentContainerStyle={styles.lobby} showsVerticalScrollIndicator={false}>
        <Animated.View entering={ZoomIn.duration(300)} style={styles.lobbyIntro}>
          <Ionicons name={outcome ? 'trophy' : 'flash'} color={c.accent} size={30} />
          <Text style={styles.lobbyTitle}>{t(outcome ? title[outcome] : 'battleTitle')}</Text>
          {duel && <Text style={styles.resultScore}>{duel.scores.user} : {duel.scores.bot}</Text>}
          <Text style={styles.lobbyText}>{t(outcome ? reward[outcome] : 'battleRules')}</Text>
        </Animated.View>
        <Ring lobby />
        <View style={styles.lobbyActions}>
          {!outcome && <Text style={styles.lobbyReward}>{t('battleRewards')}</Text>}
          <QuestButton fight label={t(outcome ? 'playAgain' : 'startBattle')} onPress={start} />
          <Text style={styles.record}>{t('record', { w: arena.wins, l: arena.losses, d: arena.draws })}</Text>
        </View>
      </ScrollView>
    );
  }

  const { index, selected, botAnswered, revealUntil } = duel.round;
  const q = questions[index]!;
  const plan = duel.plans[index]!;
  const text = q[lang];
  const remainingMs = Math.max(0, duel.deadline - duel.now);
  const revealed = !!revealUntil;
  const answer = (choice: number) => {
    const now = Date.now();
    setDuel((current) => current && stepDuel(current, now, { index, choice }));
    void Haptics.selectionAsync();
  };
  const status = revealed
    ? t(winner === 'user' ? 'yourHit' : winner === 'bot' ? 'botHit' : 'bothMiss')
    : t(botAnswered ? 'botMiss' : selected !== null ? 'yourMiss' : 'botThinking');

  return (
    <View style={styles.play}>
      <View style={styles.scoreboard}>
        <View style={[styles.side, styles.player]}>
          <Text style={styles.sideLabel} numberOfLines={1}>{t('you')}</Text>
          <Text style={styles.sideScore}>{duel.scores.user}</Text>
        </View>
        <View style={styles.timer}>
          <Text style={[styles.timerText, remainingMs < 10000 && { color: c.red }]}>{Math.ceil(remainingMs / 1000)}</Text>
        </View>
        <View style={[styles.side, styles.rival]}>
          <Text style={styles.sideScore}>{duel.scores.bot}</Text>
          <Text style={styles.sideLabel} numberOfLines={1}>{t('bot')}</Text>
        </View>
      </View>
      <View style={styles.timeTrack}>
        <View style={[styles.timeFill, { width: `${remainingMs / BATTLE_MS * 100}%` }]} />
      </View>
      <ScrollView key={index} contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>
        <Text style={styles.meta}>{t('questionShort', { i: index + 1, n: questions.length })}</Text>
        <Animated.View entering={FadeIn.duration(150)} style={styles.questionCard}>
          <Text style={styles.questionText}>{text.q}</Text>
        </Animated.View>
        <View style={styles.tiles}>
          {text.options.map((option, i) => {
            const tile = c.answers[i % c.answers.length]!;
            const correct = revealed && i === q.answer;
            const wrong = selected === i && i !== q.answer;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                disabled={selected !== null || revealed}
                onPress={() => answer(i)}
                style={({ pressed }) => [
                  styles.tile, pressed && styles.tilePressed, correct && styles.tileCorrect,
                  wrong && styles.tileWrong, revealed && !correct && !wrong && { opacity: 0.52 },
                ]}
              >
                <View style={styles.tileHeader}>
                  <View style={[styles.tileBadge, { backgroundColor: tile.bg, borderColor: tile.border }]}>
                    <Text style={[styles.tileBadgeText, { color: tile.ink }]}>{tile.letter}</Text>
                  </View>
                  {botAnswered && i === plan.botChoice && <Text style={styles.botMark}>AI</Text>}
                  {(correct || wrong) && <Text style={[styles.tileMark, { color: correct ? c.green : c.red }]}>{correct ? '✓' : '✗'}</Text>}
                </View>
                <Text style={styles.tileText}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <Text accessibilityLiveRegion="polite" style={styles.botStatus}>{status}</Text>
      <Ring winner={winner} />
    </View>
  );
}

// ── Leaderboard ─────────────────────────────────────────────────────────

/** Real leaderboard: students who opted in, ranked by XP (supabase/functions/leaderboard). */
function League() {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const joined = useUserStore((s) => s.boardJoined);
  const hiddenRows = useUserStore((s) => s.hiddenRows);
  const xp = useUserStore((s) => s.xp);
  const [board, setBoard] = useState<Board | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      // Joined students push their current name / XP first, so their row is up to date.
      if (useUserStore.getState().boardJoined) {
        const r = await syncBoard();
        if (r === 'name_rejected') setNotice(t('boardNameRejected'));
      }
      setBoard(await fetchBoard());
      setState('ready');
    } catch {
      setState((prev) => (prev === 'ready' ? prev : 'error'));
    }
  }, [t]);

  useEffect(() => {
    if (isBoardAvailable) void load();
  }, [load, xp]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const join = async () => {
    setBusy(true);
    setNotice(null);
    const r = await syncBoard();
    if (r === 'name_rejected') setNotice(t('boardNameRejected'));
    else if (r === 'failed') setNotice(t('boardError'));
    await load();
    setBusy(false);
  };

  const leave = () =>
    Alert.alert(t('boardLeave'), t('boardLeaveText'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('boardLeave'),
        style: 'destructive',
        onPress: async () => {
          await leaveBoard();
          await load();
        },
      },
    ]);

  const report = (row: BoardRow) =>
    Alert.alert(t('boardReportTitle'), t('boardReportText', { name: row.name }), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('boardReport'), style: 'destructive', onPress: () => void reportRow(row.publicId) },
    ]);

  if (!isBoardAvailable) {
    return <Text style={styles.boardEmpty}>{t('boardUnavailable')}</Text>;
  }

  const myId = board?.me?.publicId;
  const rows = (board?.top ?? []).filter((r) => r.publicId === myId || !hiddenRows.includes(r.publicId));
  const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank));
  const meInTop = rows.some((r) => r.publicId === myId);

  return (
    <ScrollView
      contentContainerStyle={styles.league}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    >
      {!joined && (
        <Card style={styles.joinCard}>
          <Text style={styles.joinTitle}>{t('boardJoinTitle')}</Text>
          <Text style={styles.joinText}>{t('boardJoinText')}</Text>
          <PrimaryButton label={busy ? '…' : t('boardJoin')} onPress={() => void join()} disabled={busy} />
        </Card>
      )}
      {!!notice && <Text style={styles.boardNotice}>{notice}</Text>}

      {state === 'loading' && <ActivityIndicator style={styles.boardSpinner} color={c.muted} />}
      {state === 'error' && (
        <View style={styles.boardCenter}>
          <Text style={styles.boardEmpty}>{t('boardError')}</Text>
          <PrimaryButton label={t('boardRetry')} tone="ghost" onPress={() => void refresh()} />
        </View>
      )}

      {state === 'ready' && rows.length === 0 && <Text style={styles.boardEmpty}>{t('boardEmpty')}</Text>}

      {state === 'ready' && rows.length > 0 && (
        <Card style={styles.listCard}>
          {rows.map((r, i) => {
            const me = r.publicId === myId;
            return (
              <View key={r.publicId} style={[styles.listRow, me && styles.meRow]}>
                <Text style={styles.rank}>{medal(i + 1)}</Text>
                {me ? (
                  <Avatar size={32} />
                ) : (
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(r.name)}</Text>
                  </View>
                )}
                <View style={styles.flex}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {r.name}
                    {me ? ` · ${t('you')}` : ''}
                  </Text>
                  <Text style={styles.rowSub}>Lvl {r.level}</Text>
                </View>
                <Text style={styles.rowXp}>{r.xp.toLocaleString('ru-RU')} XP</Text>
                {!me && (
                  <Pressable onPress={() => report(r)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('boardReport')}>
                    <Ionicons name="flag-outline" size={16} color={c.faint} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </Card>
      )}

      {state === 'ready' && joined && board?.me?.rank != null && (
        <Text style={styles.boardMe}>
          {t('boardMe', { rank: board.me.rank, total: board.total })}
          {!meInTop ? ` · ${board.me.xp.toLocaleString('ru-RU')} XP` : ''}
        </Text>
      )}
      {joined && (
        <Pressable onPress={leave} style={styles.boardLeave} accessibilityRole="button">
          <Text style={styles.boardLeaveText}>{t('boardLeave')}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

// ── Screen ──────────────────────────────────────────────────────────────

export function ArenaScreen({
  onBattleChange,
  initialSegment,
}: {
  onBattleChange: (playing: boolean) => void;
  /** Screenshot mode only: open on the leaderboard. */
  initialSegment?: 'battle' | 'league';
}) {
  const t = useT();
  const c = useColors();
  const styles = useStyles();
  const [segment, setSegment] = useState<'battle' | 'league'>(initialSegment ?? 'battle');
  useEffect(() => {
    if (initialSegment) setSegment(initialSegment);
  }, [initialSegment]);
  const [playing, setPlaying] = useState(false);

  const handlePlaying = useCallback(
    (p: boolean) => {
      setPlaying(p);
      onBattleChange(p);
    },
    [onBattleChange],
  );

  return (
    <View style={styles.flex}>
      {!playing && (
        <View style={styles.segment}>
          <Segmented
            value={segment}
            onChange={setSegment}
            options={[
              { value: 'battle', label: t('segBattle') },
              { value: 'league', label: t('segLeague') },
            ]}
          />
        </View>
      )}
      {segment === 'battle' ? <Battle onPlayingChange={handlePlaying} /> : <League />}
    </View>
  );
}

const useStyles = themed((c) => StyleSheet.create({
  flex: { flex: 1 },
  segment: { paddingHorizontal: 16, paddingTop: 8, backgroundColor: c.bg, paddingBottom: 10 },
  lobby: { flexGrow: 1, backgroundColor: c.bg },
  lobbyIntro: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, gap: 7 },
  lobbyTitle: { color: c.text, fontSize: 27, fontWeight: '900', textAlign: 'center' },
  lobbyText: { color: c.text, fontSize: 15, fontWeight: '600', textAlign: 'center', lineHeight: 21, maxWidth: 340 },
  lobbyActions: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 17, gap: 10, backgroundColor: c.bg, borderTopWidth: 2, borderColor: c.borderStrong },
  lobbyReward: { color: c.green, fontSize: 15, fontWeight: '800' },
  record: { color: c.borderStrong, fontSize: 13, textAlign: 'center', fontWeight: '600' },
  resultScore: { color: c.text, fontSize: 32, fontWeight: '900', fontVariant: ['tabular-nums'] },
  play: { flex: 1, backgroundColor: c.bg },
  scoreboard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 8, gap: 7, backgroundColor: c.bg },
  side: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderColor: c.borderStrong, borderWidth: 2, borderBottomWidth: 4, borderRadius: 17, paddingHorizontal: 13, height: 45 },
  player: { backgroundColor: c.surface },
  rival: { backgroundColor: c.surface2 },
  sideLabel: { color: c.text, fontSize: 14, fontWeight: '800', flexShrink: 1 },
  sideScore: { color: c.text, fontSize: 23, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timer: { width: 52, height: 52, borderRadius: 28, borderWidth: 2, borderColor: c.borderStrong, borderBottomWidth: 4, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' },
  timerText: { color: c.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timeTrack: { height: 7, backgroundColor: c.surface, borderColor: c.borderStrong, borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  timeFill: { height: '100%', backgroundColor: c.green },
  sheet: { paddingHorizontal: 15, paddingVertical: 10, gap: 9, flexGrow: 1 },
  meta: { color: c.borderStrong, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  questionCard: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 2, borderColor: c.borderStrong, borderBottomWidth: 4, minHeight: 75, justifyContent: 'center', flexGrow: 1 },
  questionText: { color: c.text, fontSize: 17, lineHeight: 23, fontWeight: '700', textAlign: 'center' },
  botStatus: { color: c.text, fontSize: 14, fontWeight: '800', textAlign: 'center', paddingHorizontal: 12, paddingVertical: 9 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, flexGrow: 2, alignContent: 'stretch' },
  tile: { width: '46%', flexGrow: 1, minHeight: 76, borderRadius: radius.md, padding: 10, gap: 5, justifyContent: 'center', backgroundColor: c.surface, borderWidth: 2, borderColor: c.borderStrong, borderBottomWidth: 4 },
  tilePressed: { backgroundColor: c.surface2, transform: [{ translateY: 2 }] },
  tileCorrect: { borderColor: c.correct.border, backgroundColor: c.correct.bg },
  tileWrong: { borderColor: c.wrong.border, backgroundColor: c.wrong.bg },
  tileHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileBadge: { width: 25, height: 25, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tileBadgeText: { fontSize: 13, fontWeight: '800' },
  tileText: { color: c.text, fontSize: 15, fontWeight: '700' },
  tileMark: { marginLeft: 'auto', fontSize: 18, fontWeight: '900' },
  botMark: { backgroundColor: c.primary, borderRadius: 6, color: c.primaryText, paddingHorizontal: 5, paddingVertical: 2, fontSize: 11, fontWeight: '900' },
  league: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  joinCard: { gap: 8, marginBottom: 12 },
  joinTitle: { color: c.text, fontSize: 17, fontWeight: '800' },
  joinText: { color: c.muted, fontSize: 14, lineHeight: 20, marginBottom: 4 },
  boardNotice: { color: c.accent, fontSize: 13, lineHeight: 18, textAlign: 'center', marginBottom: 10 },
  boardSpinner: { marginTop: 32 },
  boardCenter: { alignItems: 'center', gap: 12, marginTop: 24 },
  boardEmpty: { color: c.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 24, paddingHorizontal: 24 },
  boardMe: { color: c.text, fontSize: 14, fontWeight: '700', textAlign: 'center', marginTop: 12 },
  boardLeave: { alignSelf: 'center', paddingVertical: 12, marginTop: 4 },
  boardLeaveText: { color: c.faint, fontSize: 13, fontWeight: '600' },
  listCard: { paddingVertical: 6, paddingHorizontal: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 6, borderRadius: radius.sm },
  meRow: { backgroundColor: c.correct.bg },
  rank: { width: 26, textAlign: 'center', color: c.muted, fontSize: 14, fontWeight: '800' },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: c.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: c.text, fontSize: 12, fontWeight: '800' },
  rowName: { color: c.text, fontSize: 14, fontWeight: '700' },
  rowSub: { color: c.faint, fontSize: 12 },
  rowXp: { color: c.text, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  gap: { color: c.faint, textAlign: 'center' },
}));
