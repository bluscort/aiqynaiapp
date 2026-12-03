// Supabase Edge Function (Deno): speech-to-text for the mic button (Kazakh, Russian, English) via Google Gemini.
// Deploy: supabase functions deploy ai-transcribe
// Secret:  supabase secrets set GEMINI_API_KEY=...
import { corsHeaders, json } from '../_shared/cors.ts';
import { GEMINI_BASE, fetchGemini, geminiKey } from '../_shared/gemini.ts';
import { rateLimit } from '../_shared/rateLimit.ts';

/** Inline audio limit of the Gemini API is ~20 MB per request; a minute of 16 kHz WAV is ~2 MB. */
const MAX_BYTES = 10 * 1024 * 1024;

/** Upload MIME → format Gemini accepts (iOS records WAV, Android records AAC in .m4a). */
const MIME: Record<string, string> = {
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/m4a': 'audio/aac',
  'audio/x-m4a': 'audio/aac',
  'audio/mp4': 'audio/aac',
  'audio/aac': 'audio/aac',
  'audio/mpeg': 'audio/mp3',
  'audio/mp3': 'audio/mp3',
  'audio/ogg': 'audio/ogg',
  'audio/flac': 'audio/flac',
};

const LANGUAGE: Record<string, string> = { ru: 'Russian', kk: 'Kazakh', en: 'English' };

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const apiKey = geminiKey();
  if (!apiKey) return json({ error: 'GEMINI_API_KEY is not set' }, 500);

  const limited = rateLimit(req, 'VOICE', { perMinute: 6, perDay: 60 });
  if (limited) return limited;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: 'Expected multipart/form-data' }, 400);
  }

  const file = form.get('file');
  if (!(file instanceof File)) return json({ error: 'Missing "file"' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'Audio too large' }, 413);
  const mime = MIME[(file.type || '').toLowerCase()] ?? (file.name.endsWith('.wav') ? 'audio/wav' : 'audio/aac');

  const language = LANGUAGE[String(form.get('language') ?? '')];
  const instruction = [
    'Transcribe this voice message from a student exactly as spoken.',
    language ? `The speaker most likely uses ${language} (Kazakh, Russian and English may be mixed).` : 'The speech may be in Kazakh, Russian or English.',
    'Return only the transcript text: no quotes, no comments, no translation. Write math the way it was said (e.g. "x squared"). If there is no speech, return an empty string.',
  ].join(' ');

  const audio = toBase64(new Uint8Array(await file.arrayBuffer()));
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: instruction }, { inline_data: { mime_type: mime, data: audio } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 1024 },
  });
  const upstream = await fetchGemini((model, signal) =>
    fetch(`${GEMINI_BASE}/models/${model}:generateContent`, {
      method: 'POST',
      signal,
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body,
    }),
  );

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => '');
    return json({ error: 'Upstream error', status: upstream.status, detail: detail.slice(0, 500) }, 502);
  }

  const data = (await upstream.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  return json({ text });
});
