import type { CSSProperties } from 'react'
import { Link } from '@/i18n/navigation'
import { full, resultsOn, table } from '@/lib/site/data'
import { Axis, Facts, Lineup, edge, mn, scorer } from './facts'
import { LEAGUES, hit, said, tint, when, type Match, type Team } from './core'
import { Em, Lem, Page, Thumb } from './ui'

const v = (o: Record<string, string | number>) => o as CSSProperties

export default async function ResultView({ m }: { m: Match }) {
  const w = when(m.t), [f, day, tb] = await Promise.all([full(m), resultsOn(w.key).catch(() => []), table(m.l).catch(() => null)])
  const L = day.filter((x) => x.l === m.l), S = L.length > 1 ? L : day, nx = S[(S.findIndex((x) => x.id === m.id) + 1) % (S.length || 1)], E = f.e
  const goals = (k: 0 | 1) => (E || []).filter((e) => e[0] === 'g' && e[3] === k).map((e, i) => <span key={i}>{scorer(e) || '골'} {mn(e[1], e[2])}<br /></span>)
  const Side_ = ({ t, k, c }: { t: Team; k: 0 | 1; c: string }) => <Link className={`lt ${c}`} href={`/stocks/${t.id}`}><Em t={t} c={c} eager /><b>{t.n}</b><small>{goals(k)}</small></Link>
  const Tile = ({ t }: { t: Team }) => { const r = tb?.rows.find((x) => x.t.id === t.id); return <Link href={`/stocks/${t.id}`} style={v({ '--a': tint(t) })}><Em t={t} /><span><b>{t.n}</b><small>{r ? `${LEAGUES[m.l]} ${r.r}위` : '팀 보기'}</small></span></Link> }
  return (
    <Page kind="gate" ground={{ a: tint(m.h), b: tint(m.a), s: edge(f.s[0]) }} stage={<>
      <h1 className="vh">{m.h.n} {m.r![0]} 대 {m.r![1]} {m.a.n}, 끝난 경기</h1>
      <div className="lv dn3"><Side_ t={m.h} k={0} c="l" /><div className="lc"><span className="lm">종료</span><strong className="ls">{m.r![0]} : {m.r![1]}</strong><p className="lp">{m.g ? `경기 전 예상 ${said(m)}, ${hit(m) ? '적중' : '빗나감'}` : ''}</p></div><Side_ t={m.a} k={1} c="r" /></div>
      {E && <Axis e={E} w={100} />}
      <div className="ab"><p><Lem l={m.l} />{LEAGUES[m.l]}, {w.m}월 {w.d}일 {w.h}</p><span className="abb">{m.s && <Link className="btn" href={`/blog/${m.s}`}>리포트</Link>}{m.v && <Link className="btn" href={`/highlights/${encodeURIComponent(m.v)}`}>하이라이트</Link>}</span></div></>}>
      <section className="b ld"><Facts h={m.h} a={m.a} e={E} s={f.s} /></section>
      <section className="b"><Lineup h={m.h} a={m.a} l={f.l} /></section>
      <section className="b"><h2 className="day">두 팀 더 보기</h2><div className="t2"><Tile t={m.h} /><Tile t={m.a} /></div></section><section className="b" />
      {nx && nx.id !== m.id && <Link className="nx" href={`/results/${nx.id}`}><Thumb h={nx.h} a={nx.a}><b>{nx.r![0]} : {nx.r![1]}</b></Thumb><div><span>다른 결과, {when(nx.t).day}</span><strong>{nx.h.n} 대 {nx.a.n}</strong></div></Link>}
    </Page>
  )
}
