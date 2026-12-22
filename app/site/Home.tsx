import { Link } from '@/i18n/navigation'
import { clips, featured, news, record, reports, table, today, upcoming } from '@/lib/site/data'
import Hero from './Hero'
import { ClipCard, RecordLine } from './parts'
import { Card, Done, NewsList, Page, Plug, Thumb, Lem, wear } from './ui'
import { GREY, LEAGUES, josa, lgRank, when, type Match } from './core'
import AdSlot from './AdSlot'
import Ranks from './Ranks'
import Today from './Today'

/** 볼 만한 세 경기를 데이터로 고르고, 왜 볼 만한지 한 줄로 적는다 */
async function stories(L: Match[]) {
  const near = L.filter((m) => m.p && +new Date(m.t) < Date.now() + 7 * 864e5 && lgRank(m.l) < 19), used = new Set<number>(), out: { m: Match; h: string; p: string }[] = []
  const add = (m: Match | undefined, h: (m: Match) => string, p: (m: Match) => string) => { if (m && !used.has(m.id)) { used.add(m.id); out.push({ m, h: h(m), p: p(m) }) } }
  const T = Object.fromEntries(await Promise.all(['PL', 'PD', 'SA', 'BL1', 'FL1'].filter((l) => near.some((m) => m.l === l)).map(async (l) => [l, (await table(l).catch(() => ({ rows: [] }))).rows] as const)))
  const rk = (m: Match, h: boolean) => T[m.l]?.find((x: any) => x.t.id === (h ? m.h : m.a).id)
  const big = near.filter((m) => rk(m, true) && rk(m, false)).sort((a, b) => rk(a, true).r + rk(a, false).r - rk(b, true).r - rk(b, false).r)[0]
  add(big, (m) => `${LEAGUES[m.l]} ${rk(m, true).r}위와 ${rk(m, false).r}위가 만납니다`, (m) => { const a = rk(m, true), b = rk(m, false), g = Math.abs(a.p - b.p); return `${m.h.n} 승점 ${a.p}점, ${m.a.n} ${b.p}점. ${g ? `${g}점 차에서 만나는 경기입니다.` : '승점이 똑같은 두 팀입니다.'}` })
  const F = near.filter((m) => !used.has(m.id))
  add([...F].sort((a, b) => Math.abs(a.p![0] - a.p![2]) + lgRank(a.l) - Math.abs(b.p![0] - b.p![2]) - lgRank(b.l))[0], (m) => `${josa(m.h.n, '과', '와')} ${m.a.n}, 배당도 못 가른 경기`, (m) => `배당으로 본 승리 확률이 ${Math.round(m.p![0])}% 대 ${Math.round(m.p![2])}%입니다. 무승부는 ${Math.round(m.p![1])}%.`)
  add([...near].filter((m) => !used.has(m.id)).sort((a, b) => Math.max(b.p![0], b.p![2]) - lgRank(b.l) - Math.max(a.p![0], a.p![2]) + lgRank(a.l))[0], (m) => { const f = m.p![0] > m.p![2]; return `${josa((f ? m.a : m.h).n, '이', '가')} ${(f ? m.h : m.a).n}${f ? ' 원정에서' : '을 상대로'} 버틸 수 있을까`.replace('을 상대로', ' 상대로') }, (m) => { const f = m.p![0] > m.p![2]; return `배당은 ${(f ? m.h : m.a).n} 승리를 ${Math.round(Math.max(m.p![0], m.p![2]))}%로 봅니다. ${josa((f ? m.a : m.h).n, '은', '는')} ${Math.round(Math.min(m.p![0], m.p![2]))}%입니다.` })
  return out
}

export default async function Home() {
  const [L, R, C, B, N, D] = await Promise.all([upcoming(), record().catch(() => null), clips(new Date(Date.now() - 6 * 864e5).toISOString(), new Date().toISOString()).catch(() => []), reports(3).catch(() => []), news('soccer', 5), today().catch(() => null)])
  const top = featured(L), S = await stories(L), m = top[0]
  const K = (await Promise.all(['PL', 'PD', 'SA', 'BL1', 'FL1'].map((l) => table(l).then((x) => ({ l, rows: x.rows.slice(0, 6) })).catch(() => ({ l, rows: [] }))))).filter((x) => x.rows.length)
  const V = C.filter((c) => c.m).sort((a, b) => lgRank(a.l) - lgRank(b.l) || (a.t < b.t ? 1 : -1)).slice(0, 4)
  return (
    <Page kind="home" ground={m ? wear(m) : { a: GREY, b: GREY }} stage={<Hero list={L} top={top.map((x) => x.id)} />}>
      <section className="b"><Today first={D} last={R?.last[0]} home /></section>
      {S.length === 3 && <section className="b"><div className="head"><h2>이번 주에 볼 세 경기</h2><Link className="more" href="/matches">전체 일정 보기</Link></div>
        <div className="st">{S.map(({ m, h, p }) => { const w = when(m.t); return <Link key={m.id} href={`/matches/${m.id}`}><Thumb h={m.h} a={m.a}><Lem l={m.l} /></Thumb><div><h3>{h}</h3><p>{p}</p><p className="when">{w.day} {w.h}, {m.h.n} 대 {m.a.n}</p></div></Link> })}</div></section>}
      {K.length > 0 && <section className="b"><Ranks list={K} /></section>}
      {R && R.n > 0 && <section className="b"><div className="head"><h2>픽 성적</h2><Link className="more" href="/premium">전체 성적</Link></div><RecordLine r={R} /><div className="rows">{R.last.slice(0, 4).map((x) => <Done key={x.id} m={x} day />)}</div></section>}
      {V.length > 0 && <section className="b"><div className="head"><h2>하이라이트</h2><Link className="more" href="/highlights">전체 보기</Link></div><div className="hg">{V.map((c) => <ClipCard key={c.id} c={c} />)}</div></section>}
      <AdSlot wide />
      {B.length > 0 && <section className="b"><div className="head"><h2>경기 리포트</h2><Link className="more" href="/blog">전체 보기</Link></div><div className="rp">{B.map((r) => <Card key={r.slug} r={r} />)}</div></section>}
      {N.length > 0 && <section className="b two"><div><h2>뉴스</h2><Link className="more" href="/news">전체 보기</Link></div><NewsList list={N} /></section>}
      <section className="b two"><div><h2>트렌드사커는</h2></div><div className="intro"><p>프리미어리그, 라리가, 세리에A, 분데스리가부터 K리그와 J리그까지 축구 경기 일정과 배당 흐름, 순위, 상대 전적을 데이터로 정리합니다. 경기마다 승무패 확률을 계산하고, 끝난 뒤에는 맞았는지 틀렸는지 그대로 남깁니다.</p><p>야구는 KBO, MLB, NPB 시즌에 맞춰 경기 분석과 조합 분석을 제공합니다.</p></div></section>
      <section className="b" /><Plug />
    </Page>
  )
}
