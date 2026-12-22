import type { CSSProperties } from 'react'
import { Link } from '@/i18n/navigation'
import { clips, news, teamReports, upcoming, type TeamPage } from '@/lib/site/data'
import { GREY, LEAGUES, tint, when } from './core'
import { ink } from './MatchView'
import LineChart from './OddsChart'
import { ClipCard } from './parts'
import { Chg } from './Table'
import { Card, Em, Lem, NewsList, Page, Row } from './ui'

const RES = { W: '승', D: '무', L: '패' }
const rate = ([a, b]: [number, number]) => (a ? `${Math.round((b / a) * 100)}%` : '기록 없음')
export default async function TeamView({ d }: { d: TeamPage }) {
  const { t, row, games: G, idx, ha } = d, N = t.n, now = Date.now()
  const [U, RP, C, W] = await Promise.all([upcoming(30).catch(() => []), teamReports(t.id).catch(() => []), clips(new Date(now - 14 * 864e5).toISOString(), new Date(now).toISOString()).catch(() => []), news('soccer', 100)])
  const nx = U.filter((m) => m.h.id === t.id || m.a.id === t.id), x = nx[0], home = x?.h.id === t.id, op = x && (home ? x.a : x.h), w = x && when(x.t), mine = x?.p ? x.p[home ? 0 : 2] / (x.p[0] + x.p[2]) : 0.5
  const F = G.slice(0, 5), cnt = (k: string) => F.filter((g) => g.res === k).length, gf = ha.h[3] + ha.a[3], ga = ha.h[4] + ha.a[4], played = [...ha.h.slice(0, 3), ...ha.a.slice(0, 3)].reduce((a, b) => a + b, 0), last = idx[idx.length - 1], V = idx.map((v) => v.v)
  const CL = C.filter((c) => c.m && (c.m.h.id === t.id || c.m.a.id === t.id)).slice(0, 4), NW = W.filter((n) => n.title.includes(N)).slice(0, 5), has = G.some((g) => g.c != null)
  const c = (k: string, a: number, b: number, low?: boolean) => <div key={k}><b className={(low ? a < b : a > b) ? 'w' : ''}>{a}</b><span>{k}</span><b className={(low ? b < a : b > a) ? 'w' : ''}>{b}</b></div>
  return (
    <Page kind="gate" ground={{ a: tint(t), b: op ? tint(op) : GREY, s: x ? Math.max(48, Math.min(72, 44 + mine * 32)) : 72 }} stage={
      <div className="te"><div className="ti"><Em t={t} c="l" eager /><h1 style={{ '--k': N.length } as CSSProperties}>{N}</h1><p>{d.l && LEAGUES[d.l] && <><Lem l={d.l} />{LEAGUES[d.l]}{row && ` ${row.r}위, ${row.g}경기 승점 ${row.p}`}</>}</p></div>
        {x && op && w ? <Link className="tn" href={`/matches/${x.id}`}><span>다음 경기</span><Em t={op} c="r" eager /><b>{op.n}</b><span>{w.day} {w.h}, {home ? '홈' : '원정'}</span></Link> : <div className="tn"><span>다음 일정이 아직 나오지 않았습니다</span></div>}</div>}>
      {F.length > 0 && <section className="b"><p className="lead">최근 {F.length === 5 ? '다섯' : F.length} 경기 {([[cnt('W'), '승'], [cnt('D'), '무'], [cnt('L'), '패']] as const).filter((v) => v[0]).map((v) => v.join('')).join(' ')}.{played > 0 && ` ${gf > ga ? `이번 시즌 넣은 골이 먹은 골보다 ${gf - ga}골 많습니다.` : gf < ga ? `이번 시즌 먹은 골이 넣은 골보다 ${ga - gf}골 많습니다.` : '이번 시즌 넣은 골과 먹은 골이 같습니다.'}`}</p>
        <ol className="fm" aria-label="최근 경기, 왼쪽이 가장 최근">{F.map((g) => <li key={g.d + g.o.id} className={g.res}><Em t={g.o} /><b>{RES[g.res]}</b><span>{g.gf} : {g.ga}</span></li>)}</ol></section>}
      {idx.length > 2 && <section className="b two"><div><h2>팀 지수</h2><p className="ixn"><b>{last.v}</b><Chg v={last.c} /></p><p className="sub">이번 시즌 가장 높을 때 {Math.max(...V)}, 낮을 때 {Math.min(...V)}입니다. 1500이 평균이고, 강팀을 이기면 많이 오릅니다.</p></div>
        <LineChart t={idx.map((v) => +new Date(v.d + 'T00:00:00+09:00'))} v={[V]} lines={[{ n: N, c: ink(t) }]} min={20} say={idx.map((v) => { const q = /^(\S+) vs .+ (\d+)-(\d+)$/.exec(v.note), k = when(v.d + 'T03:00:00Z'); return `${k.m}월 ${k.d}일${q ? `, ${q[2]} : ${q[3]} ${q[1]}` : ''}, ${v.v}점 (${v.c >= 0 ? '+' : '−'}${Math.abs(v.c).toFixed(1)})` })} label={`${N} 팀 지수, 시즌 처음 ${V[0]}에서 지금 ${last.v}`} /></section>}
      {G.length > 0 && <section className="b"><div className="head"><h2>최근 경기</h2></div><ol className={`rc${has ? '' : ' nox'}`}>{G.slice(0, 8).map((g) => { const k = when(g.d.length > 10 ? g.d : g.d + 'T03:00:00Z'), y = <><time>{k.m}월 {k.d}일</time><Em t={g.o} /><b>{g.o.n}<small>{g.home ? '홈' : '원정'}</small></b><strong>{g.gf} : {g.ga}</strong><em className={g.res}>{RES[g.res]}</em>{has && (g.c == null ? <span /> : <Chg v={g.c} />)}</>; return <li key={g.d + g.o.id}>{g.id ? <Link href={`/results/${g.id}`}>{y}</Link> : <div>{y}</div>}</li> })}</ol>{has && <p className="sub" style={{ marginTop: 18 }}>맨 오른쪽은 그 경기로 팀 지수가 움직인 폭입니다.</p>}</section>}
      {nx.length > 0 && <section className="b"><div className="head"><h2>다음 일정</h2></div><div className="rows">{nx.slice(0, 4).map((m) => <Row key={m.id} m={m} day />)}</div></section>}
      {played > 0 && <section className="b two"><div><h2>홈과 원정</h2><p className="sub">이번 시즌 리그 {played}경기 기준입니다.</p></div><div><div className="cmp">{c('승', ha.h[0], ha.a[0])}{c('무', ha.h[1], ha.a[1])}{c('패', ha.h[2], ha.a[2], true)}{c('득점', ha.h[3], ha.a[3])}{c('실점', ha.h[4], ha.a[4], true)}</div><p className="cml"><span>홈</span><span>원정</span></p></div></section>}
      {d.fg[0] + d.cf[0] > 0 && <section className="b two"><div><h2>첫 골이 갈랐을 때</h2></div><ul className="why"><li><b>{rate(d.fg)}</b><div><h3>먼저 넣었을 때 이긴 비율</h3><p>{d.fg[0] > 0 && `${d.fg[0]}경기에서 ${d.fg[1]}번 이겼습니다.`}</p></div></li><li><b>{rate(d.cf)}</b><div><h3>먼저 먹었을 때 이긴 비율</h3><p>{d.cf[0] > 0 && `${d.cf[0]}경기에서 ${d.cf[1]}번 뒤집었습니다.`}</p></div></li></ul></section>}
      {CL.length > 0 && <section className="b"><div className="head"><h2>하이라이트</h2></div><div className="hg">{CL.map((k) => <ClipCard key={k.id} c={k} />)}</div></section>}
      {RP.length > 0 && <section className="b"><div className="head"><h2>리포트</h2></div><div className="rp">{RP.map((r) => <Card key={r.slug} r={r} />)}</div></section>}
      {NW.length > 0 && <section className="b two"><div><h2>팀 뉴스</h2><Link className="more" href="/news">뉴스 전체</Link></div><NewsList list={NW} /></section>}
      <section className="b" />
    </Page>
  )
}
