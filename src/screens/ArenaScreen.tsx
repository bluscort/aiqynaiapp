import { Control } from '@/components/Control';
import { useTabInset } from '@/components/PagerIndicator';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '@/components/Avatar';
import { RewardCount } from '@/components/RewardCount';
import { Ring } from '@/components/story/Ring';
import { QuestButton } from '@/components/story/QuestButton';
import { BATTLE_MS, planRound, startDuel, stepDuel, type Duel, type Fighter } from '@/lib/duel';
import { Card, PrimaryButton, Segmented } from '@/components/ui';
import { useOnlineDuel, duelResult } from '@/hooks/useOnlineDuel';
import type { Question, QuestionText } from '@/data/questions';
import { useLang, useT, type StringKey } from '@/i18n';
import { initials } from '@/lib/format';
import { fetchBoard, isBoardAvailable, leaveBoard, reportRow, syncBoard, type Board, type BoardRow, type OnlineDuel } from '@/lib/leaderboard';
import { buildBattleQuiz } from '@/lib/quiz';
import { weaponFor, type WeaponId } from '@/lib/wardrobe';
import { DUEL_REWARDS, useUserStore, type DuelOutcome } from '@/store/userStore';
import { radius, themed, useColors } from '@/theme';

function Battle({ onPlayingChange }: { onPlayingChange: (playing: boolean) => void }) {
  const tabInset = useTabInset();
  const compact = useWindowDimensions().height < 740;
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
      <ScrollView contentContainerStyle={[styles.lobby, { paddingBottom: tabInset }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={ZoomIn.duration(300)} style={styles.lobbyIntro}>
          {!compact && <Ionicons name={outcome ? 'trophy' : 'flash'} color={c.accent} size={30} />}
          <Text style={styles.lobbyTitle}>{t(outcome ? title[outcome] : 'battleTitle')}</Text>
          {duel && <Text style={styles.resultScore}>{duel.scores.user} : {duel.scores.bot}</Text>}
          <Text style={styles.lobbyText}>{t(outcome ? reward[outcome] : 'battleRules')}</Text>
          {outcome && DUEL_REWARDS[outcome].coins > 0 && (
            <RewardCount kind="stars" earned value={DUEL_REWARDS[outcome].coins} size={16} />
          )}
        </Animated.View>
        <Ring lobby />
        <View style={styles.lobbyActions}>
          {!outcome && <Text style={styles.lobbyReward}>{t('battleRewards')}</Text>}
          <View style={[styles.actions, compact && styles.inlineActions]}>
            <QuestButton fight label={t(outcome ? 'playAgain' : 'startBattle')} onPress={start} />
            <Control style={styles.armory} onPress={() => router.push('/shop?slot=weapons')}>
              <Ionicons name="bag-handle-outline" color={c.text} size={17} />
              <Text style={styles.armoryLabel}>{t('weapons')}</Text>
              {!compact && <Ionicons name="chevron-forward" color={c.muted} size={15} />}
            </Control>
          </View>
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
    <BattleRound index={index} count={questions.length} text={text} correctIndex={q.answer}
      selected={selected} opponentChoice={botAnswered ? plan.botChoice : null}
      revealed={revealed} winner={winner ?? null} remainingMs={remainingMs}
      userScore={duel.scores.user} opponentScore={duel.scores.bot} status={status} answer={answer} />
  );
}

// Both battle modes use the same tiles, scoreboard, hit timing and ring.
function BattleRound({ index, count, text, correctIndex, selected, opponentChoice, revealed,
  winner, remainingMs, userScore, opponentScore, status, answer, opponent, opponentWeapon, disabled }: {
  index: number;
  count: number;
  text: QuestionText;
  correctIndex?: number;
  selected: number | null;
  opponentChoice: number | null;
  revealed: boolean;
  winner: Fighter | null;
  remainingMs: number;
  userScore: number;
  opponentScore: number;
  status: string;
  answer: (i: number) => void;
  opponent?: string;
  opponentWeapon?: WeaponId;
  disabled?: boolean;
}) {
  const styles = useStyles();
  const t = useT();
  const c = useColors();
  const compact = useWindowDimensions().height < 740;
  useEffect(() => {
    if (!winner) return;
    const id = setTimeout(() => {
      void Haptics.impactAsync(winner === 'user' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy);
    }, 265);
    return () => clearTimeout(id);
  }, [winner]);

  return (
    <View style={styles.play}>
      <View style={styles.scoreboard}>
        <View style={styles.side}>
          <Text style={styles.sideLabel} numberOfLines={1}>{t('you')}</Text>
          <Text style={styles.sideScore}>{userScore}</Text>
        </View>
        <View style={styles.timer}>
          <Text style={[styles.timerText, remainingMs < 10000 && { color: c.red }]}>{Math.ceil(remainingMs / 1000)}</Text>
        </View>
        <View style={styles.side}>
          <Text style={styles.sideScore}>{opponentScore}</Text>
          <Text style={styles.sideLabel} numberOfLines={1}>{opponent ?? t('bot')}</Text>
        </View>
      </View>
      <View style={styles.timeTrack}>
        <View style={[styles.timeFill, { width: `${remainingMs / BATTLE_MS * 100}%` }]} />
      </View>
      <ScrollView key={index} contentContainerStyle={[styles.sheet, compact && styles.compactSheet]} showsVerticalScrollIndicator={false}>
        <Text style={styles.meta}>{t('questionShort', { i: index + 1, n: count })}</Text>
        <Animated.View entering={FadeIn.duration(150)} style={[styles.questionCard, compact && styles.compactQuestion]}>
          <Text style={[styles.questionText, compact && styles.compactText]}>{text.q}</Text>
        </Animated.View>
        <View style={styles.tiles}>
          {text.options.map((option, i) => {
            const tile = c.answers[i % c.answers.length]!;
            const correct = revealed && i === correctIndex;
            const wrong = selected === i && i !== correctIndex;
            return (
              <Control
                key={i}
                accessibilityRole="button"
                disabled={disabled || selected !== null || revealed}
                tone={correct ? 'correct' : wrong ? 'wrong' : 'plain'}
                onPress={() => answer(i)}
                style={({ pressed }) => [
                  styles.tile, compact && styles.compactTile, pressed && styles.tilePressed,
                  revealed && !correct && !wrong && { opacity: 0.68 },
                ]}
              >
                <View style={styles.tileHeader}>
                  <View style={[styles.tileBadge, { backgroundColor: tile.bg }]}>
                    <Text style={[styles.tileBadgeText, { color: tile.ink }]}>{tile.letter}</Text>
                  </View>
                  {i === opponentChoice && <Text style={styles.botMark}>{opponent ? initials(opponent) : 'AI'}</Text>}
                  {(correct || wrong) && <Text style={[styles.tileMark, { color: correct ? c.green : c.red }]}>{correct ? '✓' : '✗'}</Text>}
                </View>
                <Text style={styles.tileText}>{option}</Text>
              </Control>
            );
          })}
        </View>
      </ScrollView>
      <Text accessibilityLiveRegion="polite" style={styles.botStatus}>{status}</Text>
      <Ring winner={winner} opponentWeapon={opponentWeapon} />
    </View>
  );
}

type Online = ReturnType<typeof useOnlineDuel>;

function Versus({ match: m, online }: { match: OnlineDuel; online: Online }) {
  const { busy, send, error } = online;
  const t = useT();
  const lang = useLang();
  const styles = useStyles();
  const tabInset = useTabInset();
  const pending = m.state === 'pending';
  const starting = m.state === 'playing';
  const opponentWeapon = weaponFor(m.opponentWeapon);
  if (starting && m.question) {
    const status = m.revealed
      ? t(m.winner === 'user' ? 'yourHit' : m.winner ? 'duelHit' : 'bothMiss')
      : t(m.opponentAnswered ? 'duelMiss' : m.selected !== null ? 'duelWaitTurn' : 'botThinking');
    return (
      <BattleRound index={m.turn} count={5} text={m.question[lang]} correctIndex={m.question.answer}
        selected={m.selected} opponentChoice={m.opponentChoice} revealed={m.revealed}
        winner={m.winner === 'opponent' ? 'bot' : m.winner} remainingMs={m.timeLeft}
        userScore={m.score} opponentScore={m.opponentScore} opponent={m.opponent} opponentWeapon={opponentWeapon}
        status={error ? t('duelOffline') : status} disabled={busy || !m.timeLeft}
        answer={choice => {
          void Haptics.selectionAsync();
          void send({ command: 'answer', id: m.id, turn: m.turn, choice });
        }} />
    );
  }

  const outcome = m.state === 'done' ? duelResult(m) : null;
  const title = outcome ?? (pending ? (m.outgoing ? 'duelWaiting' : 'duelIncoming') :
    starting ? 'duelStart' : m.state === 'expired' ? 'duelExpired' :
      m.state === 'declined' ? 'duelDeclined' : 'duelCancelled');
  const time = Math.max(0, Math.ceil((m.timeLeft - (starting ? BATTLE_MS : 0)) / 1000));
  return (
    <ScrollView contentContainerStyle={[styles.lobby, { paddingBottom: starting ? 0 : tabInset }]}>
      <View style={styles.lobbyIntro}>
        <Text style={styles.meta}>{t('you')}  ·  {m.opponent}</Text>
        <Text style={styles.lobbyTitle}>{t(title)}</Text>
        {(pending || starting) && <Text style={styles.resultScore}>{time}</Text>}
        {outcome && <>
          <Text style={styles.resultScore}>{m.score} : {m.opponentScore}</Text>
          <Text style={styles.lobbyText}>{t(outcome === 'win' ? 'winSub' : outcome === 'lose' ? 'loseSub' : 'drawSub')}</Text>
          {DUEL_REWARDS[outcome].coins > 0 && <RewardCount kind="stars" earned value={DUEL_REWARDS[outcome].coins} size={16} />}
        </>}
        {!!error && <Text style={styles.boardNotice}>{t('duelOffline')}</Text>}
      </View>
      <Ring lobby opponentWeapon={opponentWeapon} />
      <View style={styles.lobbyActions}>
        {(pending || starting) && <Text style={styles.lobbyText}>{t('battleRules')}</Text>}
        {pending && !m.outgoing && (
          <PrimaryButton label={t('duelAccept')} disabled={busy} onPress={() => void send({ command: 'accept', id: m.id })} />
        )}
        {pending && (
          <PrimaryButton tone="ghost" label={t(m.outgoing ? 'cancel' : 'duelDecline')} disabled={busy}
            onPress={() => void send({ command: m.outgoing ? 'cancel' : 'decline', id: m.id })} />
        )}
        {!pending && !starting && (
          <PrimaryButton label={t('segLeague')} disabled={busy} onPress={() => void send({ command: 'dismiss', id: m.id })} />
        )}
      </View>
    </ScrollView>
  );
}

// ── Leaderboard ─────────────────────────────────────────────────────────

/** Real leaderboard: students who opted in, ranked by XP (supabase/functions/leaderboard). */
function League({ online }: { online: Online }) {
  const tabInset = useTabInset();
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
  const canInvite = joined && myId && !board?.me?.hidden;
  const rows = (board?.top ?? []).filter((r) => r.publicId === myId || !hiddenRows.includes(r.publicId));
  const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : String(rank));
  const meInTop = rows.some((r) => r.publicId === myId);

  return (
    <ScrollView
      contentContainerStyle={[styles.league, { paddingBottom: tabInset + 20 }]}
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
      {canInvite && rows.some(r => r.publicId !== myId) && (
        <Text style={styles.boardNotice}>{t('duelInfo')}</Text>
      )}
      {online.error && (
        <Text style={styles.boardNotice}>{t(online.error === 'busy' ? 'duelBusy' : 'duelUnavailable')}</Text>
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
                  <Text style={styles.rowSub} numberOfLines={1} adjustsFontSizeToFit>
                    Lvl {r.level} · {r.xp.toLocaleString('ru-RU')} XP
                  </Text>
                </View>
                {!me && canInvite && (
                  <Control tone="primary" style={styles.challenge} disabled={online.busy}
                    accessibilityLabel={t('duelWho', { name: r.name })}
                    onPress={() => void online.send({ command: 'invite', target: r.publicId })}>
                    <Text style={styles.challengeLabel}>{t('duelChallenge')}</Text>
                  </Control>
                )}
                {!me && (
                  <Control onPress={() => report(r)} style={styles.report} hitSlop={5} accessibilityRole="button" accessibilityLabel={t('boardReport')}>
                    <Ionicons name="flag-outline" size={16} color={c.faint} />
                  </Control>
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
        <Control onPress={leave} style={styles.boardLeave} accessibilityRole="button">
          <Text style={styles.boardLeaveText}>{t('boardLeave')}</Text>
        </Control>
      )}
    </ScrollView>
  );
}

// ── Screen ──────────────────────────────────────────────────────────────

export function ArenaScreen({
  onBattleChange,
  visible,
  initialSegment,
}: {
  onBattleChange: (playing: boolean) => void;
  visible: boolean;
  /** Screenshot mode only: open on the leaderboard. */
  initialSegment?: 'battle' | 'league';
}) {
  const t = useT();
  const styles = useStyles();
  const [segment, setSegment] = useState<'battle' | 'league'>(initialSegment ?? 'battle');
  useEffect(() => {
    if (initialSegment) setSegment(initialSegment);
  }, [initialSegment]);
  const [playing, setPlaying] = useState(false);

  const online = useOnlineDuel(visible && !playing);
  const inDuel = online.match?.state === 'playing';
  useEffect(() => {
    onBattleChange(visible && (playing || (inDuel && !online.error)));
  }, [onBattleChange, visible, playing, inDuel, online.error]);
  const matchId = online.match?.id;
  useEffect(() => {
    if (matchId) setSegment('league');
  }, [matchId]);

  if (online.match && !playing) return <Versus match={online.match} online={online} />;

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
      {segment === 'battle' ? <Battle onPlayingChange={setPlaying} /> : <League online={online} />}
    </View>
  );
}

const useStyles = themed((c) => StyleSheet.create({
  flex: { flex: 1 },
  segment: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  lobby: { flexGrow: 1 },
  lobbyIntro: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, gap: 7 },
  lobbyTitle: { color: c.text, fontSize: 27, fontWeight: '900', textAlign: 'center' },
  lobbyText: { color: c.text, fontSize: 15, fontWeight: '600', textAlign: 'center', lineHeight: 21, maxWidth: 340 },
  lobbyActions: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 17, gap: 10 },
  actions: { alignItems: 'center', justifyContent: 'center', gap: 10 },
  inlineActions: { flexDirection: 'row', flexWrap: 'wrap' },
  armory: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, minHeight: 44, borderRadius: 22 },
  armoryLabel: { color: c.text, fontSize: 15, fontWeight: '700' },
  lobbyReward: { color: c.muted, fontSize: 15, fontWeight: '800' },
  record: { color: c.muted, fontSize: 13, textAlign: 'center', fontWeight: '600' },
  resultScore: { color: c.text, fontSize: 32, fontWeight: '900', fontVariant: ['tabular-nums'] },
  play: { flex: 1 },
  scoreboard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 8, gap: 7 },
  side: { backgroundColor: c.surface, flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 17, paddingHorizontal: 13, height: 45 },
  sideLabel: { color: c.text, fontSize: 14, fontWeight: '800', flexShrink: 1 },
  sideScore: { color: c.text, fontSize: 23, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timer: { backgroundColor: c.surface2, width: 52, height: 52, borderRadius: 28,  alignItems: 'center', justifyContent: 'center' },
  timerText: { color: c.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  timeTrack: { height: 3, marginHorizontal: 16, borderRadius: 2, overflow: 'hidden', backgroundColor: c.border },
  timeFill: { height: '100%', backgroundColor: c.accent },
  sheet: { paddingHorizontal: 15, paddingVertical: 10, gap: 9, flexGrow: 1 },
  compactSheet: { paddingVertical: 6, gap: 6 },
  compactQuestion: { paddingVertical: 8, minHeight: 58 },
  compactText: { fontSize: 16, lineHeight: 20 },
  compactTile: { paddingVertical: 7, minHeight: 68, gap: 3 },
  meta: { color: c.muted, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  questionCard: { backgroundColor: c.surface, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.lg, minHeight: 75, justifyContent: 'center', flexGrow: 1 },
  questionText: { color: c.text, fontSize: 17, lineHeight: 23, fontWeight: '700', textAlign: 'center' },
  botStatus: { color: c.text, fontSize: 14, fontWeight: '800', textAlign: 'center', paddingHorizontal: 12, paddingVertical: 9 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, flexGrow: 2, alignContent: 'stretch' },
  tile: { borderWidth: 1.5, width: '46%', flexGrow: 1, minHeight: 76, borderRadius: radius.md, padding: 10, gap: 5, justifyContent: 'center' },
  tilePressed: { transform: [{ translateY: 2 }] },
  tileHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileBadge: { width: 25, height: 25, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  tileBadgeText: { fontSize: 13, fontWeight: '800' },
  tileText: { color: c.text, fontSize: 15, fontWeight: '700' },
  tileMark: { marginLeft: 'auto', fontSize: 18, fontWeight: '900' },
  botMark: { backgroundColor: c.primary, borderRadius: 6, color: c.primaryText, paddingHorizontal: 5, paddingVertical: 2, fontSize: 11, fontWeight: '900' },
  league: { paddingHorizontal: 16, paddingTop: 12 },
  joinCard: { gap: 8, marginBottom: 12 },
  joinTitle: { color: c.text, fontSize: 17, fontWeight: '800' },
  joinText: { color: c.muted, fontSize: 14, lineHeight: 20, marginBottom: 4 },
  boardNotice: { color: c.accent, fontSize: 13, lineHeight: 18, textAlign: 'center', marginBottom: 10 },
  boardSpinner: { marginTop: 32 },
  boardCenter: { alignItems: 'center', gap: 12, marginTop: 24 },
  boardEmpty: { color: c.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 24, paddingHorizontal: 24 },
  boardMe: { color: c.text, fontSize: 14, fontWeight: '700', textAlign: 'center', marginTop: 12 },
  report: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  boardLeave: { alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 13, marginTop: 12, borderRadius: 22 },
  boardLeaveText: { color: c.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', fontWeight: '600' },
  listCard: { paddingVertical: 6, paddingHorizontal: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 6, borderRadius: radius.sm },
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
  challenge: { minHeight: 42, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 21 },
  challengeLabel: { color: c.primaryText, fontSize: 13, fontWeight: '700' },
  gap: { color: c.faint, textAlign: 'center' },
}));
