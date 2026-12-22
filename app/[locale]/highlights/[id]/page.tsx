import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Link } from '@/i18n/navigation'
import { clip, clips, oneResult, premiumPick } from '@/lib/site/data'
import { localeUrl } from '../../../lib/seo'
import { Player, Score } from '../../../site/Clips'
import { ClipCard } from '../../../site/parts'
import { GREY, LEAGUES, when } from '../../../site/core'
import { Lem, Page as Frame, wear } from '../../../site/ui'

export const revalidate = 600
export const generateStaticParams = () => []
type P = { params: Promise<{ locale: string; id: string }> }
const dec = (s: string) => { try { return decodeURIComponent(s) } catch { return s } }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const id = dec((await params).id), c = await clip(id)
  if (!c) return {}
  const n = c.m ? `${c.m.h.n} 대 ${c.m.a.n}` : c.title, w = when(c.t)
  return { title: `${n} 하이라이트 | 트렌드사커`, description: `${w.m}월 ${w.d}일 ${LEAGUES[c.l] ?? ''} ${n} 경기 하이라이트 영상입니다. 스코어는 누르기 전까지 보이지 않습니다.`, alternates: { canonical: localeUrl('ko', `/highlights/${encodeURIComponent(id)}`) } }
}
export default async function Page({ params }: P) {
  const { locale, id: raw } = await params, id = dec(raw)
  if (locale !== 'ko') redirect('/en/highlights')
  const c = await clip(id)
  if (!c) notFound()
  const m = c.m, w = when(c.t), n = m ? `${m.h.n} 대 ${m.a.n}` : c.title
  const [R, K, A] = await Promise.all([m ? oneResult(m.id).catch(() => null) : null, m ? premiumPick(m.id).catch(() => null) : null, clips(new Date(+new Date(c.t) - 4 * 864e5).toISOString(), new Date(+new Date(c.t) + 3 * 864e5).toISOString()).catch(() => [])])
  const nx = A.filter((x) => x.m && x.id !== id).sort((a, b) => +(b.l === c.l) - +(a.l === c.l)).slice(0, 4)
  return (
    <Frame kind="clip" ground={m ? wear(m) : { a: GREY, b: GREY }} stage={<><h1 className="vh">{n} 하이라이트</h1><Player id={id} m={m} /></>}>
      <section className="b ci"><div><p className="lg1">{LEAGUES[c.l] && <Lem l={c.l} />}{LEAGUES[c.l]}{LEAGUES[c.l] && ', '}{w.day} {w.h}</p><h2>{n}</h2></div>{m && <Score r={m.r!} />}</section>
      {m && <section className="b two"><div><h2>이 경기 더 보기</h2></div><ul className="ben in lk2"><li><h3><Link href={`/results/${m.id}`}>경기 기록</Link></h3><p>골과 카드, 통계, 라인업</p></li>{K?.result && <li><h3><Link href={`/premium/${m.id}`}>프리미엄 픽</Link></h3><p>경기 전에 고른 쪽과 이유</p></li>}{R?.s && <li><h3><Link href={`/blog/${R.s}`}>경기 리포트</Link></h3><p>경기 전에 쓴 분석</p></li>}</ul></section>}
      {nx.length > 0 && <section className="b"><div className="head"><h2>다른 하이라이트</h2><Link className="more" href="/highlights">전체 보기</Link></div><div className="hg">{nx.map((x) => <ClipCard key={x.id} c={x} />)}</div></section>}
      <section className="b" />
    </Frame>
  )
}
