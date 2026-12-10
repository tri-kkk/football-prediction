// app/api/coach/matches/route.ts
// GET /api/coach/matches?league=PL|ALL
// 회원: 공개된(킥오프 72시간 전 고정) 유력 경기. 비회원·비로그인: 0경기(locked) — 성적표만 공개.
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
    if (!member) return NextResponse.json({ league, member, locked: true, revealHours: REVEAL_HOURS, count: 0, matches: [] });
    const [all, nextReveal] = await Promise.all([getPublishedMatches(), nextRevealAt().catch(() => null)]);
    const matches = await localizeTeamNames(all.filter((m) => league === 'ALL' || m.league === league).map(publicView), coachLang(req));
    return NextResponse.json({ league, member, locked: false, revealHours: REVEAL_HOURS, nextRevealAt: nextReveal, count: matches.length, matches });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 500 });
  }
}
