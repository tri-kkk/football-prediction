// app/api/cron/coach-picks/route.ts
// POST (Supabase Cron)
//   { "mode": "snapshot" } — 시작 전 경기의 픽을 coach_picks 에 기록·갱신(현재 모델 값).
//                            킥오프 72시간 안에 들어온 공개 단계 경기는 처음 한 번 revealed_* 로 고정(멤버 공개).
//   { "mode": "settle" }   — 끝난 경기를 API-Football 결과(90분 기준)로 채점. hit = 마지막 모델 픽, revealed_hit = 공개 고정 픽.
//   mode 없음 = 둘 다.
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getMatchesWithSignals } from '@/lib/coachMatchService';
import { argmaxPick, pickKey } from '@/lib/coachSignal';
import { pickTier, REVEAL_HOURS } from '@/lib/coachTier';
import { loadLeagueRecords, groupOf } from '@/lib/coachLeagueGroups';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const AF_HOST = 'v3.football.api-sports.io';
const DONE = new Set(['FT', 'AET', 'PEN']);
const VOIDED = new Set(['PST', 'CANC', 'ABD', 'AWD', 'WO']);
const r4 = (v: number) => Math.round(v * 10000) / 10000;

async function snapshot() {
  const now = Date.now();
  const matches = (await getMatchesWithSignals('ALL')).filter(
    (m) => new Date(m.kickoff).getTime() > now && m.model && m.model.home + m.model.draw + m.model.away > 0,
  );
  const records = await loadLeagueRecords();
  const rows = matches.map((m) => {
    const group = groupOf(records, m.league);
    const pick = argmaxPick(m.model);
    const prob = m.model[pickKey(pick)];
    return {
      match_id: m.matchId, league: m.league, kickoff: m.kickoff,
      home: m.home, away: m.away, home_id: m.homeId, away_id: m.awayId,
      pick, pick_prob: r4(prob),
      model_home: r4(m.model.home), model_draw: r4(m.model.draw), model_away: r4(m.model.away),
      tier: pickTier(prob, m.league, group), league_group: group, grade: m.signal?.grade ?? null, score: m.signal?.score ?? null,
      updated_at: new Date().toISOString(),
    };
  });
  let saved = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const { error } = await supabaseAdmin.from('coach_picks').upsert(chunk, { onConflict: 'match_id' });
    if (error) throw new Error(`snapshot upsert: ${error.message}`);
    saved += chunk.length;
  }
  const revealed = await reveal(rows, now);
  return { upcoming: matches.length, saved, revealed, tiers: { strong: rows.filter((r) => r.tier === 'strong').length, likely: rows.filter((r) => r.tier === 'likely').length } };
}

/** 킥오프 72시간 안 + 공개 단계 + 아직 미공개 → 지금 값으로 고정 공개. 한 번 공개되면 다시 바꾸지 않는다. */
async function reveal(rows: { match_id: string; kickoff: string; tier: string | null; pick: string; pick_prob: number; model_home: number; model_draw: number; model_away: number }[], now: number) {
  const horizon = now + REVEAL_HOURS * 3600_000;
  const due = rows.filter((r) => r.tier && new Date(r.kickoff).getTime() <= horizon);
  if (!due.length) return 0;
  const { data: already, error } = await supabaseAdmin
    .from('coach_picks').select('match_id').in('match_id', due.map((r) => r.match_id)).not('revealed_at', 'is', null);
  if (error) throw new Error(`reveal select: ${error.message}`);
  const done = new Set((already || []).map((r) => String(r.match_id)));
  const at = new Date(now).toISOString();
  let n = 0;
  for (const r of due) {
    if (done.has(r.match_id)) continue;
    const { error: e } = await supabaseAdmin.from('coach_picks').update({
      revealed_at: at, revealed_pick: r.pick, revealed_prob: r.pick_prob, revealed_tier: r.tier,
      revealed_model: { home: r.model_home, draw: r.model_draw, away: r.model_away },
    }).eq('match_id', r.match_id).is('revealed_at', null);
    if (!e) n++;
  }
  return n;
}

// 1X2 는 90분 결과 — 연장·승부차기 경기는 score.fulltime 을 쓴다.
function outcome(f: any): { result: 'HOME' | 'DRAW' | 'AWAY' | 'VOID'; hs: number | null; as: number | null } | null {
  const short = f?.fixture?.status?.short;
  if (VOIDED.has(short)) return { result: 'VOID', hs: null, as: null };
  if (!DONE.has(short)) return null;
  const ft = short === 'FT' ? f?.goals : f?.score?.fulltime;
  const hs = ft?.home, as = ft?.away;
  if (hs == null || as == null) return null;
  return { result: hs > as ? 'HOME' : hs < as ? 'AWAY' : 'DRAW', hs, as };
}

async function settle() {
  const key = process.env.API_FOOTBALL_KEY;
  if (!key) throw new Error('API_FOOTBALL_KEY 없음');
  const cutoff = new Date(Date.now() - 135 * 60_000).toISOString(); // 킥오프 2시간 15분 뒤부터
  const { data: open, error } = await supabaseAdmin
    .from('coach_picks').select('match_id,pick,revealed_pick').is('settled_at', null).lt('kickoff', cutoff)
    .order('kickoff', { ascending: true }).limit(400);
  if (error) throw new Error(`settle select: ${error.message}`);
  const pickOf = new Map((open || []).map((r) => [r.match_id, r.pick]));
  const revOf = new Map((open || []).map((r) => [r.match_id, r.revealed_pick as string | null]));
  const ids = [...pickOf.keys()];
  let settled = 0, voided = 0, pending = 0;
  for (let i = 0; i < ids.length; i += 20) { // ids= 최대 20개
    const batch = ids.slice(i, i + 20);
    const res = await fetch(`https://${AF_HOST}/fixtures?ids=${batch.join('-')}`, {
      headers: { 'x-rapidapi-key': key, 'x-rapidapi-host': AF_HOST }, cache: 'no-store',
    });
    if (!res.ok) continue;
    const data = await res.json();
    for (const f of data.response || []) {
      const id = String(f?.fixture?.id);
      const o = outcome(f);
      if (!o) { pending++; continue; }
      const upd = {
        result: o.result, home_score: o.hs, away_score: o.as,
        hit: o.result === 'VOID' ? null : o.result === pickOf.get(id),
        revealed_hit: o.result === 'VOID' || !revOf.get(id) ? null : o.result === revOf.get(id),
        settled_at: new Date().toISOString(),
      };
      const { error: e2 } = await supabaseAdmin.from('coach_picks').update(upd).eq('match_id', id);
      if (!e2) { settled++; if (o.result === 'VOID') voided++; }
    }
  }
  return { checked: ids.length, settled, voided, pending };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const mode = body?.mode as string | undefined;
  try {
    const out: Record<string, unknown> = {};
    if (!mode || mode === 'snapshot') out.snapshot = await snapshot();
    if (!mode || mode === 'settle') out.settle = await settle();
    return NextResponse.json({ success: true, ...out });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message ?? 'failed' }, { status: 500 });
  }
}

// 상태 확인: 최근 기록·채점 현황
export async function GET() {
  const { count: total } = await supabaseAdmin.from('coach_picks').select('*', { count: 'exact', head: true });
  const { count: open } = await supabaseAdmin.from('coach_picks').select('*', { count: 'exact', head: true }).is('settled_at', null);
  return NextResponse.json({ total, open });
}
