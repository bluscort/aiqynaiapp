import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { isBoardAvailable, requestDuel, syncBoard, type DuelCommand, type OnlineDuel } from '@/lib/leaderboard';
import { useUserStore } from '@/store/userStore';

export const duelResult = (m: OnlineDuel) =>
  m.score > m.opponentScore ? 'win' : m.score < m.opponentScore ? 'lose' : 'draw';

/** Poll only in the foreground on the Arena page. A tap supersedes any in-flight poll. */
export function useOnlineDuel(visible: boolean) {
  const joined = useUserStore(s => s.boardJoined);
  const [active, setActive] = useState(false);
  const [match, setMatch] = useState<OnlineDuel | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'busy' | 'unavailable' | 'offline' | null>(null);
  const dismissed = useRef<string | null>(null);
  const submitting = useRef(false);
  const sequence = useRef(0);
  useFocusEffect(useCallback(() => {
    setActive(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => { sub.remove(); setActive(false); };
  }, []));

  const send = useCallback(async (cmd: DuelCommand) => {
    if (submitting.current) return;
    const manual = cmd.command !== 'sync';
    const ticket = ++sequence.current;
    if (manual) {
      submitting.current = true;
      setBusy(true);
      setError(null);
    }
    try {
      const next = await requestDuel(cmd);
      if (ticket !== sequence.current) return;
      if (next?.state === 'done') {
        if (next.id === dismissed.current) return;
        const reward = useUserStore.getState().recordDuel(duelResult(next), next.won, next.id);
        if (reward.xp) void syncBoard();
      }
      // Ignore old, unanswered invitations when a student returns later.
      const closed = next && !['playing', 'pending', 'done'].includes(next.state);
      setMatch(prev => closed && prev?.id !== next.id ? null : next);
      setError(e => next || e === 'offline' ? null : e);
    } catch (e) {
      if (ticket !== sequence.current) return;
      // A connection failure on the results screen must not trap the player there.
      if (cmd.command === 'dismiss') {
        dismissed.current = cmd.id;
        setMatch(null);
        return;
      }
      const reason = e instanceof Error ? e.message : '';
      if (reason === 'not_joined') setMatch(null);
      if (manual || reason !== 'not_joined') {
        setError(reason === 'busy' || reason === 'unavailable' ? reason : 'offline');
      }
    } finally {
      if (manual) {
        submitting.current = false;
        setBusy(false);
      }
    }
  }, []);

  const phase = match?.state;
  useEffect(() => {
    if (!joined) {
      setMatch(null);
      setError(null);
    }
    if (!active || !visible || !joined || !isBoardAvailable || busy) return;
    if (phase && phase !== 'pending' && phase !== 'playing') return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      await send({ command: 'sync' });
      if (!stopped) timer = setTimeout(poll, phase === 'playing' ? 400 : phase === 'pending' ? 900 : 4500);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      if (!submitting.current) sequence.current++;
    };
  }, [active, visible, joined, busy, phase, send]);

  return { match, send, busy, error };
}
