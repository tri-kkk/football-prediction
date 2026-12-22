import { NextResponse } from 'next/server'
import { today } from '@/lib/site/data'

export const dynamic = 'force-dynamic'
/** 오늘의 픽 경기 목록. 어느 쪽인지는 담지 않는다 */
export async function GET() {
  try { return NextResponse.json(await today(), { headers: { 'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=20' } }) } catch { return NextResponse.json({ error: 'failed' }, { status: 502 }) }
}
