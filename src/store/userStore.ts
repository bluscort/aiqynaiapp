import { changeOutfit, starDelivery, type Wardrobe, type ItemId, type StarReceipt } from '@/lib/wardrobe';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ComboId, Subject } from '@/data/combos';
import type { Lang } from '@/i18n/types';
import { daysBetween, todayKey } from '@/lib/date';
import type { ExamId } from '@/lib/intlMatcher';
import { GHOST_MISSED_DAYS, type Mood } from '@/lib/mascot';

export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 'applicant';
export type DuelOutcome = 'win' | 'lose' | 'draw';

export interface DailyAnswer {
  subject: Subject;
  correct: boolean;
}

export interface DailyResult {
  correct: number;
  total: number;
  xp: number;
  coins: number;
  fed: boolean;
  revived: boolean;
  reviveFailed: boolean;
  streak: number;
}

export interface MatcherInput {
  /** UNT score (0–140). */
  score: number;
  combo: ComboId;
  rural: boolean;
  social: boolean;
  sat: number;
  ielts: number;
  toefl: number;
  /** Exam picked by hand; null = follow the target university (see recommendedExam). */
  exam: ExamId | null;
}

const DEFAULT_MATCHER: MatcherInput = {
  score: 95,
  combo: 'math-phys',
  rural: false,
  social: false,
  sat: 1300,
  ielts: 6.5,
  toefl: 90,
  exam: null,
};

export interface Reminders {
  enabled: boolean;
  hour: number;
  minute: number;
}

const XP_PER_CORRECT = 10;
export const COINS_PER_CORRECT = 2;
export const STARTING_STARS = 50;
const SATIETY_PER_CORRECT = 20;
const PERFECT_BONUS_XP = 20;
export const REVIVE_MIN_CORRECT = 4;
const DUEL_SUBJECT_XP = 5;

export const DUEL_REWARDS: Record<DuelOutcome, { xp: number; coins: number }> = {
  win: { xp: 50, coins: 15 },
  draw: { xp: 20, coins: 0 },
  lose: { xp: 10, coins: 0 },
};

interface PersistedState extends Wardrobe {
  language: Lang;
  name: string;
  grade: Grade;
  targetUniId: string;
  combo: ComboId;
  xp: number;
  deliveredStars: string[];
  streak: number;
  lastFedDate: string | null;
  satiety: number;
  satietyDate: string | null;
  subjectXp: Partial<Record<Subject, number>>;
  arena: { wins: number; losses: number; draws: number };
  reminders: Reminders;
  matcher: MatcherInput;
  /** Agreed to send chat / voice to the AI provider (Google Gemini). */
  aiConsent: boolean;
  /** Finished the first-launch dialog with the mascot (app/onboarding.tsx). */
  onboarded: boolean;
  /** Cached AiqynAI Premium status; the source of truth is StoreKit (lib/subscription). */
  premium: boolean;
  /** AI mentor questions sent today — free users get FREE_DAILY_QUESTIONS per day. */
  aiUsage: { date: string; count: number };
  /** Profile photo file name inside the app's Documents folder (lib/avatar), or null. */
  avatarFile: string | null;
  /** Secret random id for the leaderboard (only its hash is stored on the server). */
  playerId: string;
  /** Opted in to the public leaderboard. */
  boardJoined: boolean;
  lastOnlineDuelId?: string;
  /** Leaderboard rows this student reported / hid on their device. */
  hiddenRows: string[];
}

interface UserState extends PersistedState {
  /** Demo-only override of the mascot mood (long-press the mascot). Not persisted. */
  moodPreview: Mood | null;
  dress: (id: ItemId, action: 'buy' | 'wear' | 'remove') => boolean;
  deliverStars: (purchase: StarReceipt) => Promise<number | null>;
  setLanguage: (language: Lang) => void;
  updateProfile: (patch: Partial<Pick<PersistedState, 'name' | 'grade' | 'targetUniId' | 'combo'>>) => void;
  setReminders: (patch: Partial<Reminders>) => void;
  setMatcher: (patch: Partial<MatcherInput>) => void;
  completeDailyQuiz: (answers: DailyAnswer[], hardcore: boolean) => DailyResult;
  recordDuel: (outcome: DuelOutcome, correctSubjects: Subject[], id?: string) => { xp: number; coins: number };
  setMoodPreview: (mood: Mood | null) => void;
  setAIConsent: (aiConsent: boolean) => void;
  setPremium: (premium: boolean) => void;
  setAvatarFile: (avatarFile: string | null) => void;
  setBoardJoined: (boardJoined: boolean) => void;
  hideRow: (publicId: string) => void;
  /** Counts one AI mentor question for today's free allowance. */
  recordAIQuestion: () => void;
  completeOnboarding: (patch: Partial<Pick<PersistedState, 'name' | 'grade' | 'targetUniId' | 'combo' | 'language'>> & {
    matcher?: Partial<MatcherInput>;
  }) => void;
}

/** First-launch language follows the device: Russian, Kazakh, otherwise English (App Review uses English devices). */
function deviceLanguage(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    if (locale.startsWith('ru')) return 'ru';
    if (locale.startsWith('kk')) return 'kk';
  } catch {
    // Intl unavailable — fall through.
  }
  return 'en';
}

const initialState: PersistedState = {
  language: deviceLanguage(),
  name: 'Абитуриент',
  grade: 11,
  targetUniId: 'satbayev',
  combo: 'math-phys',
  xp: 0,
  coins: STARTING_STARS,
  owned: [],
  outfit: {},
  deliveredStars: [],
  streak: 0,
  lastFedDate: null,
  satiety: 0,
  satietyDate: null,
  subjectXp: {},
  arena: { wins: 0, losses: 0, draws: 0 },
  reminders: { enabled: false, hour: 19, minute: 0 },
  matcher: DEFAULT_MATCHER,
  aiConsent: false,
  onboarded: false,
  premium: false,
  aiUsage: { date: '', count: 0 },
  avatarFile: null,
  playerId: '',
  boardJoined: false,
  hiddenRows: [],
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      ...initialState,
      moodPreview: null,

      dress: (id, action) => {
        const next = changeOutfit(get(), id, action);
        if (!next) return false;
        set(next);
        return true;
      },

      deliverStars: async (purchase) => {
        const s = get();
        const grant = starDelivery(purchase, s.deliveredStars);
        if (!grant) return null;
        // Zustand persist returns the AsyncStorage write. Persist the balance and transaction
        // in the same snapshot before finishing, even when retrying a failed write.
        await set({
          coins: s.coins + grant.amount,
          deliveredStars: grant.amount ? [...s.deliveredStars, grant.id] : s.deliveredStars,
        });
        return grant.amount;
      },

      setLanguage: (language) => set({ language }),

      updateProfile: (patch) =>
        set((s) => ({
          ...patch,
          matcher: {
            ...s.matcher,
            // Changing profile subjects in the profile also updates the matcher input.
            ...(patch.combo ? { combo: patch.combo } : {}),
            // A new target university picks its own exam again (UNT / SAT / IELTS / TOEFL).
            ...(patch.targetUniId && patch.targetUniId !== s.targetUniId ? { exam: null } : {}),
          },
        })),

      setReminders: (patch) => set((s) => ({ reminders: { ...s.reminders, ...patch } })),

      setMatcher: (patch) => set((s) => ({ matcher: { ...s.matcher, ...patch } })),

      completeDailyQuiz: (answers, hardcore) => {
        const s = get();
        const today = todayKey();
        const correct = answers.filter((a) => a.correct).length;
        const xp = correct * XP_PER_CORRECT + (correct > 0 && correct === answers.length ? PERFECT_BONUS_XP : 0);
        const coins = correct * COINS_PER_CORRECT;

        const subjectXp = { ...s.subjectXp };
        for (const a of answers) {
          if (a.correct) subjectXp[a.subject] = (subjectXp[a.subject] ?? 0) + XP_PER_CORRECT;
        }

        const since = s.lastFedDate ? daysBetween(s.lastFedDate, today) : null;
        let { streak, lastFedDate } = s;
        let fed = false;
        let revived = false;
        let reviveFailed = false;

        if (hardcore) {
          if (correct >= REVIVE_MIN_CORRECT) {
            fed = revived = true;
            streak = 1;
            lastFedDate = today;
          } else {
            reviveFailed = true;
          }
        } else if (correct > 0) {
          fed = true;
          if (since === 0) streak = Math.max(1, streak);
          else if (since !== null && since - 1 < GHOST_MISSED_DAYS) streak += 1;
          else streak = 1;
          lastFedDate = today;
        }

        const prevSatiety = s.satietyDate === today ? s.satiety : 0;
        const satiety = fed ? Math.min(100, prevSatiety + correct * SATIETY_PER_CORRECT) : prevSatiety;

        set({
          xp: s.xp + xp,
          coins: s.coins + coins,
          subjectXp,
          streak,
          lastFedDate,
          satiety,
          satietyDate: today,
          moodPreview: null,
        });

        return { correct, total: answers.length, xp, coins, fed, revived, reviveFailed, streak };
      },

      recordDuel: (outcome, correctSubjects, id) => {
        if (id && id === get().lastOnlineDuelId) return { xp: 0, coins: 0 };
        const reward = DUEL_REWARDS[outcome];
        set((s) => {
          const subjectXp = { ...s.subjectXp };
          for (const subj of correctSubjects) subjectXp[subj] = (subjectXp[subj] ?? 0) + DUEL_SUBJECT_XP;
          return {
            lastOnlineDuelId: id ?? s.lastOnlineDuelId,
            xp: s.xp + reward.xp,
            coins: s.coins + reward.coins,
            subjectXp,
            arena: {
              wins: s.arena.wins + (outcome === 'win' ? 1 : 0),
              losses: s.arena.losses + (outcome === 'lose' ? 1 : 0),
              draws: s.arena.draws + (outcome === 'draw' ? 1 : 0),
            },
          };
        });
        return reward;
      },

      setMoodPreview: (moodPreview) => set({ moodPreview }),

      setAIConsent: (aiConsent) => set({ aiConsent }),

      setPremium: (premium) => set({ premium }),

      setAvatarFile: (avatarFile) => set({ avatarFile }),

      setBoardJoined: (boardJoined) => set({ boardJoined }),

      hideRow: (publicId) => set((s) => ({ hiddenRows: [...new Set([...s.hiddenRows, publicId])].slice(-500) })),

      recordAIQuestion: () =>
        set((s) => {
          const today = todayKey();
          return { aiUsage: { date: today, count: (s.aiUsage.date === today ? s.aiUsage.count : 0) + 1 } };
        }),

      completeOnboarding: ({ matcher, ...patch }) =>
        set((s) => ({
          ...patch,
          onboarded: true,
          // The onboarding picks the exam from the target university, so the matcher follows it (exam: null = auto).
          matcher: { ...s.matcher, ...matcher, ...(patch.combo ? { combo: patch.combo } : {}), exam: null },
        })),
    }),
    {
      name: 'aiqyn-user',
      version: 2,
      // v1 → v2: the matcher gained SAT / IELTS / TOEFL scores and an exam override.
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<PersistedState>;
        if (version < 2) state.matcher = { ...DEFAULT_MATCHER, ...state.matcher };
        return state as PersistedState;
      },
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ moodPreview, dress, deliverStars, setLanguage, updateProfile, setReminders, setMatcher, completeDailyQuiz, recordDuel, setMoodPreview, setAIConsent, setPremium, setAvatarFile, setBoardJoined, hideRow, recordAIQuestion, completeOnboarding, ...persisted }) =>
        persisted,
    },
  ),
);

/** True once AsyncStorage has been read, so the first frame never flashes default values. */
export function useStoreHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useUserStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useUserStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useUserStore.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}
