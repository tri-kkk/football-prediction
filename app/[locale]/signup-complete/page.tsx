import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { cover, record, reports, upcoming } from '@/lib/site/data'
import { when } from '../../site/core'
import { Welcome } from '../../site/Member'
import { Card, Lem, Thumb } from '../../site/ui'
import Old from './Old'

export const revalidate = 600
export const metadata: Metadata = { title: '가입 완료 | 트렌드사커', robots: { index: false, follow: false } }
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== 'ko') return <Old />
  const [L, R, B] = await Promise.all([upcoming().catch(() => []), record().catch(() => null), reports(1).catch(() => [])]), m = cover(L), p = R?.last[0], w = m && when(m.t)
  return <Welcome><section className="b"><div className="head"><h2>먼저 볼 만한 것</h2></div><div className="rp">
    {p && <Link href={`/premium/${p.id}`}><Thumb h={p.h} a={p.a}><Lem l={p.l} /></Thumb><h3>{p.h.n} 대 {p.a.n} 픽</h3><span className="sub">가장 최근 프리미엄 픽</span></Link>}
    {m && <Link href={`/matches/${m.id}`}><Thumb h={m.h} a={m.a}><Lem l={m.l} /></Thumb><h3>{m.h.n} 대 {m.a.n}</h3><span className="sub">다음 경기, {w!.m}월 {w!.d}일 {w!.h}</span></Link>}
    {B[0] && <Card r={B[0]} />}</div></section></Welcome>
}
