// Supabase Edge Function (Deno): the AiqynAI leaderboard (opt-in, ranked by XP).
// Deploy: supabase functions deploy leaderboard
// Uses the project's own SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (provided by Supabase).
//
// POST { action: 'get' | 'join' | 'leave' | 'report' | 'duel', playerId, name?, xp?, level?, publicId? }
//   duel   → { match } using the same private installation identity as the leaderboard
//   get    → { top: Row[], me: { rank, publicId, xp, joined } | null, total }
//   join   → creates/updates the player's row (also used to sync XP)        → { ok, publicId }
//   leave  → deletes the player's row                                       → { ok }
//   report → reports a row; 3 reports from different players hide it      → { ok }
import { corsHeaders, json } from '../_shared/cors.ts';
import { duelParams } from './duel.ts';
import { rateLimit } from '../_shared/rateLimit.ts';

const URL_ = Deno.env.get('SUPABASE_URL') ?? '';
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const TOP = 50;
const HIDE_AFTER_REPORTS = 3;

interface Row {
  public_id: string;
  name: string;
  xp: number;
  level: number;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function rest(path: string, init: RequestInit & { prefer?: string } = {}): Promise<Response> {
  const headers: Record<string, string> = {
    apikey: KEY,
    Authorization: `Bearer ${KEY}`,
    'Content-Type': 'application/json',
  };
  if (init.prefer) headers.Prefer = init.prefer;
  return fetch(`${URL_}/rest/v1/${path}`, { ...init, headers });
}

// ── Name moderation (App Store guideline 1.2: filter objectionable user content) ──

const BANNED = [
  // ru
  'хуй', 'хуе', 'хуё', 'пизд', 'ебат', 'ебан', 'ебал', 'ёба', 'еба', 'бля', 'сука', 'суки', 'мудак', 'мудил', 'пидор', 'пидар',
  'гандон', 'шлюх', 'залуп', 'дроч', 'манда', 'говн', 'жоп', 'нацист', 'гитлер',
  // kk
  'қотақ', 'котак', 'сігу', 'сигу', 'амың', 'амын', 'шешеңді', 'шешенди', 'ақымақ', 'акымак',
  // en
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'whore', 'slut', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'porn', 'sex',
];

/** Latin look-alikes students use to dodge filters: "xyй", "cyka". */
const LOOKALIKE: Record<string, string> = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', b: 'в', h: 'н', '3': 'з', '0': 'о' };

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!name) return null;
  // No links, handles or contact details in public names.
  if (/https?:|www\.|\.(com|kz|ru|net|org)\b|@|t\.me|\d{5,}/i.test(name)) return null;
  const flat = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const cyr = [...flat].map((ch) => LOOKALIKE[ch] ?? ch).join('');
  if (BANNED.some((w) => flat.includes(w) || cyr.includes(w))) return null;
  return name;
}

// ── Handlers ──────────────────────────────────────────────────────────

async function getBoard(hash: string) {
  const [topRes, meRes, countRes] = await Promise.all([
    rest(`leaderboard?select=public_id,name,xp,level&hidden=eq.false&order=xp.desc,updated_at.asc&limit=${TOP}`),
    rest(`leaderboard?select=public_id,xp,hidden&player_hash=eq.${hash}`),
    rest('leaderboard?select=public_id&hidden=eq.false&limit=1', { prefer: 'count=exact' }),
  ]);
  if (!topRes.ok || !meRes.ok) throw new Error(`db ${topRes.status}/${meRes.status}`);
  const top = (await topRes.json()) as Row[];
  const mine = ((await meRes.json()) as { public_id: string; xp: number; hidden: boolean }[])[0];
  const total = Number(countRes.headers.get('content-range')?.split('/')[1] ?? top.length) || top.length;

  let me = null;
  if (mine && !mine.hidden) {
    const rankRes = await rest('rpc/leaderboard_rank', { method: 'POST', body: JSON.stringify({ p_hash: hash }) });
    const rank = rankRes.ok ? Number(await rankRes.json()) : null;
    me = { rank, publicId: mine.public_id, xp: mine.xp, joined: true };
  } else if (mine?.hidden) {
    me = { rank: null, publicId: mine.public_id, xp: mine.xp, joined: true, hidden: true };
  }
  return { top: top.map((r) => ({ publicId: r.public_id, name: r.name, xp: r.xp, level: r.level })), me, total };
}

async function join(hash: string, body: Record<string, unknown>) {
  const name = cleanName(body.name);
  if (!name) return json({ error: 'name_rejected' }, 422);
  const xp = Math.max(0, Math.min(10_000_000, Math.floor(Number(body.xp) || 0)));
  const level = Math.max(1, Math.min(100_000, Math.floor(Number(body.level) || 1)));
  const res = await rest('leaderboard?on_conflict=player_hash', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    body: JSON.stringify({ player_hash: hash, name, xp, level, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) return json({ error: 'db', detail: (await res.text()).slice(0, 200) }, 500);
  const row = ((await res.json()) as { public_id: string }[])[0];
  return json({ ok: true, publicId: row?.public_id ?? null });
}

async function leave(hash: string) {
  const res = await rest(`leaderboard?player_hash=eq.${hash}`, { method: 'DELETE' });
  return res.ok ? json({ ok: true }) : json({ error: 'db' }, 500);
}

async function report(hash: string, publicId: unknown) {
  if (typeof publicId !== 'string' || !/^[a-f0-9]{6,32}$/.test(publicId)) return json({ error: 'bad publicId' }, 400);
  const ins = await rest('leaderboard_reports', {
    method: 'POST',
    prefer: 'resolution=ignore-duplicates',
    body: JSON.stringify({ public_id: publicId, reporter_hash: hash }),
  });
  if (!ins.ok && ins.status !== 409) return json({ error: 'db' }, 500);
  const countRes = await rest(`leaderboard_reports?select=public_id&public_id=eq.${publicId}&limit=1`, { prefer: 'count=exact' });
  const reports = Number(countRes.headers.get('content-range')?.split('/')[1] ?? 0) || 0;
  await rest(`leaderboard?public_id=eq.${publicId}`, {
    method: 'PATCH',
    body: JSON.stringify({ reports, hidden: reports >= HIDE_AFTER_REPORTS }),
  });
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!URL_ || !KEY) return json({ error: 'Supabase env is not set' }, 500);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!body || typeof body !== 'object') return json({ error: 'Invalid body' }, 400);
  const limited = body.action === 'duel' && body.command !== 'invite'
    ? rateLimit(req, 'DUEL', { perMinute: 720, perDay: 48000 })
    : rateLimit(req, 'BOARD', { perMinute: 30, perDay: 1500 });
  if (limited) return limited;
  const playerId = body.playerId;
  if (typeof playerId !== 'string' || !/^[A-Za-z0-9-]{16,64}$/.test(playerId)) return json({ error: 'bad playerId' }, 400);
  const hash = await sha256(`aiqyn-board:${playerId}`);

  try {
    switch (body.action) {
      case 'duel': {
        const params = duelParams(hash, body);
        if (!params) return json({ error: 'invalid' }, 400);
        const result = await rest('rpc/leaderboard_duel', { method: 'POST', body: JSON.stringify(params) });
        if (!result.ok) return json({ error: 'db' }, 500);
        const data = await result.json();
        return json(data, data?.error ? 409 : 200);
      }
      case 'get':
        return json(await getBoard(hash));
      case 'join':
        return await join(hash, body);
      case 'leave':
        return await leave(hash);
      case 'report':
        return await report(hash, body.publicId);
      default:
        return json({ error: 'unknown action' }, 400);
    }
  } catch (e) {
    return json({ error: 'server', detail: String(e).slice(0, 200) }, 500);
  }
});
