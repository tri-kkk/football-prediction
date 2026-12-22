import { clips } from '@/lib/site/data'
import { Link } from '@/i18n/navigation'
import { ClipList } from '../../site/Clips'
import { GREY, LEAGUES, lgRank, lgSort, when } from '../../site/core'
import { Chips, Em, Lem, Page as Frame, Plug, wear } from '../../site/ui'
import Old from './Old'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ league?: string }> }
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const day = Math.floor(Date.now() / 6e5) * 6e5, A = (await clips(new Date(day - 14 * 864e5).toISOString(), new Date(day).toISOString())).filter((c) => c.m), set = [...new Set(A.map((c) => c.l))].filter((l) => LEAGUES[l]).sort(lgSort), q = (await searchParams).league ?? 'ALL', on = set.includes(q) ? q : 'ALL', L = A.filter((c) => on === 'ALL' || c.l === on)
  const T = [...A].filter((c) => +new Date(c.t) > day - 4 * 864e5).sort((a, b) => lgRank(a.l) - lgRank(b.l) || (a.t < b.t ? 1 : -1))[0] ?? A[0], w = T && when(T.t)
  return (
    <Frame kind="gate" ground={T ? wear(T.m!) : { a: GREY, b: GREY }} stage={T ? <>
      <Link className="hs" href={`/highlights/${encodeURIComponent(T.id)}`} aria-label={`${T.m!.h.n} 대 ${T.m!.a.n} 하이라이트 보기`}><Em t={T.m!.h} c="l" eager /><svg className="tri" viewBox="0 0 24 28" aria-hidden="true"><path d="M1 1l22 13L1 27z" /></svg><Em t={T.m!.a} c="r" eager /></Link>
      <div className="hb"><h1 className="t">하이라이트</h1><p><Lem l={T.l} /><span>{T.m!.h.n} 대 {T.m!.a.n}<br />{w!.day}</span></p></div></> : <h1 className="t">하이라이트</h1>}>
      <section className="b"><Chips on={on} set={set} href={(l) => (l === 'ALL' ? '/highlights' : `/highlights?league=${l}`)} />
        {L.length ? <ClipList key={on} list={L.map(({ embed: _, ...c }) => c)} /> : <p className="lead sm">최근 2주 안에 올라온 영상이 없습니다.</p>}</section>
      <section className="b" /><Plug />
    </Frame>
  )
}
