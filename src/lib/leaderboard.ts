import type { Question } from '@/data/questions';
import { levelFromXp } from '@/lib/format';
import { weaponFor, type WeaponId } from '@/lib/wardrobe';
import { useUserStore } from '@/store/userStore';
import { ENDPOINT, authHeaders } from './ai';

/**
 * Client for the `leaderboard` edge function. Students opt in; the server keeps their name,
 * XP and level under the SHA-256 of a random id that never leaves this device otherwise.
 */

export interface BoardRow {
  publicId: string;
  name: string;
  xp: number;
  level: number;
}

export interface Board {
  top: BoardRow[];
  me: { rank: number | null; publicId: string; xp: number; joined: boolean; hidden?: boolean } | null;
  total: number;
}

export const isBoardAvailable = !!ENDPOINT;

/** 128-bit random id, created once per install. */
function playerId(): string {
  let id = useUserStore.getState().playerId;
  if (!id) {
    const bytes = new Uint8Array(16);
    const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
    if (c?.getRandomValues) c.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    id = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    useUserStore.setState({ playerId: id });
  }
  return id;
}

async function call<T>(action: string, extra: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
  if (!ENDPOINT) throw new Error('unavailable');
  const res = await fetch(`${ENDPOINT}/leaderboard`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ action, playerId: playerId(), ...extra }),
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `http ${res.status}`);
  return body;
}

export const fetchBoard = () => call<Board>('get');

export type JoinResult = 'ok' | 'name_rejected' | 'failed';

/** Joins the leaderboard, or refreshes the student's name / XP if already in it. */
export async function syncBoard(): Promise<JoinResult> {
  const { name, xp } = useUserStore.getState();
  try {
    await call('join', { name, xp, level: levelFromXp(xp) });
    useUserStore.getState().setBoardJoined(true);
    return 'ok';
  } catch (e) {
    return e instanceof Error && e.message === 'name_rejected' ? 'name_rejected' : 'failed';
  }
}

export async function leaveBoard(): Promise<boolean> {
  try {
    await call('leave');
    useUserStore.getState().setBoardJoined(false);
    return true;
  } catch {
    return false;
  }
}

/** Reports a name; it disappears for this student at once and for everyone after 3 reports. */
export async function reportRow(publicId: string): Promise<void> {
  useUserStore.getState().hideRow(publicId);
  try {
    await call('report', { publicId });
  } catch {
    // Hidden locally either way.
  }
}

export interface OnlineDuel {
  id: string;
  state: 'pending' | 'playing' | 'done' | 'expired' | 'declined' | 'cancelled';
  outgoing: boolean;
  opponent: string;
  opponentId: string;
  opponentWeapon?: WeaponId | null;
  timeLeft: number;
  turn: number;
  question: (Omit<Question, 'id' | 'answer'> & { answer?: number }) | null;
  selected: number | null;
  opponentAnswered: boolean;
  opponentChoice: number | null;
  revealed: boolean;
  winner: 'user' | 'opponent' | null;
  score: number;
  opponentScore: number;
  won: Question['subject'][];
}

export type DuelCommand =
  | { command: 'sync' }
  | { command: 'invite'; target: string }
  | { command: 'accept' | 'decline' | 'cancel' | 'dismiss'; id: string }
  | { command: 'answer'; id: string; turn: number; choice: number };

export async function requestDuel(command: DuelCommand) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const payload = command.command === 'invite' || command.command === 'accept'
      ? { ...command, weapon: weaponFor(useUserStore.getState().outfit.weapons) }
      : command;
    return (await call<{ match: OnlineDuel | null }>('duel', payload, controller.signal)).match;
  } finally {
    clearTimeout(timer);
  }
}
