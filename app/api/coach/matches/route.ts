// app/api/coach/matches/route.ts
// GET /api/coach/matches?league=PL|ALL
// 회원: 공개된(킥오프 72시간 전 고정) 유력 경기. 비회원·비로그인: 0경기(locked) + 잠긴 경기 수·리그(teaser)만.
import { NextRequest, NextResponse } from 'next/server';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { getPublishedMatches, nextRevealAt } from '@/lib/coachReveal';
import { publicView } from '@/lib/coachGate';
import { REVEAL_HOURS } from '@/lib/coachTier';
import { coachLang, localizeTeamNames } from '@/lib/coachLang';

export async function GET(req: NextRequest) {
  const league = req.nextUrl.searchParams.get('league') ?? 'ALL';
  const user = await getCoachUser(req);
  try {
    const member = user ? await checkCoachMembership(user.userId) : false;
    if (!member) {
      // 비회원: 경기·픽은 숨기고 '지금 잠긴 경기 수·리그'만(안내 화면 맛보기). 실패해도 잠금 응답은 그대로.
      const [all, nextReveal] = await Promise.all([getPublishedMatches().catch(() => []), nextRevealAt().catch(() => null)]);
      const byLeague = new Map<string, number>();
      for (const m of all) byLeague.set(m.league, (byLeague.get(m.league) ?? 0) + 1);
      const leagues = [...byLeague.entries()].sort((x, y) => y[1] - x[1]).map(([code, n]) => ({ code, n }));
      return NextResponse.json({
        league, member, locked: true, revealHours: REVEAL_HOURS, nextRevealAt: nextReveal, count: 0, matches: [],
        teaser: { count: all.length, leagues },
      });
    }
    const [all, nextReveal] = await Promise.all([getPublishedMatches(), nextRevealAt().catch(() => null)]);
    const matches = await localizeTeamNames(all.filter((m) => league === 'ALL' || m.league === league).map(publicView), coachLang(req));
    return NextResponse.json({ league, member, locked: false, revealHours: REVEAL_HOURS, nextRevealAt: nextReveal, count: matches.length, matches });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 500 });
  }
}
