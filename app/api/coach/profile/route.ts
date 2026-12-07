// app/api/coach/profile/route.ts
// GET  /api/coach/profile — 단위 베팅·뱅크롤·일 손실 한도 (저장 전이면 기본값, saved:false)
// PUT  /api/coach/profile — { unitStake?, bankroll?|null, dailyLossLimit?|null } 일부만 보내도 됨
// (픽 전용 전환 후 AI 코치·설정 화면 모두 더 이상 쓰지 않음. 구버전 앱 호환용으로만 남김.)
import { NextRequest, NextResponse } from 'next/server';
import { getCoachUser } from '@/lib/coachAuth';
import { getCoachProfile, saveCoachProfile, validateProfilePatch } from '@/lib/coachProfile';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인 필요' }, { status: 401 });
  return NextResponse.json({ profile: await getCoachProfile(user.userId) });
}

export async function PUT(req: NextRequest) {
  const user = await getCoachUser(req);
  if (!user) return NextResponse.json({ error: '로그인 필요' }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'JSON 파싱 실패' }, { status: 400 }); }
  const v = validateProfilePatch(body);
  if ('error' in v) return NextResponse.json({ error: v.error }, { status: 400 });

  try {
    return NextResponse.json({ profile: await saveCoachProfile(user.userId, v.patch) });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? '저장 실패' }, { status: 500 });
  }
}
