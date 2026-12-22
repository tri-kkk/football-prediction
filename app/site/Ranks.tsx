'use client'
// 첫 화면의 순위. 리그를 누르면 위쪽 여섯 팀이 바뀐다
import { useState } from 'react'
import { Link } from '@/i18n/navigation'
import type { Rank } from '@/lib/site/data'
import { LEAGUES } from './core'
import { Em, Lem } from './ui'

export default function Ranks({ list }: { list: { l: string; rows: Rank[] }[] }) {
  const [on, set] = useState(list[0].l), T = list.find((x) => x.l === on)!
  return (
    <><div className="head"><h2>순위</h2><Link className="more" href={`/stocks?league=${on}`}>{LEAGUES[on]} 전체 순위</Link></div>
      <div className="chips" role="group" aria-label="리그 고르기">{list.map((x) => <button key={x.l} type="button" aria-pressed={x.l === on} onClick={() => set(x.l)}><Lem l={x.l} />{LEAGUES[x.l]}</button>)}</div>
      <table className="pt rk"><thead><tr><th>순위</th><th>팀</th><th>승점</th><th>승-무-패</th><th>득실</th></tr></thead><tbody>{T.rows.map((t) => { const g = t.gf - t.ga; return <tr key={t.t.id}><td>{t.r}</td><td><span className="tm"><Em t={t.t} /><Link className="tk" href={`/stocks/${t.t.id}`}>{t.t.n}</Link></span></td><td><b>{t.p}</b></td><td>{t.w}-{t.d}-{t.l}</td><td>{g > 0 ? `+${g}` : g}</td></tr> })}</tbody></table></>)
}
