// 경기 기록과 라인업. 끝난 경기와 라이브가 함께 쓴다
import type { CSSProperties } from 'react'
import type { Ev, Full, Player, Side } from '@/lib/site/data'
import { tint, type Team } from './core'
import { Em } from './ui'

const v = (o: Record<string, string | number>) => o as CSSProperties
export const mn = (m: number, x = 0) => `${m}${x ? '+' + x : ''}′`
export const EV = { g: '골', y: '경고', r: '퇴장', v: '골 취소' }
export const scorer = (e: Ev) => (e[4] ? e[4] + (e[5] === 'o' ? ' 자책골' : e[5] === 'p' ? ' 페널티킥' : '') : '')
/** 점유율로 정한 바탕 경계 */
export const edge = (p?: [number, number] | null) => (p ? Math.max(26, Math.min(74, 50 + (p[0] - 50) * 1.1)) : 50)
const at = (e: Ev) => (e[1] <= 45 ? e[1] + (e[1] === 45 ? Math.min(e[2], 2) * 0.4 : 0) : Math.min(90, e[1])) / 0.9

export const Axis = ({ e, w }: { e: Ev[]; w: number }) => (
  <div className="ax" aria-hidden="true"><span className="ap2" style={v({ '--w': w + '%' })} />{e.map((x, i) => <i key={i} className={`k ${x[0]} ${x[3] ? 'dn2' : 'up2'}`} style={{ left: at(x) + '%' }} />)}<em style={{ left: '50%' }} /></div>
)
const LB: [string, string][] = [['점유율', '%'], ['슈팅', ''], ['유효 슈팅', ''], ['기대 득점', ''], ['코너킥', ''], ['패스', ''], ['파울', ''], ['오프사이드', ''], ['선방', '']]
export function Facts({ h, a, e, s }: { h: Team; a: Team; e: Ev[] | null; s: Full['s'] }) {
  const B = s.map((x, i) => [LB[i], x] as const).filter((x) => x[1])
  return (
    <div className="two">
      <div><h2>있었던 일</h2>{e === null ? <p className="sub">득점과 카드 기록이 아직 정리되지 않은 경기입니다.</p> : <ol className="el">{e.length ? [...e].reverse().map((x, i) => <li key={i} className={x[3] ? 'r' : ''}><time>{mn(x[1], x[2])}</time><i className={`k ${x[0]}`} /><span><b>{EV[x[0]]}{scorer(x) && `, ${scorer(x)}`}</b><small>{(x[3] ? a : h).n}</small></span></li>) : <li><span>아직 조용합니다.</span></li>}</ol>}</div>
      <div><h2>기록</h2>{B.length ? <div className="sb" style={v({ '--a': tint(h), '--b': tint(a) })}><p className="sbh"><b>{h.n}</b><b>{a.n}</b></p>{B.map(([[t, u], x]) => <div key={t}><p><b>{x![0]}{u}</b><span>{t}</span><b>{x![1]}{u}</b></p><i style={v({ '--w': (x![0] + x![1] ? (x![0] / (x![0] + x![1])) * 100 : 50) + '%' })} /></div>)}</div> : <p className="sub">이 경기는 기록이 들어오지 않았습니다.</p>}</div>
    </div>
  )
}
const lum = (c: string) => { const n = parseInt(c, 16), f = (k: number) => { k /= 255; return k <= 0.04 ? k / 12.9 : ((k + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) }
/** 홈은 왼쪽, 원정은 오른쪽에서 마주 본다. 휴대폰에서는 위아래로 선다 */
export function Lineup({ h, a, l, past = () => true }: { h: Team; a: Team; l: [Side, Side] | null; past?: (t: [number, number]) => boolean }) {
  if (!l) return <><h2>라인업</h2><p className="sub">이 경기는 라인업이 들어오지 않았습니다.</p></>
  const T = [h, a], on = (t?: [number, number]) => !!t && past(t)
  const men = (k: number) => l[k].xi.map((p: Player, i) => { const x = 5 + ((p.row - 1) / Math.max(1, l[k].rows - 1)) * 38.5, y = (p.col / (p.cols + 1)) * 100; return <li key={i} className={on(p.out) ? 'off' : ''} style={v({ '--x': (k ? 100 - x : x).toFixed(1), '--y': (k ? 100 - y : y).toFixed(1) })}><i style={{ background: '#' + T[k].c, color: lum(T[k].c) > 0.36 ? '#0c0d0e' : '#fff' }}>{p.no}</i><b>{p.n}</b>{on(p.out) && <small>{mn(...p.out!)} 나감</small>}</li> })
  const side = (k: number) => { const inn = l[k].bench.filter((p) => on(p.in)).sort((x, y) => x.in![0] - y.in![0]), rest = l[k].bench.filter((p) => !on(p.in)); return <div><h3><Em t={T[k]} />{T[k].n}</h3>{l[k].coach && <p className="sub">감독 {l[k].coach}</p>}{inn.length ? <ol className="in2">{inn.map((p, i) => <li key={i}><time>{mn(...p.in!)}</time><b>{p.n}</b><span>{p.no}</span></li>)}</ol> : <p className="nn">교체 기록이 없습니다.</p>}{rest.length > 0 && <p className="be"><b>벤치</b> {rest.map((p) => p.n).join(', ')}</p>}</div> }
  return (
    <><div className="luh"><h2>라인업</h2><p><b>{h.n}</b> {l[0].f}<span /><b>{a.n}</b> {l[1].f}</p></div>
      <div className="pi" style={v({ '--a': tint(h), '--b': tint(a) })}><ol aria-label={`${h.n} 선발`}>{men(0)}</ol><ol aria-label={`${a.n} 선발`}>{men(1)}</ol></div>
      <h3 className="chh">교체로 들어온 선수</h3><div className="form ch">{side(0)}{side(1)}</div></>
  )
}

