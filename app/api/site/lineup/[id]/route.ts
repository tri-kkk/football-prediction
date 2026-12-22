import { NextResponse, type NextRequest } from 'next/server'
import { lineup } from '@/lib/site/data'

// 라이브 화면의 라인업과 교체
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id), home = Number(req.nextUrl.searchParams.get('home'))
  if (!id || !home) return NextResponse.json({ error: 'bad id' }, { status: 400 })
  return NextResponse.json({ l: await lineup(id, home, 120) }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=60' } })
}
