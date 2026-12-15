// app/api/coach/slips/route.ts
// POST: 내 픽 저장(1경기 = 단일 픽, 2경기 이상 = 조합) / GET: 내 픽 목록. 멤버십 전용.
// 금액·배당은 받지 않는다. 공개(고정)된 픽만 담을 수 있고, 확률·단계는 고정 값을 서버가 기록(조작 방지).
import { NextRequest, NextResponse } from 'next/server';
import { getServerSupabase } from '@/lib/mobile-auth';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { getPublishedMatch } from '@/lib/coachReveal';
import { combinedProb } from '@/lib/coachSlip';
import type { Pick } from '@/lib/coachSignal';
import { coachLang, localizeTeamNames, localizeTeamNamesInText, tr } from '@/lib/coachLang';

const PICKS: Pick[] = ['HOME', 'DRAW', 'AWAY'];
interface LegIn { matchId: string; pick: Pick }

export async function POST(req: NextRequest) {
  const lang = coachLang(req);
  // 앱에 그대로 보이는 오류 문구는 요청 언어로. 문장 안 팀명도 영어로 바꾼다.
  const fail = async (status: number, ko: string, en: string) =>
    NextResponse.json({ error: await localizeTeamNamesInText(tr(lang, ko, en), lang) }, { status });
  const user = await getCoachUser(req);
  if (!user) return fail(401, '로그인 필요', 'Sign-in required');
  if (!(await checkCoachMembership(user.userId)))
    return NextResponse.json({ error: tr(lang, '멤버십 전용', 'Members only'), code: 'MEMBERSHIP_REQUIRED' }, { status: 402 });

  let body: { legs?: LegIn[] };
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON 파싱 실패' }, { status: 400 }); }
  const legs = body.legs || [];
  if (!Array.isArray(legs) || legs.length < 1 || legs.length > 12) return fail(400, '1~12경기까지 담을 수 있어요', 'You can add 1 to 12 matches');
  const ids = new Set<string>();
  for (const l of legs) {
    if (!l.matchId || ids.has(l.matchId)) return fail(400, '같은 경기 중복', 'The same match was added twice');
    ids.add(l.matchId);
    if (!PICKS.includes(l.pick)) return NextResponse.json({ error: 'pick은 HOME/DRAW/AWAY' }, { status: 400 });
  }

  const legRows: any[] = [];
  for (const l of legs) {
    const sig = await getPublishedMatch(l.matchId);
    if (!sig) return fail(404, `경기 없음: ${l.matchId}`, `Match not found: ${l.matchId}`);
    const vs = `${sig.home} vs ${sig.away}`;
    if (new Date(sig.kickoff).getTime() < Date.now()) return fail(409, `이미 시작된 경기 포함: ${vs}`, `Includes a match that has already started: ${vs}`);
    const p = sig.pick;
    if (!p?.tier || !p.side || p.prob == null) return fail(409, `아직 공개 전인 경기예요: ${vs}`, `This match isn't revealed yet: ${vs}`);
    if (p.side !== l.pick) return fail(400, `공개된 픽과 다른 쪽은 담을 수 없어요: ${vs}`, `You can only add the published pick: ${vs}`);
    legRows.push({
      match_id: l.matchId, pick: l.pick, bet_odds: null,
      model_prob: Math.round(p.prob * 10000) / 10000,
      tier: p.tier,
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

  // 저장은 늘 한글 스냅샷(기존과 같음). 응답만 요청 언어로.
  return NextResponse.json(await localizeTeamNames({ slip: { ...slip, legs: legRows } }, lang), { status: 201 });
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
  return NextResponse.json(await localizeTeamNames({ slips: data ?? [] }, coachLang(req)));
}
