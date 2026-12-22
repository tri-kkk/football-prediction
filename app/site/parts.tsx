import { Link } from '@/i18n/navigation'
import type { Clip, Record_ } from '@/lib/site/data'
import { LEAGUES, when } from './core'
import { Thumb } from './ui'

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
export const RecordLine = ({ r }: { r: Record_ }) => { const w = new Date(+new Date(r.since) + 324e5); return (
  <div className="rec"><b>{pct(r.w, r.n)}%</b><p>{w.getUTCFullYear()}년 {w.getUTCMonth() + 1}월부터 프리미엄 픽 {r.n}개 가운데 {r.w}개가 맞았습니다. 최근 {r.n30}개는 {r.w30}개 적중. 빗나간 픽도 지우지 않습니다. 지난 성적이 앞으로의 결과를 보장하지는 않습니다.</p></div>) }
/** 하이라이트 카드. 결과를 미리 알리지 않도록 스코어는 보여 주지 않는다 */
export const ClipCard = ({ c, score }: { c: Clip; score?: boolean }) => { const m = c.m!, w = when(c.t); return (
  <Link className="cl" href={`/highlights/${encodeURIComponent(c.id)}`}><Thumb h={m.h} a={m.a}>{score ? <b>{m.r![0]} : {m.r![1]}</b> : <svg className="tri" viewBox="0 0 24 28" aria-hidden="true"><path d="M1 1l22 13L1 27z" /></svg>}</Thumb><h3>{m.h.n} 대 {m.a.n}</h3><span className="sub">{LEAGUES[c.l]}, {w.m}월 {w.d}일{c.n > 1 ? `, 영상 ${c.n}개` : ''}</span></Link>) }
