import { Link } from '@/i18n/navigation'
import { clips, featured, liveOdds, upcoming } from '@/lib/site/data'
import { lgRank } from './core'
import Live from './Live'
import { ClipCard } from './parts'
import { Rows } from './ui'

export default async function LivePage({ focus }: { focus?: number }) {
  const [O, U, C] = await Promise.all([liveOdds().catch(() => ({})), upcoming().catch(() => []), clips(new Date(Date.now() - 4 * 864e5).toISOString(), new Date().toISOString()).catch(() => [])])
  const N = featured(U, 6), next = U.find((m) => lgRank(m.l) < 19) ?? U[0], V = C.filter((c) => c.m).sort((a, b) => lgRank(a.l) - lgRank(b.l)).slice(0, 4)
  // 경기가 없을 때만 보이는 아래쪽
  return (
    <Live odds={O} next={N[0] ?? next} focus={focus}>
      {N.length > 0 && <section className="b"><div className="head"><h2>다음 경기</h2><Link className="more" href="/matches">전체 일정</Link></div><Rows list={N} /></section>}
      {V.length > 0 && <section className="b"><div className="head"><h2>놓친 경기</h2><Link className="more" href="/highlights">하이라이트 전체</Link></div><div className="hg">{V.map((c) => <ClipCard key={c.id} c={c} />)}</div></section>}
      <section className="b" />
    </Live>
  )
}
