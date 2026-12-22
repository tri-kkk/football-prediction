import { reportTabs, reports } from '@/lib/site/data'
import { Link } from '@/i18n/navigation'
import AdSlot from '../../site/AdSlot'
import { GREY, LEAGUES, tint } from '../../site/core'
import { Card, Chips, Em, Page as Frame, Title } from '../../site/ui'
import Old from './Old'

const N = 24
type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ league?: string; page?: string }> }
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const q = await searchParams, set = await reportTabs(), on = q.league && set.includes(q.league) ? q.league : 'ALL', p = Math.max(1, Math.min(200, Number(q.page) || 1))
  const all = await reports(N + 1, (p - 1) * N, on), L = all.slice(0, N), f = L.find((r) => r.h.id && r.a.id), url = (l: string, k: number) => { const s = new URLSearchParams({ ...(l === 'ALL' ? {} : { league: l }), ...(k > 1 ? { page: String(k) } : {}) }).toString(); return `/blog${s ? `?${s}` : ''}` }
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: '축구 경기 리포트', url: 'https://www.trendsoccer.com/blog', mainEntity: { '@type': 'ItemList', itemListElement: L.map((r, i) => ({ '@type': 'ListItem', position: (p - 1) * N + i + 1, url: `https://www.trendsoccer.com/blog/${r.slug}`, name: r.title })) } }
  return (
    <Frame kind="inner" ground={f ? { a: tint(f.h), b: tint(f.a) } : { a: GREY, b: GREY }} stage={<><Title>리포트</Title>{f && <span className="duo" aria-hidden="true"><Em t={f.h} c="l" eager /><Em t={f.a} c="r" eager /></span>}</>}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <section className="b"><Chips on={on} set={set} href={(l) => url(l, 1)} />
        {L.length ? <><div className="rp">{L.slice(0, 12).map((r) => <Card key={r.slug} r={r} />)}</div>{L.length > 6 && <AdSlot />}{L.length > 12 && <div className="rp">{L.slice(12).map((r) => <Card key={r.slug} r={r} />)}</div>}</> : <p className="lead sm">{on === 'ALL' ? '리포트' : LEAGUES[on]} 글이 아직 없습니다.</p>}
        {(p > 1 || all.length > N) && <nav className="pgr" aria-label="쪽 넘기기">{p > 1 && <Link className="btn out" href={url(on, p - 1)}>이전</Link>}{all.length > N && <Link className="btn k" href={url(on, p + 1)}>다음</Link>}<span className="sub">{p}쪽</span></nav>}
      </section>
    </Frame>
  )
}
