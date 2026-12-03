/**
 * Google Gemini API settings shared by the edge functions.
 *   supabase secrets set GEMINI_API_KEY=...                       (Google AI Studio → Get API key)
 *   supabase secrets set GEMINI_MODEL=gemini-3.8-flash             (optional)
 *   supabase secrets set GEMINI_FALLBACK_MODELS=gemini-3.6-flash   (optional, comma-separated)
 */
export const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash';

const FALLBACK_MODELS = (Deno.env.get('GEMINI_FALLBACK_MODELS') ?? 'gemini-3.6-flash,gemini-3.5-flash')
  .split(',')
  .map((m) => m.trim())
  .filter((m) => m && m !== GEMINI_MODEL);

export function geminiKey(): string | undefined {
  return Deno.env.get('GEMINI_API_KEY') || undefined;
}

/** Max wait for Gemini to start answering, per attempt (overloaded models can hang ~1 min before a 503). */
const ATTEMPT_TIMEOUT_MS = Number(Deno.env.get('GEMINI_ATTEMPT_TIMEOUT_MS')) || 20_000;
/** Give up after this long overall, so the app can fall back to its offline tutor quickly. */
const TOTAL_BUDGET_MS = 45_000;

/** Overload / rate-limit / transient server errors worth retrying. */
const RETRYABLE = new Set([429, 500, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Calls Gemini with the primary model, retrying transient errors ("model is experiencing high
 * demand") with a short backoff, then the fallback models. `request(model, signal)` builds the
 * fetch for a given model id. The timeout only covers waiting for the response headers — once
 * Gemini starts streaming, the stream is never cut. Returns the first OK response, or the last
 * failure (a synthetic 504 when every attempt timed out).
 */
export async function fetchGemini(request: (model: string, signal: AbortSignal) => Promise<Response>): Promise<Response> {
  const attempts = [GEMINI_MODEL, GEMINI_MODEL, ...FALLBACK_MODELS];
  const started = Date.now();
  let last: Response | null = null;
  for (let i = 0; i < attempts.length; i++) {
    if (i > 0) await sleep(i === 1 ? 700 : 300);
    const left = TOTAL_BUDGET_MS - (Date.now() - started);
    if (left <= 1_000) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(ATTEMPT_TIMEOUT_MS, left));
    let res: Response;
    try {
      res = await request(attempts[i]!, controller.signal);
    } catch {
      last = new Response(JSON.stringify({ error: { message: 'Gemini did not respond in time' } }), { status: 504 });
      continue;
    } finally {
      clearTimeout(timer);
    }
    if (res.ok) return res;
    last = res;
    // 404 = model not available for this key → try the next one; other 4xx are our fault → stop.
    if (!RETRYABLE.has(res.status) && res.status !== 404) return res;
    await res.body?.cancel().catch(() => {});
  }
  return last ?? new Response(JSON.stringify({ error: { message: 'Gemini did not respond in time' } }), { status: 504 });
}
