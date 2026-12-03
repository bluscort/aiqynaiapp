import { json } from './cors.ts';

/**
 * Per-client request limits, so the public anon key shipped in the app cannot be used to
 * run up the Gemini API bill. Counters live in the function instance's memory: they
 * reset when Supabase recycles the instance and are not shared between regions, so treat
 * this as a first line of defence. Also set a spending cap for the Gemini API project in
 * Google Cloud Console (Billing → Budgets & alerts).
 *
 * Tune without redeploying code:  supabase secrets set CHAT_LIMIT_PER_MINUTE=10 ...
 */

interface Window {
  minuteStart: number;
  minuteCount: number;
  dayStart: number;
  dayCount: number;
}

const buckets = new Map<string, Window>();
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const MAX_TRACKED = 50_000;

function envInt(name: string, fallback: number): number {
  const v = Number(Deno.env.get(name));
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback;
}

/** Best client identifier available behind Supabase's proxy. */
function clientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'unknown';
}

/**
 * Returns a 429 response when the client is over its limit, otherwise null and counts the request.
 * `scope` keeps chat and transcription limits separate ("CHAT", "VOICE").
 */
export function rateLimit(req: Request, scope: string, defaults: { perMinute: number; perDay: number }): Response | null {
  const perMinute = envInt(`${scope}_LIMIT_PER_MINUTE`, defaults.perMinute);
  const perDay = envInt(`${scope}_LIMIT_PER_DAY`, defaults.perDay);
  const now = Date.now();
  const key = `${scope}:${clientKey(req)}`;

  if (buckets.size > MAX_TRACKED) {
    for (const [k, w] of buckets) if (now - w.dayStart > DAY) buckets.delete(k);
    if (buckets.size > MAX_TRACKED) buckets.clear();
  }

  const w = buckets.get(key) ?? { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 };
  if (now - w.minuteStart >= MINUTE) {
    w.minuteStart = now;
    w.minuteCount = 0;
  }
  if (now - w.dayStart >= DAY) {
    w.dayStart = now;
    w.dayCount = 0;
  }

  if (w.minuteCount >= perMinute || w.dayCount >= perDay) {
    buckets.set(key, w);
    const retryAfter = Math.ceil(
      (w.dayCount >= perDay ? w.dayStart + DAY - now : w.minuteStart + MINUTE - now) / 1000,
    );
    const res = json({ error: 'Too many requests', retryAfter }, 429);
    res.headers.set('Retry-After', String(retryAfter));
    return res;
  }

  w.minuteCount++;
  w.dayCount++;
  buckets.set(key, w);
  return null;
}
