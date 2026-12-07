// app/api/coach/matches/route.ts
// GET /api/coach/matches?league=PL|ALL
// 회원: 전체. 미구독/비로그인: 오늘 최고등급 1경기만 공개(맛보기), 나머지 잠금.
import { NextRequest, NextResponse } from 'next/server';
import { getCoachUser } from '@/lib/coachAuth';
import { checkCoachMembership } from '@/lib/checkCoachMembership';
import { getMatchesWithSignals } from '@/lib/coachMatchService';
import { gateMatches, publicView } from '@/lib/coachGate';

// 경기 계산은 getMatchesWithSignals 내부에서 120초 공유 캐시됨(유저 무관).
// 회원 게이팅은 유저별로 이 라우트에서 후처리하므로 라우트 자체는 동적 유지.

export async function GET(req: NextRequest) {
  const league = req.nextUrl.searchParams.get('league') ?? 'ALL';
  const user = await getCoachUser(req);
  try {
    // 멤버십 확인(DB)과 경기 계산(캐시)을 병렬로 — 워터폴 제거.
    const [matches0, member] = await Promise.all([
      getMatchesWithSignals(league),
      user ? checkCoachMembership(user.userId) : Promise.resolve(false),
    ]);
    // 비회원 게이팅(리그별 최고 등급 1경기만 공개)은 AI 코치 채팅과 공용 — lib/coachGate.ts
    const matches = gateMatches(matches0, member).map(publicView);
    return NextResponse.json({ league, member, count: matches.length, matches });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'failed' }, { status: 500 });
  }
}
