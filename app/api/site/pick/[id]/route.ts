import { NextResponse, type NextRequest } from 'next/server'
import { analyze, oneMatch, premiumPick } from '@/lib/site/data'
import { viewer } from '@/lib/site/viewer'

export const dynamic = 'force-dynamic'
const H = { headers: { 'Cache-Control': 'private, no-store' } }
/** 경기별 AI 분석이 열리는 시각(경기 몇 시간 전) */
const OPEN = { premium: 24, free: 2, guest: 1 }

/** 픽이나 AI 분석의 내용. 권한이 없으면 내용 없이 언제 열리는지만 알려 준다 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!id) return NextResponse.json({ error: 'bad id' }, { status: 400 })
  const [{ tier }, P] = await Promise.all([viewer(req), premiumPick(id).catch(() => null)])
  if (P) return NextResponse.json(P.result || tier === 'premium' ? { tier, kind: 'pick', pick: P.pick } : { tier, kind: 'pick' }, H)
  const m = await oneMatch(id)
  if (!m) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if ((+new Date(m.t) - Date.now()) / 36e5 > OPEN[tier]) return NextResponse.json({ tier, kind: 'ai' }, H)
  try { return NextResponse.json({ tier, kind: 'ai', pick: await analyze(m), none: true }, H) } catch { return NextResponse.json({ error: 'analysis failed' }, { status: 502 }) }
}
