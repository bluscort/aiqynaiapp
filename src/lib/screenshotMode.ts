import { router } from 'expo-router';
import { Platform, Settings } from 'react-native';
import { todayKey } from '@/lib/date';
import { useUserStore } from '@/store/userStore';

/**
 * App Store screenshot mode. Only active in a build made with EXPO_PUBLIC_SCREENSHOT_MODE=1
 * (never set in EAS) — store builds compile all of this away.
 *
 * Drives the app through deep links, since a simulator can't be tapped from a script:
 *   aiqynai:///?page=0|1|2           pager page (Mentor / Matcher / Arena)
 *   aiqynai:///?ask=<question>       open the chat and send a question
 *   aiqynai:///?target=w:67&calc=1   set the target university, run the Matcher
 *   aiqynai:///university?q=germany  search screen with a query typed in
 *
 * `simctl openurl` makes iOS ask "Open in AiqynAI?", so the same paths can instead be passed
 * as a launch argument, which iOS exposes through NSUserDefaults:
 *   xcrun simctl launch <udid> kz.aiqyn.app -shot "/?page=1&calc=1"
 *   xcrun simctl launch <udid> kz.aiqyn.app -shotXP 19600   (Amber Bay at level 50)
 *   xcrun simctl launch <udid> kz.aiqyn.app -shotStreak 5   (first flame color change)
 */
export const SCREENSHOT_MODE = process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1';

type Command = 'calc';
const listeners = new Set<(c: Command) => void>();

export function emitScreenshotCommand(c: Command) {
  listeners.forEach((l) => l(c));
}

export function onScreenshotCommand(l: (c: Command) => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

let seeded = false;
let launched = false;

/** Opens the screen named by the `-shot` launch argument (screenshot builds only). */
export function openLaunchShot() {
  if (!SCREENSHOT_MODE || launched || Platform.OS !== 'ios') return;
  launched = true;
  const shot = Settings.get('shot');
  if (typeof shot === 'string' && shot.startsWith('/')) setTimeout(() => router.replace(shot as never), 300);
}

/** A believable, mid-progress student so the screenshots are not an empty first launch. */
export function seedScreenshotProfile() {
  if (!SCREENSHOT_MODE || seeded) return;
  seeded = true;
  const shotXp = Platform.OS === 'ios' ? Number(Settings.get('shotXP') ?? 1240) : 1240;
  const shotStreak = Platform.OS === 'ios' ? Number(Settings.get('shotStreak') ?? 12) : 12;
  useUserStore.setState((s) => ({
    name: 'Айгерим',
    grade: 11,
    combo: 'math-phys',
    xp: Number.isSafeInteger(shotXp) && shotXp >= 0 ? shotXp : 1240,
    coins: 186,
    streak: Number.isSafeInteger(shotStreak) && shotStreak >= 0 ? shotStreak : 12,
    lastFedDate: todayKey(),
    satiety: 80,
    satietyDate: todayKey(),
    subjectXp: { math: 420, physics: 310, history: 180, reading: 140, informatics: 90, geography: 60 },
    arena: { wins: 14, losses: 5, draws: 2 },
    aiConsent: true,
    onboarded: true,
    matcher: { ...s.matcher, score: 112, sat: 1450, ielts: 6.5, toefl: 92, exam: null },
  }));
}
