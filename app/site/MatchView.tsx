import type { CSSProperties } from 'react'
import { Link } from '@/i18n/navigation'
import { meets, recent, table, trend, upcoming, type Game, type Rank } from '@/lib/site/data'
import AiBand from './AiBand'
import LineChart from './OddsChart'
import { LEAGUES, josa, lean, tint, when, type Match, type Team } from './core'
import { Em, Lem, Page, Thumb, wear } from './ui'

const v = (o: Record<string, string | number>) => o as CSSProperties
export const ink = (t: Team) => `light-dark(${tint(t)},color-mix(in srgb,#${t.c} 55%,#fff))`
export const TeamLink = ({ t }: { t: Team }) => <Link className="tk" href={`/stocks/${t.id}`}>{t.n}</Link>
const RES = { W: '승', D: '무', L: '패' }

export const Form = ({ t, L }: { t: Team; L: Game[] }) => (
  <div><h3><Em t={t} /><TeamLink t={t} /></h3>
    <ol>{L.map((g) => { const w = when(g.d); return <li key={g.d + g.o.id} className={g.res}><div>{g.o.n}<span>{w.m}월 {w.d}일 {g.home ? '홈' : '원정'}</span></div><b>{g.gf} : {g.ga}</b><em>{RES[g.res]}</em></li> })}</ol>
  </div>)

export default async function MatchView({ m }: { m: Match }) {
  const [tr, hf, af, tb, X, N] = await Promise.all([trend(m.id), recent(m.h.id), recent(m.a.id), table(m.l).catch(() => ({ rows: [] as Rank[] })), meets(m.h.id, m.a.id), upcoming()])
  const w = when(m.t), l = lean(m), H = m.h.n, A = m.a.n, th = tb.rows.find((x) => x.t.id === m.h.id), ta = tb.rows.find((x) => x.t.id === m.a.id), same = N.filter((x) => x.l === m.l), nx = (same.length > 1 ? same : N).find((x, i, S) => S[(i - 1 + S.length) % S.length].id === m.id) ?? N.find((x) => x.id !== m.id)
  const z = (k: number) => (0.78 + k * 0.36).toFixed(3), s = m.p ? m.p[0] / (m.p[0] + m.p[2]) : 0.5
  const c = (t: string, a: number, b: number, low?: boolean) => <div key={t}><b className={(low ? a < b : a > b) ? 'w' : ''}>{a}</b><span>{t}</span><b className={(low ? b < a : b > a) ? 'w' : ''}>{b}</b></div>
  const dv = tr.length > 1 ? tr[tr.length - 1][1] - tr[0][1] : 0, mv = tr.length < 2 ? '' : Math.abs(dv) < 1.5 ? ' 처음 배당이 나온 뒤로 거의 움직이지 않았습니다.' : ` 처음 배당이 나온 뒤 ${H} 승 확률이 ${Math.abs(dv).toFixed(1)}%포인트 ${dv > 0 ? '올랐습니다' : '내렸습니다'}.`
  const won = (id: number) => X.filter((x) => (x.h.id === id ? x.r[0] > x.r[1] : x.r[1] > x.r[0])).length, wa = won(m.h.id), wb = won(m.a.id)
  return (
    <Page kind="match" ground={wear(m)} stage={<>
      <h1 className="vh">{H} 대 {A}</h1>
      <div className="face">
        <Link href={`/stocks/${m.h.id}`} className="sd l swap"><span style={v({ '--z': z(s) })}><Em t={m.h} eager /></span><strong style={v({ '--k': H.length })}>{H}</strong></Link>
        <div className="ct swap"><Lem l={m.l} /><span>{LEAGUES[m.l]}</span><time dateTime={m.t}>{w.h}</time><span>{w.day}</span></div>
        <Link href={`/stocks/${m.a.id}`} className="sd r swap"><span style={v({ '--z': z(1 - s) })}><Em t={m.a} eager /></span><strong style={v({ '--k': A.length })}>{A}</strong></Link>
      </div></>}>
      <section className="b"><p className="lead">{m.p ? `배당은 ${l.t}.${mv}` : '아직 배당이 나오지 않은 경기입니다. 보통 경기 며칠 전에 나옵니다.'}</p>
        {m.p && m.o && <><div className="weave">{([[`${H} 승`, 0, m.h], ['무승부', 1, null], [`${A} 승`, 2, m.a]] as const).map(([t, i, k]) => <div key={t} style={v({ '--v': m.p![i] })}><i style={k ? { background: tint(k) } : undefined} /><b>{Math.round(m.p![i])}%</b><span>{t}<br />배당 {m.o![i].toFixed(2)}</span></div>)}</div>
          <p className="sub" style={{ marginTop: 20 }}>배당 평균에서 계산한 확률입니다.</p></>}
      </section>
      {tr.length > 2 && <section className="b two"><div><h2>배당 흐름</h2><p className="sub">배당이 처음 나온 뒤부터 모은 확률입니다. 선 위를 짚으면 그 시점의 값이 보입니다.</p></div>
        <LineChart t={tr.map((x) => +new Date(x[0]))} v={[1, 2, 3].map((i) => tr.map((x) => x[i] as number))} lines={[{ n: H, c: ink(m.h) }, { n: '무', c: '#8b8f96' }, { n: A, c: ink(m.a) }]} say={tr.map((x) => { const q = when(x[0]); return `${q.m}월 ${q.d}일 ${q.h}  ${H} ${x[1].toFixed(1)}%  무 ${x[2].toFixed(1)}%  ${A} ${x[3].toFixed(1)}%` })} label={`${H} 승 확률 ${tr[0][1]}%에서 ${tr[tr.length - 1][1]}%, ${A} 승 확률 ${tr[0][3]}%에서 ${tr[tr.length - 1][3]}%`} /></section>}
      {(hf.length > 0 || af.length > 0) && <section className="b"><div className="head"><h2>최근 다섯 경기</h2></div><div className="form"><Form t={m.h} L={hf} /><Form t={m.a} L={af} /></div></section>}
      {th && ta && <section className="b two"><div><h2>이번 시즌</h2><p className="sub">리그 {th.g}경기를 치른 시점의 기록입니다.</p></div><div className="cmp">{c('순위', th.r, ta.r, true)}{c('승점', th.p, ta.p)}{c('승리', th.w, ta.w)}{c('득점', th.gf, ta.gf)}{c('실점', th.ga, ta.ga, true)}</div></section>}
      <section className="b two"><div><h2>맞대결</h2><p className="sub">{X.length ? `최근 ${X.length}경기에서 ${josa(H, '이', '가')} ${wa}번, ${josa(A, '이', '가')} ${wb}번 이겼고 ${X.length - wa - wb}번 비겼습니다.` : '두 팀이 리그에서 만난 기록이 아직 없습니다.'}</p></div>
        {X.length ? <ol className="tall">{X.map((x) => <li key={x.d}><span>{x.d.slice(0, 7).replace('-', '. ')}</span><div>{x.h.n} 대 {x.a.n}<span> {x.l}</span></div><b>{x.r[0]} : {x.r[1]}</b></li>)}</ol> : <div />}</section>
      {m.p ? <AiBand id={m.id} t={m.t} /> : <div style={{ height: 'clamp(64px,9vw,136px)' }} />}
      {nx && <Link className="nx" href={`/matches/${nx.id}`}><Thumb h={nx.h} a={nx.a}><Lem l={nx.l} /></Thumb><div><span>다음 경기, {when(nx.t).day} {when(nx.t).h}</span><strong>{nx.h.n} 대 {nx.a.n}</strong></div></Link>}
    </Page>
  )
}
