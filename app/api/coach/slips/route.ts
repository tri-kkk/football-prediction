// app/api/coach/slips/route.ts
// POST: 내 픽 저장(1경기 = 단일 픽, 2경기 이상 = 조합) / GET: 내 픽 목록. 멤버십 전용.
// 금액·배당은 받지 않는다. 담는 순간의 모델 확률·공개 단계를 서버가 스냅샷(조작 방지).
import { NextRequest, NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/mobile-auth';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { getMatchSignal } from '@/lib/coachMatchService';
import { combinedProb } from '@/lib/coachSlip';
import { pickKey, type Pick } from '@/lib/coachSignal';
import { pickTier } from '@/lib/coachTier';
import { loadRecords } from '@/lib/coachLeagueGroups';

const PICKS: Pick[] = ['HOME', 'DRAW', 'AWAY'];
interface LegIn { matchId: string; pick: Pick }

export async function POST(req: NextRequest) {
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인 필요' }, { status: 401 });
  if (!(await checkCoachMembership(user.userId)))
    return NextResponse.json({ error: '멤버십 전용', code: 'MEMBERSHIP_REQUIRED' }, { status: 402 });

  let body: { legs?: LegIn[] };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON 파싱 실패' }, { status: 400 }); }
  const legs = body.legs || [];
  if (!Array.isArray(legs) || legs.length < 1 || legs.length > 12) return NextResponse.json({ error: '1~12경기까지 담을 수 있어요' }, { status: 400 });
  const ids = new Set<string>();
  for (const l of legs) {
    if (!l.matchId || ids.has(l.matchId)) return NextResponse.json({ error: '같은 경기 중복' }, { status: 400 });
    ids.add(l.matchId);
    if (!PICKS.includes(l.pick)) return NextResponse.json({ error: 'pick은 HOME/DRAW/AWAY' }, { status: 400 });
  }

  const rec = await loadRecords().catch(() => null);
  const legRows: any[] = [];
  for (const l of legs) {
    const sig = await getMatchSignal(l.matchId);
    if (!sig) return NextResponse.json({ error: `경기 없음: ${l.matchId}` }, { status: 404 });
    if (new Date(sig.kickoff).getTime() < Date.now()) return NextResponse.json({ error: `이미 시작된 경기 포함: ${sig.home} vs ${sig.away}` }, { status: 409 });
    const hasModel = sig.model && sig.model.home + sig.model.draw + sig.model.away > 0;
    const prob = hasModel ? sig.model[pickKey(l.pick)] : null;
    const group = rec?.leagues[sig.league]?.group ?? 'ref_small';
    legRows.push({
      match_id: l.matchId, pick: l.pick, bet_odds: null,
      model_prob: prob != null ? Math.round(prob * 10000) / 10000 : null,
      tier: prob != null ? pickTier(prob, sig.league, group) : null,
      league: sig.league ?? null, home_team: sig.home ?? null, away_team: sig.away ?? null,
      kickoff: sig.kickoff ?? null, round: sig.round ?? null, signal_grade: sig.signal?.grade ?? null,
    });
  }
  const allProb = legRows.every((r) => r.model_prob != null)
    ? combinedProb(legRows.map((r) => ({ prob: Number(r.model_prob) })))
    : null;

  const supabase = getServerSupabase();
  const { data: slip, error } = await supabase
    .from('user_slips')
    .insert({ user_id: user.userId, stake: null, combined_odds: null, combined_prob: allProb, legs_count: legs.length, status: 'open' })
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { error: legErr } = await supabase
    .from('user_slip_legs')
    .insert(legRows.map((r) => ({ ...r, slip_id: slip.id })));
  if (legErr) {
    await supabase.from('user_slips').delete().eq('id', slip.id); // 롤백
    return NextResponse.json({ error: legErr.message }, { status: 500 });
  }

  return NextResponse.json({ slip: { ...slip, legs: legRows } }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인 필요' }, { status: 401 });
  if (!(await checkCoachMembership(user.userId)))
    return NextResponse.json({ error: '멤버십 전용', code: 'MEMBERSHIP_REQUIRED' }, { status: 402 });

  const status = req.nextUrl.searchParams.get('status');
  const supabase = getServerSupabase();
  let q = supabase.from('user_slips').select('*, legs:user_slip_legs(*)').eq('user_id', user.userId).order('created_at', { ascending: false });
  if (status === 'open') q = q.eq('status', 'open');
  else if (status === 'settled') q = q.in('status', ['won', 'lost', 'void']);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ slips: data ?? [] });
}
